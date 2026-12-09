// DB-backed HttpOnly session management and Postgres row normalizers.

import { cookies } from "next/headers";
import type { Pool, PoolClient } from "pg";
import type {
  EncryptedBlobWire,
  KdfParamsWire,
  VaultConfigRow,
  VaultItemRow,
  VaultItemType,
} from "@/lib/types/vault";
import { query } from "./db";
import { toIsoTimestamp } from "./db-config";
import { generateSessionToken, hashSessionToken } from "./auth-crypto";
import { ApiError } from "./http";

export const SESSION_COOKIE = "zkvault_session";
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;

export interface ActiveSession {
  userId: string;
  tokenHash: string;
}

export async function createSession(
  db: Pool | PoolClient,
  userId: string,
): Promise<string> {
  await db.query(
    "DELETE FROM public.vault_sessions WHERE user_id = $1 AND expires_at <= now()",
    [userId],
  );
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  await db.query(
    `INSERT INTO public.vault_sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + ($3 || ' seconds')::interval)`,
    [tokenHash, userId, String(SESSION_TTL_SECONDS)],
  );
  return token;
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  });
}

export async function getOptionalSession(): Promise<ActiveSession | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;

  const tokenHash = hashSessionToken(raw);
  const res = await query<{ user_id: string }>(
    `SELECT user_id
     FROM public.vault_sessions
     WHERE token_hash = $1 AND expires_at > now()
     LIMIT 1`,
    [tokenHash],
  );
  const row = res.rows[0];
  if (!row) return null;
  return { userId: row.user_id, tokenHash };
}

export async function requireSession(): Promise<ActiveSession> {
  const session = await getOptionalSession();
  if (!session) throw new ApiError(401, "Unauthorized");
  return session;
}

export interface RawConfigDbRow {
  user_id: string;
  version: number;
  kdf_params: KdfParamsWire;
  wrapped_dek_master: EncryptedBlobWire;
  wrapped_dek_recovery: EncryptedBlobWire;
  encrypted_private_key?: EncryptedBlobWire | null;
  created_at: Date | string;
  updated_at: Date | string;
}

export function normalizeConfigRow(row: RawConfigDbRow): VaultConfigRow {
  return {
    user_id: row.user_id,
    version: row.version,
    kdf_params: row.kdf_params,
    wrapped_dek_master: row.wrapped_dek_master,
    wrapped_dek_recovery: row.wrapped_dek_recovery,
    encrypted_private_key: row.encrypted_private_key ?? null,
    created_at: toIsoTimestamp(row.created_at),
    updated_at: toIsoTimestamp(row.updated_at),
  };
}

export interface RawItemDbRow {
  id: string;
  user_id: string;
  workspace_id?: string | null;
  type: VaultItemType;
  favorite: boolean;
  encrypted_data: string;
  iv: string;
  created_at: Date | string;
  updated_at: Date | string;
}

export function normalizeItemRow(row: RawItemDbRow): VaultItemRow {
  return {
    id: row.id,
    user_id: row.user_id,
    workspace_id: row.workspace_id ?? null,
    type: row.type,
    favorite: row.favorite,
    encrypted_data: row.encrypted_data,
    iv: row.iv,
    created_at: toIsoTimestamp(row.created_at),
    updated_at: toIsoTimestamp(row.updated_at),
  };
}
