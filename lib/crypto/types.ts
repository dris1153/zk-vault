// Crypto domain types. All binary values are base64-encoded strings so they
// can be stored as JSON in PostgreSQL without binary columns.

// KEK derivation params. NOTE: the auth secret is NOT derived from these - its
// salt is email-derived and its cost is the fixed AUTH_KDF constant, so login
// needs no DB read (avoids the read-config-before-auth circular dependency).
export interface KdfParams {
  algo: "argon2id";
  memKiB: number; // Argon2 memory cost in KiB
  iterations: number; // Argon2 time cost
  parallelism: number; // Argon2 lanes
  saltMaster: string; // base64 (16 bytes) - derives KEK that wraps the DEK
  saltRecovery: string; // base64 (16 bytes) - derives KEK from the recovery key
}

export interface EncryptedBlob {
  iv: string; // base64 (12 bytes)
  ct: string; // base64 (ciphertext + GCM auth tag)
}

export type WrappedKey = EncryptedBlob;

/** Everything PostgreSQL stores in the vault_config row (all non-secret/ciphertext). */
export interface VaultConfigCrypto {
  version: number; // envelope schema version, for future KDF/AEAD migrations
  kdfParams: KdfParams;
  wrappedDekMaster: WrappedKey;
  wrappedDekRecovery: WrappedKey;
  encryptedPrivateKey?: EncryptedBlob | null;
}

/** Workspace key wrapped to a recipient's ECDH P-256 public key via ephemeral ECDH + HKDF. */
export interface EcdhWrappedKey {
  ephemeralPub: string; // base64 raw 65-byte uncompressed P-256 public key
  iv: string; // base64 12-byte AES-GCM IV
  ct: string; // base64 AES-GCM ciphertext + tag
}

/** Per-user asymmetric sharing identity. privateKey is non-extractable in RAM. */
export interface SharingKeyPair {
  publicKey: string; // base64 raw 65-byte uncompressed P-256 public key
  encryptedPrivateKey: EncryptedBlob; // PKCS#8 private key encrypted by personal DEK
  privateKey: CryptoKey; // non-extractable ECDH P-256 private key in RAM
}

/** Optional KDF cost overrides (used by tests to keep Argon2 fast). */
export type KdfTuning = Partial<
  Pick<KdfParams, "memKiB" | "iterations" | "parallelism">
>;

export interface CreatedVault {
  config: VaultConfigCrypto;
  dek: CryptoKey; // lives in RAM only
  recoveryWords: string[]; // 24 words, shown to the user exactly once
  authSecret: string; // base64, sent to the auth API (server stores bcrypt hash)
}

export interface ChangeMasterResult {
  kdfParams: KdfParams; // new saltMaster (recovery untouched)
  wrappedDekMaster: WrappedKey; // DEK re-wrapped under the new master KEK
  authSecret: string; // new derived login secret
}

export interface RotateRecoveryResult {
  kdfParams: KdfParams; // new saltRecovery (saltMaster untouched)
  wrappedDekRecovery: WrappedKey; // DEK re-wrapped under the new recovery KEK
  recoveryWords: string[]; // the new 24 words, shown to the user once
}
