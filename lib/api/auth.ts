// Browser auth API calls. The secret sent here is the client-derived authSecret
// (base64 Argon2id output) - never the raw master password.

import type { VaultConfigRow } from "@/lib/types/vault";
import { getVaultEmail } from "@/lib/vault/identity";
import { apiFetch } from "./http";

let pendingLogout: Promise<void> | null = null;

/** Ensure any in-flight logout finishes before a new login/register sets cookies. */
export async function awaitPendingLogout(): Promise<void> {
  if (!pendingLogout) return;
  await pendingLogout.catch(() => {});
}

function requireEmail(): string {
  const email = getVaultEmail();
  if (!email) throw new Error("Chưa có email vault. Nhập email để mở khóa.");
  return email;
}

export interface SignInResult {
  userId: string;
  config: VaultConfigRow | null;
  publicKey: string | null;
}

/** Sign in with the derived authSecret; returns userId, vault_config, and sharing publicKey. */
export async function signInVault(authSecret: string): Promise<SignInResult> {
  await awaitPendingLogout();
  const res = await apiFetch<{
    userId: string;
    config: VaultConfigRow | null;
    publicKey?: string | null;
  }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: requireEmail(), authSecret }),
  });
  return {
    userId: res.userId,
    config: res.config,
    publicKey: res.publicKey ?? null,
  };
}

export function signOutVault(): Promise<void> {
  const p = apiFetch<{ ok: boolean }>("/api/auth/logout", { method: "POST" })
    .then(() => undefined)
    .finally(() => {
      if (pendingLogout === p) pendingLogout = null;
    });
  pendingLogout = p;
  return p;
}
