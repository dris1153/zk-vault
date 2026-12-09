// Neutral workspace, membership, and ECDH sharing wire types.
// Keep this module free of lib/crypto and lib/vault imports so pnpm guard passes.

import { isEncryptedBlobWire, type EncryptedBlobWire } from "./vault";

export const WORKSPACE_ROLES = ["owner", "editor", "viewer"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];
export type WorkspaceMemberStatus = "pending" | "active";
export type WrapMode = "dek" | "ecdh";

const ROLE_SET = new Set<string>(WORKSPACE_ROLES);

export function isWorkspaceRole(v: unknown): v is WorkspaceRole {
  return typeof v === "string" && ROLE_SET.has(v);
}

export interface EcdhWrappedKeyWire {
  ephemeralPub: string;
  iv: string;
  ct: string;
}

const P256_B64_RE = /^[A-Za-z0-9+/]{87}=$/;

/** Validate a strict base64-encoded 65-byte uncompressed P-256 public key (0x04 prefix). */
export function isPublicKeyWire(v: unknown): v is string {
  if (typeof v !== "string" || !P256_B64_RE.test(v)) return false;
  try {
    const bytes =
      typeof Buffer !== "undefined"
        ? Buffer.from(v, "base64")
        : Uint8Array.from(atob(v), (c) => c.charCodeAt(0));
    return bytes.length === 65 && bytes[0] === 0x04;
  } catch {
    return false;
  }
}

export function isEcdhWrappedKeyWire(v: unknown): v is EcdhWrappedKeyWire {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return isPublicKeyWire(o.ephemeralPub) && isEncryptedBlobWire(o);
}

/** Pick only `{ ephemeralPub, iv, ct }` before persisting to JSONB. */
export function sanitizeEcdhWrappedKey(v: EcdhWrappedKeyWire): EcdhWrappedKeyWire {
  return { ephemeralPub: v.ephemeralPub, iv: v.iv, ct: v.ct };
}

export interface WorkspaceWire {
  id: string;
  encryptedMeta: EncryptedBlobWire;
  keyVersion: number;
  role: WorkspaceRole;
  wrapMode: WrapMode;
  wrappedKey: EncryptedBlobWire | EcdhWrappedKeyWire;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PendingInviteWire {
  workspaceId: string;
  encryptedMeta: EncryptedBlobWire;
  keyVersion: number;
  role: WorkspaceRole;
  wrappedKey: EcdhWrappedKeyWire;
  invitedByEmail: string | null;
  createdAt: string;
}

export interface WorkspaceMemberWire {
  userId: string;
  email: string;
  role: WorkspaceRole;
  status: WorkspaceMemberStatus;
  publicKey: string | null;
  createdAt: string;
}

export interface PublicKeyLookupWire {
  email: string;
  publicKey: string;
}
