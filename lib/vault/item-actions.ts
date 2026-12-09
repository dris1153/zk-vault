// CRUD wrappers that keep the in-RAM items store in sync after each mutation.

import {
  createItem,
  updateItem,
  moveItem,
  deleteItem,
  setFavorite,
  type VaultItem,
} from "./items";
import { useItems } from "./items-store";
import { useSession } from "./session";
import { getScopeKey, type WorkspaceScope } from "./workspaces-store";
import type { VaultItemType } from "@/lib/types/vault";

export async function addItem(
  key: CryptoKey,
  type: VaultItemType,
  data: unknown,
  favorite = false,
  workspaceId: string | null = null,
  keyVersion?: number,
): Promise<VaultItem> {
  const item = await createItem(key, type, data, favorite, workspaceId, keyVersion);
  useItems.getState().upsert(item);
  return item;
}

export async function editItem(
  key: CryptoKey,
  id: string,
  type: VaultItemType,
  data: unknown,
  favorite: boolean,
  keyVersion?: number,
): Promise<VaultItem> {
  const item = await updateItem(key, id, type, data, favorite, keyVersion);
  useItems.getState().upsert(item);
  return item;
}

export async function removeItem(id: string): Promise<void> {
  await deleteItem(id);
  useItems.getState().remove(id);
}

export async function toggleFavorite(item: VaultItem): Promise<void> {
  const favorite = !item.favorite;
  await setFavorite(item.id, favorite);
  useItems.getState().upsert({ ...item, favorite });
}

export async function moveItemToScope(
  item: VaultItem,
  targetScope: WorkspaceScope,
): Promise<VaultItem> {
  const dek = useSession.getState().dek;
  if (!dek) throw new Error("Vault is locked");
  const target = getScopeKey(targetScope, dek);
  const moved = await moveItem(
    item.id,
    target.key,
    target.workspaceId,
    item.type,
    item.data,
    target.keyVersion,
  );
  useItems.getState().upsert(moved);
  return moved;
}

export async function copyItemToScope(
  item: VaultItem,
  targetScope: WorkspaceScope,
): Promise<VaultItem> {
  const dek = useSession.getState().dek;
  if (!dek) throw new Error("Vault is locked");
  const target = getScopeKey(targetScope, dek);
  return addItem(
    target.key,
    item.type,
    item.data,
    item.favorite,
    target.workspaceId,
    target.keyVersion,
  );
}
