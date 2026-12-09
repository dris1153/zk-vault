// First-run provisioning + unlock orchestration against /api/auth/*.
// Pure crypto stays in lib/crypto; in-RAM stores stay in lib/vault.

import {
  createVault,
  deriveAuthSecret,
  generateSharingKeyPair,
  type KdfTuning,
  type VaultConfigCrypto,
} from "@/lib/crypto";
import { getVaultEmail, setVaultEmail } from "@/lib/vault/identity";
import { apiFetch } from "./http";
import { awaitPendingLogout, signInVault } from "./auth";
import { rowToConfig } from "./vault-config";

export interface ProvisionResult {
  userId: string;
  email: string;
  dek: CryptoKey;
  privateKey: CryptoKey;
  publicKey: string;
  recoveryWords: string[];
}

export interface AuthenticateResult {
  userId: string;
  email: string;
  config: VaultConfigCrypto;
  publicKey: string | null;
}

/** Create envelope + ECDH sharing keypair locally and register in one server txn. */
export async function provisionVault(
  email: string,
  masterPassword: string,
  tuning?: KdfTuning,
): Promise<ProvisionResult> {
  setVaultEmail(email);
  const canonicalEmail = getVaultEmail();
  const created = await createVault(masterPassword, email, tuning);
  const sharing = await generateSharingKeyPair(created.dek);

  await awaitPendingLogout();
  const res = await apiFetch<{ userId: string }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({
      email: canonicalEmail,
      authSecret: created.authSecret,
      config: created.config,
      publicKey: sharing.publicKey,
      encryptedPrivateKey: sharing.encryptedPrivateKey,
    }),
  });

  return {
    userId: res.userId,
    email: canonicalEmail ?? email.trim().toLowerCase(),
    dek: created.dek,
    privateKey: sharing.privateKey,
    publicKey: sharing.publicKey,
    recoveryWords: created.recoveryWords,
  };
}

/** Derive authSecret locally (0 DB reads), authenticate, and receive config + publicKey. */
export async function authenticate(
  email: string,
  masterPassword: string,
  tuning?: KdfTuning,
): Promise<AuthenticateResult> {
  setVaultEmail(email);
  const canonicalEmail = getVaultEmail() ?? email.trim().toLowerCase();
  const authSecret = await deriveAuthSecret(masterPassword, email, tuning);
  const { userId, config: row, publicKey } = await signInVault(authSecret);
  if (!row) throw new Error("Authenticated but no vault config found");
  return { userId, email: canonicalEmail, config: rowToConfig(row), publicKey };
}
