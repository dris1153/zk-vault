// Browser client for vault_config reads and atomic key-wrap rotations.

import type { VaultConfigCrypto } from "@/lib/crypto";
import type { EncryptedBlobWire, VaultConfigRow } from "@/lib/types/vault";
import { apiFetch } from "./http";

export function rowToConfig(row: VaultConfigRow): VaultConfigCrypto {
  return {
    version: row.version,
    kdfParams: row.kdf_params,
    wrappedDekMaster: row.wrapped_dek_master,
    wrappedDekRecovery: row.wrapped_dek_recovery,
    encryptedPrivateKey: row.encrypted_private_key ?? null,
  };
}

export async function getVaultConfig(): Promise<VaultConfigCrypto | null> {
  const res = await apiFetch<{ config: VaultConfigRow | null }>(
    "/api/vault/config",
  );
  return res.config ? rowToConfig(res.config) : null;
}

export async function getVaultConfigWithPublicKey(): Promise<{
  config: VaultConfigCrypto;
  publicKey: string | null;
} | null> {
  const res = await apiFetch<{
    config: VaultConfigRow | null;
    publicKey?: string | null;
  }>("/api/vault/config");
  if (!res.config) return null;
  return {
    config: rowToConfig(res.config),
    publicKey: res.publicKey ?? null,
  };
}

export async function rotateMasterOnServer(payload: {
  currentAuthSecret: string;
  newAuthSecret: string;
  saltMaster: string;
  wrappedDekMaster: EncryptedBlobWire;
}): Promise<void> {
  await apiFetch<{ ok: boolean }>("/api/vault/change-master", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateRecoveryWrap(payload: {
  saltRecovery: string;
  wrappedDekRecovery: EncryptedBlobWire;
}): Promise<void> {
  await apiFetch<{ ok: boolean }>("/api/vault/config/recovery", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}
