// Sharing keypair resolution (auto-backfill on legacy accounts) and workspace
// + pending-invite loading into the in-RAM workspaces store.

import {
  decryptJSON,
  generateSharingKeyPair,
  unlockSharingPrivateKey,
  unwrapKeyFromSender,
  unwrapWorkspaceKeyWithDek,
  wrapWorkspaceKeyWithDek,
  type VaultConfigCrypto,
} from "@/lib/crypto";
import type { EncryptedBlobWire } from "@/lib/types/vault";
import type { EcdhWrappedKeyWire } from "@/lib/types/workspace";
import { ApiHttpError } from "@/lib/api/http";
import { getVaultConfigWithPublicKey } from "@/lib/api/vault-config";
import {
  listWorkspaces,
  saveKeypair,
  upgradeMyWrapOnServer,
} from "@/lib/api/workspaces";
import { loadItems } from "./items-store";
import { useSession } from "./session";
import {
  useWorkspaces,
  type PendingInvite,
  type WorkspaceEntry,
} from "./workspaces-store";

interface WorkspaceMeta {
  name: string;
}

/** Unlock existing ECDH keypair or lazily generate and persist one for legacy accounts. */
export async function resolveSharingKeyPair(
  dek: CryptoKey,
  cfg: VaultConfigCrypto,
  serverPublicKey: string | null,
): Promise<{ privateKey: CryptoKey; publicKey: string }> {
  if (cfg.encryptedPrivateKey && serverPublicKey) {
    const privateKey = await unlockSharingPrivateKey(cfg.encryptedPrivateKey, dek);
    return { privateKey, publicKey: serverPublicKey };
  }
  const created = await generateSharingKeyPair(dek);
  try {
    await saveKeypair({
      publicKey: created.publicKey,
      encryptedPrivateKey: created.encryptedPrivateKey,
    });
    return { privateKey: created.privateKey, publicKey: created.publicKey };
  } catch (err) {
    // Another tab may have backfilled concurrently; re-fetch and unlock that keypair.
    if (err instanceof ApiHttpError && err.status === 409) {
      const fresh = await getVaultConfigWithPublicKey();
      if (fresh?.config.encryptedPrivateKey && fresh.publicKey) {
        const privateKey = await unlockSharingPrivateKey(
          fresh.config.encryptedPrivateKey,
          dek,
        );
        return { privateKey, publicKey: fresh.publicKey };
      }
    }
    throw err;
  }
}

/** Fetch and decrypt all active workspaces and pending invites into RAM. */
export async function loadWorkspaces(
  dek: CryptoKey,
  privateKey: CryptoKey | null,
  expectedEpoch?: number,
): Promise<Map<string, CryptoKey>> {
  const ep = expectedEpoch ?? useSession.getState().epoch;
  useWorkspaces.getState().setLoading(true);
  try {
    const { workspaces: rawWs, invites: rawInv } = await listWorkspaces();
    const decryptedWs: WorkspaceEntry[] = [];
    const keyMap = new Map<string, CryptoKey>();

    for (const w of rawWs) {
      try {
        let key: CryptoKey;
        if (w.wrapMode === "dek") {
          key = await unwrapWorkspaceKeyWithDek(
            w.wrappedKey as EncryptedBlobWire,
            dek,
          );
        } else {
          if (!privateKey) continue;
          key = await unwrapKeyFromSender(
            w.wrappedKey as EcdhWrappedKeyWire,
            privateKey,
            w.id,
          );
          // Background upgrade from post-rotation ECDH wrap to fast DEK wrap.
          void wrapWorkspaceKeyWithDek(key, dek)
            .then((wrappedKey) => {
              const s = useSession.getState();
              if (s.epoch !== ep || s.status === "locked") return;
              return upgradeMyWrapOnServer(w.id, {
                wrappedKey,
                expectedKeyVersion: w.keyVersion,
              });
            })
            .catch(() => {});
        }
        const meta = await decryptJSON<WorkspaceMeta>(w.encryptedMeta, key);
        decryptedWs.push({
          id: w.id,
          name: meta.name?.trim() || "Workspace",
          role: w.role,
          keyVersion: w.keyVersion,
          key,
          memberCount: w.memberCount,
        });
        keyMap.set(w.id, key);
      } catch {
        // Skip unreadable workspace row so personal vault stays usable.
      }
    }

    const decryptedInvites: PendingInvite[] = [];
    if (privateKey) {
      for (const inv of rawInv) {
        try {
          const key = await unwrapKeyFromSender(
            inv.wrappedKey,
            privateKey,
            inv.workspaceId,
          );
          const meta = await decryptJSON<WorkspaceMeta>(inv.encryptedMeta, key);
          decryptedInvites.push({
            workspaceId: inv.workspaceId,
            name: meta.name?.trim() || "Workspace",
            role: inv.role,
            keyVersion: inv.keyVersion,
            invitedByEmail: inv.invitedByEmail,
            key,
            createdAt: inv.createdAt,
          });
        } catch {
          // Skip unreadable invite row.
        }
      }
    }

    const s = useSession.getState();
    if (s.epoch !== ep || s.status === "locked") return new Map();

    useWorkspaces.getState().setWorkspaces(decryptedWs);
    useWorkspaces.getState().setPendingInvites(decryptedInvites);
    return keyMap;
  } finally {
    if (useSession.getState().epoch === ep) {
      useWorkspaces.getState().setLoading(false);
    }
  }
}

export async function refreshWorkspacesAndItems(): Promise<void> {
  const { dek, privateKey, epoch, status } = useSession.getState();
  if (!dek || status === "locked") return;
  const wsKeys = await loadWorkspaces(dek, privateKey, epoch);
  if (useSession.getState().epoch !== epoch) return;
  await loadItems(dek, wsKeys, epoch);
}
