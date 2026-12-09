// Raw ciphertext transport for /api/vault/items endpoints (browser-only).

import type { VaultItemRow, VaultItemType } from "@/lib/types/vault";
import { apiFetch } from "./http";

export async function fetchItemRows(
  order?: "created_asc",
  workspaceId?: "personal" | string,
): Promise<VaultItemRow[]> {
  const params = new URLSearchParams();
  if (order === "created_asc") params.set("order", "created_asc");
  if (workspaceId) params.set("workspaceId", workspaceId);
  const qs = params.toString();
  const res = await apiFetch<{ items: VaultItemRow[] }>(
    `/api/vault/items${qs ? `?${qs}` : ""}`,
  );
  return res.items;
}

export async function insertItemRow(body: {
  type: VaultItemType;
  favorite: boolean;
  encrypted_data: string;
  iv: string;
  workspace_id?: string | null;
  keyVersion?: number;
}): Promise<VaultItemRow> {
  const res = await apiFetch<{ item: VaultItemRow }>("/api/vault/items", {
    method: "POST",
    body: JSON.stringify(body),
  });
  return res.item;
}

export async function updateItemRow(
  id: string,
  body: {
    favorite: boolean;
    encrypted_data: string;
    iv: string;
    keyVersion?: number;
  },
): Promise<VaultItemRow> {
  const res = await apiFetch<{ item: VaultItemRow }>(
    `/api/vault/items/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    },
  );
  return res.item;
}

export async function patchItemFavorite(
  id: string,
  favorite: boolean,
): Promise<void> {
  await apiFetch<{ item: VaultItemRow }>(
    `/api/vault/items/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ favorite }),
    },
  );
}

export async function deleteItemRow(id: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(
    `/api/vault/items/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export async function moveItemRow(
  id: string,
  body: {
    targetWorkspaceId: string | null;
    encrypted_data: string;
    iv: string;
    targetKeyVersion?: number;
  },
): Promise<VaultItemRow> {
  const res = await apiFetch<{ item: VaultItemRow }>(
    `/api/vault/items/${encodeURIComponent(id)}/move`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
  return res.item;
}

export async function importItemRows(
  items: {
    id: string;
    type: VaultItemType;
    favorite: boolean;
    encrypted_data: string;
    iv: string;
  }[],
  workspaceId?: string | null,
  keyVersion?: number,
): Promise<{ imported: number; total: number }> {
  return apiFetch<{ imported: number; total: number }>(
    "/api/vault/items/import",
    {
      method: "POST",
      body: JSON.stringify({
        items,
        ...(workspaceId !== undefined ? { workspaceId } : {}),
        ...(keyVersion !== undefined ? { keyVersion } : {}),
      }),
    },
  );
}
