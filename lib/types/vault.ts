// Neutral vault row and wire types shared between server routes and client code.
// Keep this module free of lib/crypto and lib/vault imports so pnpm guard stays green.

export const ALLOWED_ITEM_TYPES = [
  "login",
  "authenticator",
  "wallet",
  "ssh_key",
  "secure_note",
  "api_key",
  "database",
] as const;

export type VaultItemType = (typeof ALLOWED_ITEM_TYPES)[number];

const ITEM_TYPE_SET = new Set<string>(ALLOWED_ITEM_TYPES);

export function isVaultItemType(v: unknown): v is VaultItemType {
  return typeof v === "string" && ITEM_TYPE_SET.has(v);
}

export interface KdfParamsWire {
  algo: "argon2id";
  memKiB: number;
  iterations: number;
  parallelism: number;
  saltMaster: string;
  saltRecovery: string;
}

export interface EncryptedBlobWire {
  iv: string;
  ct: string;
}

export interface VaultConfigWire {
  version: number;
  kdfParams: KdfParamsWire;
  wrappedDekMaster: EncryptedBlobWire;
  wrappedDekRecovery: EncryptedBlobWire;
}

export interface VaultConfigRow {
  user_id: string;
  version: number;
  kdf_params: KdfParamsWire;
  wrapped_dek_master: EncryptedBlobWire;
  wrapped_dek_recovery: EncryptedBlobWire;
  encrypted_private_key?: EncryptedBlobWire | null;
  created_at: string;
  updated_at: string;
}

export interface VaultItemRow {
  id: string;
  user_id: string;
  workspace_id: string | null;
  type: VaultItemType;
  favorite: boolean;
  encrypted_data: string; // base64 AES-GCM ciphertext
  iv: string; // base64
  created_at: string;
  updated_at: string;
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.length > 0;
}

function isPositiveInt(v: unknown): v is number {
  return typeof v === "number" && Number.isInteger(v) && v > 0;
}

const BASE64_RE = /^[A-Za-z0-9+/]+=*$/;
const MAX_IV_LEN = 64;
const MAX_CT_LEN = 2_000_000;

export function isEncryptedBlobWire(v: unknown): v is EncryptedBlobWire {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    isNonEmptyString(o.iv) &&
    o.iv.length <= MAX_IV_LEN &&
    BASE64_RE.test(o.iv) &&
    isNonEmptyString(o.ct) &&
    o.ct.length <= MAX_CT_LEN &&
    BASE64_RE.test(o.ct)
  );
}

/** Pick only `{ iv, ct }` so unexpected fields never enter JSONB columns. */
export function sanitizeEncryptedBlob(v: EncryptedBlobWire): EncryptedBlobWire {
  return { iv: v.iv, ct: v.ct };
}

export function isKdfParamsWire(v: unknown): v is KdfParamsWire {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    o.algo === "argon2id" &&
    isPositiveInt(o.memKiB) &&
    isPositiveInt(o.iterations) &&
    isPositiveInt(o.parallelism) &&
    isNonEmptyString(o.saltMaster) &&
    isNonEmptyString(o.saltRecovery)
  );
}

export function isVaultConfigWire(v: unknown): v is VaultConfigWire {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    isPositiveInt(o.version) &&
    isKdfParamsWire(o.kdfParams) &&
    isEncryptedBlobWire(o.wrappedDekMaster) &&
    isEncryptedBlobWire(o.wrappedDekRecovery)
  );
}
