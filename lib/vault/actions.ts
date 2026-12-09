// Orchestration: ties crypto + API gateway + in-RAM stores into the
// provision/unlock/lock lifecycle. Browser-only.

import { unlockWithMaster } from "@/lib/crypto";
import { signOutVault } from "@/lib/api/auth";
import { provisionVault, authenticate } from "@/lib/api/provisioning";
import { useSession } from "./session";
import { loadItems, clearItems } from "./items-store";
import { markProvisioned } from "./provisioned-flag";
import { loadWorkspaces, resolveSharingKeyPair } from "./workspace-loader";
import { clearWorkspaces } from "./workspaces-store";
import { useWorkspaceUi } from "./workspace-ui-store";

function abortUnlock(ep: number): void {
  if (useSession.getState().epoch !== ep) return;
  useWorkspaceUi.getState().closeAll();
  clearWorkspaces();
  clearItems();
  useSession.getState().reset();
  void signOutVault().catch(() => {});
}

/** First run: create the vault + sharing keypair, then unlock. Returns recovery words (show once). */
export async function createVaultAndUnlock(
  email: string,
  masterPassword: string,
): Promise<string[]> {
  const ep = useSession.getState().beginUnlock();
  try {
    const { userId, email: canonicalEmail, dek, privateKey, publicKey, recoveryWords } =
      await provisionVault(email, masterPassword);
    markProvisioned();
    if (
      !useSession
        .getState()
        .setUnlocked(dek, { privateKey, publicKey, userId, email: canonicalEmail }, ep)
    ) {
      return recoveryWords;
    }
    const wsKeys = await loadWorkspaces(dek, privateKey, ep);
    if (useSession.getState().epoch !== ep) return recoveryWords;
    await loadItems(dek, wsKeys, ep);
    return recoveryWords;
  } catch (err) {
    abortUnlock(ep);
    throw err;
  }
}

/** Returning user: authenticate (no DB read for the salt), unlock DEK + sharing keys, load workspaces + items. */
export async function unlock(
  email: string,
  masterPassword: string,
): Promise<void> {
  const ep = useSession.getState().beginUnlock();
  try {
    const {
      userId,
      email: canonicalEmail,
      config: cfg,
      publicKey: serverPub,
    } = await authenticate(email, masterPassword);
    const dek = await unlockWithMaster(masterPassword, cfg);
    const { privateKey, publicKey } = await resolveSharingKeyPair(
      dek,
      cfg,
      serverPub,
    );
    if (
      !useSession
        .getState()
        .setUnlocked(dek, { privateKey, publicKey, userId, email: canonicalEmail }, ep)
    ) {
      return;
    }
    const wsKeys = await loadWorkspaces(dek, privateKey, ep);
    if (useSession.getState().epoch !== ep) return;
    await loadItems(dek, wsKeys, ep);
  } catch (err) {
    abortUnlock(ep);
    throw err;
  }
}

/** Lock: wipe DEK, sharing private key, workspaces, and decrypted items from RAM. */
export function lock(): void {
  useWorkspaceUi.getState().closeAll();
  clearWorkspaces();
  clearItems();
  useSession.getState().reset();
  void signOutVault().catch(() => {});
}
