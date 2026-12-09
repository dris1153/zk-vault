// In-RAM store of decrypted items. Populated on unlock, cleared on lock.
// Never persisted (decrypted plaintext must not touch storage).

import { create } from "zustand";
import { fetchItems, type VaultItem } from "./items";
import { useSession } from "./session";
import { getWorkspaceKeyMap } from "./workspaces-store";
import type { VaultItemType } from "@/lib/types/vault";

interface ItemsState {
  items: VaultItem[];
  loading: boolean;
  setItems: (items: VaultItem[]) => void;
  setLoading: (loading: boolean) => void;
  upsert: (item: VaultItem) => void;
  remove: (id: string) => void;
  removeByWorkspace: (workspaceId: string) => void;
  clear: () => void;
}

export const useItems = create<ItemsState>((set) => ({
  items: [],
  loading: false,
  setItems: (items) => set({ items }),
  setLoading: (loading) => set({ loading }),
  upsert: (item) =>
    set((s) => {
      const rest = s.items.filter((i) => i.id !== item.id);
      return { items: [item, ...rest] };
    }),
  remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
  removeByWorkspace: (workspaceId) =>
    set((s) => ({
      items: s.items.filter((i) => i.workspaceId !== workspaceId),
    })),
  clear: () => set({ items: [], loading: false }),
}));

/** Decrypt and load all personal + workspace items into the store. */
export async function loadItems(
  dek: CryptoKey,
  workspaceKeys?: Map<string, CryptoKey>,
  expectedEpoch?: number,
): Promise<void> {
  const ep = expectedEpoch ?? useSession.getState().epoch;
  useItems.getState().setLoading(true);
  try {
    const wsKeys = workspaceKeys ?? getWorkspaceKeyMap();
    const fetched = await fetchItems(dek, wsKeys);
    const s = useSession.getState();
    if (s.epoch !== ep || s.status === "locked") return;
    useItems.getState().setItems(fetched);
  } finally {
    if (useSession.getState().epoch === ep) {
      useItems.getState().setLoading(false);
    }
  }
}

export function clearItems(): void {
  useItems.getState().clear();
}

/** Per-category counts from plaintext metadata (no decrypt needed). */
export function countByType(items: VaultItem[]): Record<VaultItemType, number> {
  const base: Record<VaultItemType, number> = {
    login: 0,
    authenticator: 0,
    wallet: 0,
    ssh_key: 0,
    secure_note: 0,
    api_key: 0,
    database: 0,
  };
  for (const i of items) if (i.type in base) base[i.type] += 1;
  return base;
}
