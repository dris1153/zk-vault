// In-memory fuzzy search over already-decrypted items. The server cannot search
// ciphertext, so search runs entirely client-side after unlock. Excludes secret
// `api_key` field values while indexing field labels and public IDs/endpoints.

import Fuse, { type FuseOptionKey } from "fuse.js";
import type { VaultItem } from "./items";
import { normalizeApiKeyFields } from "@/lib/ui/api-key-presets";

const KEYS: FuseOptionKey<VaultItem>[] = [
  "data.title",
  "data.platform",
  "data.username",
  "data.account",
  "data.oauth_account",
  "data.url",
  "data.service",
  "data.host",
  "data.network",
  "data.address",
  "data.notes",
  "data.tags",
  {
    name: "apiKeyLabels",
    getFn: (item) =>
      item.type === "api_key"
        ? normalizeApiKeyFields(item.data).map((f) => f.label)
        : [],
  },
  {
    name: "apiKeyPublicValues",
    getFn: (item) =>
      item.type === "api_key"
        ? normalizeApiKeyFields(item.data)
            .filter((f) => !f.secret && f.value.trim())
            .map((f) => f.value)
        : [],
  },
];

export function searchItems(items: VaultItem[], query: string): VaultItem[] {
  const q = query.trim();
  if (!q) return items;
  const fuse = new Fuse(items, {
    keys: KEYS,
    threshold: 0.4,
    ignoreLocation: true,
  });
  return fuse.search(q).map((r) => r.item);
}
