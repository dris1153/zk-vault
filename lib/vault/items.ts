// Vault item CRUD. Encrypt before insert/update/move, decrypt after fetch - the
// server only ever sees ciphertext. All calls go to same-origin /api/vault/items.

import {
  fetchItemRows,
  insertItemRow,
  updateItemRow,
  patchItemFavorite,
  deleteItemRow,
  moveItemRow,
} from "@/lib/api/items";
import { encryptJSON, decryptJSON } from "@/lib/crypto";
import type { VaultItemRow, VaultItemType } from "@/lib/types/vault";
import { parseItemData, schemaByType, type ItemData } from "./schemas";

export interface VaultItem {
  id: string;
  workspaceId: string | null;
  type: VaultItemType;
  favorite: boolean;
  data: ItemData; // decrypted, validated payload
  createdAt: string;
  updatedAt: string;
}

async function rowToItem(row: VaultItemRow, key: CryptoKey): Promise<VaultItem> {
  const data = await decryptJSON<ItemData>(
    { iv: row.iv, ct: row.encrypted_data },
    key,
  );
  return {
    id: row.id,
    workspaceId: row.workspace_id ?? null,
    type: row.type,
    favorite: row.favorite,
    data,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Fetch + decrypt all accessible items (personal + active workspaces, newest first). */
export async function fetchItems(
  dek: CryptoKey,
  workspaceKeys?: Map<string, CryptoKey>,
): Promise<VaultItem[]> {
  const data = await fetchItemRows();
  const rows = data.filter((r) => r.type in schemaByType);
  const settled = await Promise.all(
    rows.map(async (r) => {
      const wsId = r.workspace_id ?? null;
      const key = wsId ? workspaceKeys?.get(wsId) : dek;
      if (!key) return null;
      try {
        return await rowToItem(r, key);
      } catch (err) {
        // Personal item decryption failure must surface; stale workspace key skips cleanly.
        if (wsId === null) throw err;
        return null;
      }
    }),
  );
  return settled.filter((it): it is VaultItem => it !== null);
}

export async function createItem(
  key: CryptoKey,
  type: VaultItemType,
  data: unknown,
  favorite = false,
  workspaceId: string | null = null,
  keyVersion?: number,
): Promise<VaultItem> {
  const clean = parseItemData(type, data);
  const blob = await encryptJSON(clean, key);
  const row = await insertItemRow({
    type,
    favorite,
    encrypted_data: blob.ct,
    iv: blob.iv,
    workspace_id: workspaceId,
    ...(keyVersion !== undefined ? { keyVersion } : {}),
  });
  return rowToItem(row, key);
}

export async function updateItem(
  key: CryptoKey,
  id: string,
  type: VaultItemType,
  data: unknown,
  favorite: boolean,
  keyVersion?: number,
): Promise<VaultItem> {
  const clean = parseItemData(type, data);
  const blob = await encryptJSON(clean, key);
  const row = await updateItemRow(id, {
    favorite,
    encrypted_data: blob.ct,
    iv: blob.iv,
    ...(keyVersion !== undefined ? { keyVersion } : {}),
  });
  return rowToItem(row, key);
}

export async function moveItem(
  id: string,
  targetKey: CryptoKey,
  targetWorkspaceId: string | null,
  type: VaultItemType,
  data: unknown,
  targetKeyVersion?: number,
): Promise<VaultItem> {
  const clean = parseItemData(type, data);
  const blob = await encryptJSON(clean, targetKey);
  const row = await moveItemRow(id, {
    targetWorkspaceId,
    encrypted_data: blob.ct,
    iv: blob.iv,
    ...(targetKeyVersion !== undefined ? { targetKeyVersion } : {}),
  });
  return rowToItem(row, targetKey);
}

export async function setFavorite(id: string, favorite: boolean): Promise<void> {
  await patchItemFavorite(id, favorite);
}

export async function deleteItem(id: string): Promise<void> {
  await deleteItemRow(id);
}
