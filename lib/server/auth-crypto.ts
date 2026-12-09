// Pure server auth hashing and token primitives (Node-only, unit-testable).
// Uses pure-JS bcryptjs (cost 10) for 100% compatibility with migrated
// Supabase GoTrue `$2a$10$...` password hashes.

import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";

const EMAIL_RE = /^\S+@\S+\.\S+$/;
const BCRYPT_ROUNDS = 10;
const MIN_SECRET_BYTES = 32;
const MAX_SECRET_BYTES = 72;

// Valid 60-char cost-10 bcrypt hash used when login email is absent (timing parity).
const DUMMY_BCRYPT_HASH =
  "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

export function normalizeEmail(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new Error("Invalid email address");
  }
  const email = raw.trim().toLowerCase();
  if (!email || !EMAIL_RE.test(email)) {
    throw new Error("Invalid email address");
  }
  return email;
}

export function assertValidAuthSecret(raw: unknown): string {
  if (typeof raw !== "string") {
    throw new Error("Invalid auth secret");
  }
  const len = Buffer.byteLength(raw, "utf8");
  if (len < MIN_SECRET_BYTES || len > MAX_SECRET_BYTES) {
    throw new Error("Invalid auth secret length");
  }
  return raw;
}

export async function hashAuthSecret(authSecret: string): Promise<string> {
  const valid = assertValidAuthSecret(authSecret);
  return bcrypt.hash(valid, BCRYPT_ROUNDS);
}

export async function verifyAuthSecret(
  authSecret: string,
  authHash: string,
): Promise<boolean> {
  if (typeof authSecret !== "string" || typeof authHash !== "string") {
    return false;
  }
  const len = Buffer.byteLength(authSecret, "utf8");
  if (len < MIN_SECRET_BYTES || len > MAX_SECRET_BYTES) {
    return false;
  }
  const normalized = authHash.startsWith("$2y$")
    ? `$2a$${authHash.slice(4)}`
    : authHash;
  try {
    return await bcrypt.compare(authSecret, normalized);
  } catch {
    return false;
  }
}

export async function verifyDummyAuthSecret(authSecret: unknown): Promise<void> {
  const input =
    typeof authSecret === "string" && authSecret.length > 0
      ? authSecret.slice(0, MAX_SECRET_BYTES)
      : "dummy-auth-secret-placeholder-value-00000000";
  await bcrypt.compare(input, DUMMY_BCRYPT_HASH).catch(() => {});
}

export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}
