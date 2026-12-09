// Encrypted export / import - the Option-A recovery vehicle.
//
// Export bundles the (already ciphertext) config + items into a .vault file. It
// is safe to store anywhere: nothing inside is readable without the master
// password or the recovery key. No DEK / plaintext / auth secret is serialized.
//
// Import decrypts the bundle locally (master OR recovery key), then RE-encrypts
// each item under the CURRENTLY open vault's DEK and writes it atomically.
// Same-user duplicates are skipped idempotently; cross-user PK collisions are
// remapped to fresh UUIDs by the server so disaster recovery on a shared DB works.

import { fetchItemRows, importItemRows } from "@/lib/api/items";
import { getVaultConfig } from "@/lib/api/vault-config";
import {
  unlockWithMaster,
  unlockWithRecovery,
  encryptJSON,
  decryptJSON,
  type VaultConfigCrypto,
} from "@/lib/crypto";
import type { VaultItemType } from "@/lib/types/vault";
import { loadItems } from "./items-store";
import { schemaByType } from "./schemas";
import { useSettings } from "./settings-store";
import { getScopeKey, type WorkspaceScope } from "./workspaces-store";

const FORMAT = "zk-vault";

interface ExportItem {
  id: string;
  type: VaultItemType;
  favorite: boolean;
  iv: string;
  ct: string;
}

interface VaultExport {
  format: typeof FORMAT;
  version: number;
  exportedAt: string;
  config: VaultConfigCrypto;
  items: ExportItem[];
}

/** Build the encrypted Personal-vault bundle and trigger a browser download. */
export async function exportVault(): Promise<void> {
  const config = await getVaultConfig();
  if (!config) throw new Error("No vault to export");

  const data = await fetchItemRows("created_asc", "personal");
  const items: ExportItem[] = data.map((r) => ({
    id: r.id,
    type: r.type,
    favorite: r.favorite,
    iv: r.iv,
    ct: r.encrypted_data,
  }));

  const bundle: VaultExport = {
    format: FORMAT,
    version: config.version,
    exportedAt: new Date().toISOString(),
    config,
    items,
  };

  const blob = new Blob([JSON.stringify(bundle, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = `vault-backup-${new Date().toISOString().slice(0, 10)}.vault`;
    a.click();
  } finally {
    URL.revokeObjectURL(url);
  }

  // Record the backup time so the UI can nudge when it goes stale.
  useSettings.getState().update({ lastExportAt: new Date().toISOString() });
}

function parseBundle(text: string): VaultExport {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Not a valid .vault file");
  }
  const b = parsed as VaultExport;
  if (b?.format !== FORMAT || !b.config || !Array.isArray(b.items))
    throw new Error("Unrecognized .vault file format");
  return b;
}

export interface ImportSecret {
  master?: string;
  recoveryWords?: string[];
}

export interface ImportResult {
  imported: number;
  total: number;
}

/**
 * Restore items from a .vault file into Personal or an editable workspace.
 * Decrypts with the file's own master/recovery key, then re-encrypts under the
 * target scope key (DEK for Personal, WK for a shared workspace).
 */
export async function importVault(
  file: File,
  secret: ImportSecret,
  currentDek: CryptoKey,
  targetScope: WorkspaceScope = "personal",
): Promise<ImportResult> {
  const target = getScopeKey(targetScope, currentDek);
  const bundle = parseBundle(await file.text());

  // Unlock the file's DEK. A wrong key fails here, cleanly, before any write.
  let fileDek: CryptoKey;
  try {
    fileDek = secret.recoveryWords
      ? await unlockWithRecovery(secret.recoveryWords, bundle.config)
      : await unlockWithMaster(secret.master ?? "", bundle.config);
  } catch {
    throw new Error(
      secret.recoveryWords
        ? "Invalid recovery key for this backup file."
        : "Wrong master password for this backup file.",
    );
  }

  // Phase 1: decrypt EVERYTHING in memory (atomic - one bad item aborts all).
  const decrypted: {
    id: string;
    type: VaultItemType;
    favorite: boolean;
    data: Record<string, unknown>;
  }[] = [];
  for (const it of bundle.items) {
    if (!(it.type in schemaByType)) {
      throw new Error(`Unsupported item type in backup: ${String(it.type)}`);
    }
    const data = await decryptJSON<Record<string, unknown>>(
      { iv: it.iv, ct: it.ct },
      fileDek,
    );
    decrypted.push({
      id: it.id,
      type: it.type,
      favorite: Boolean(it.favorite),
      data,
    });
  }

  // Phase 2: re-encrypt under target scope key and write in one server transaction.
  const rows = await Promise.all(
    decrypted.map(async (d) => {
      const blob = await encryptJSON(d.data, target.key);
      return {
        id: d.id,
        type: d.type,
        favorite: d.favorite,
        encrypted_data: blob.ct,
        iv: blob.iv,
      };
    }),
  );

  if (rows.length > 0) {
    const res = await importItemRows(rows, target.workspaceId, target.keyVersion);
    await loadItems(currentDek);
    return res;
  }

  return { imported: 0, total: 0 };
}
