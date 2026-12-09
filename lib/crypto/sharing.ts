// Zero-knowledge workspace key sharing using native Web Crypto only:
// ECDH P-256 + HKDF-SHA256 (bound to workspaceId) + AES-256-GCM.
// Zero external dependencies; raw secret byte buffers are scrubbed in finally.

import { encryptBytes, decryptBytes } from "./aes";
import { ab, base64ToBytes, bytesToBase64, randomBytes, utf8 } from "./encoding";
import type { EcdhWrappedKey, EncryptedBlob, SharingKeyPair } from "./types";

const ECDH_PARAMS: EcKeyGenParams = { name: "ECDH", namedCurve: "P-256" };
const HKDF_PREFIX = "zkvault-ws-key-v1:";
const RAW_P256_PUB_LEN = 65;
const WK_BYTES = 32;

function decodeP256PublicKey(publicKeyB64: string): Uint8Array {
  const bytes = base64ToBytes(publicKeyB64);
  if (bytes.length !== RAW_P256_PUB_LEN || bytes[0] !== 0x04) {
    throw new Error("Invalid ECDH P-256 public key");
  }
  return bytes;
}

function importPublicKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", ab(raw), ECDH_PARAMS, true, []);
}

function importWorkspaceKey(raw: Uint8Array): Promise<CryptoKey> {
  if (raw.length !== WK_BYTES) throw new Error("Invalid workspace key length");
  return crypto.subtle.importKey(
    "raw",
    ab(raw),
    { name: "AES-GCM" },
    true, // extractable in RAM so owner can wrap for invitees or rotate
    ["encrypt", "decrypt"],
  );
}

async function deriveEcdhWrapKey(
  sharedBits: Uint8Array,
  ephPubRaw: Uint8Array,
  workspaceId: string,
  usage: "encrypt" | "decrypt",
): Promise<CryptoKey> {
  const wsId = workspaceId.trim().toLowerCase();
  if (!wsId) throw new Error("Missing workspaceId for HKDF binding");
  const hkdfBase = await crypto.subtle.importKey("raw", ab(sharedBits), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: ab(ephPubRaw), info: ab(utf8.encode(`${HKDF_PREFIX}${wsId}`)) },
    hkdfBase,
    { name: "AES-GCM", length: 256 },
    false,
    [usage],
  );
}

/** Generate an ECDH P-256 sharing identity; wrap private key with personal DEK. */
export async function generateSharingKeyPair(
  personalDek: CryptoKey,
): Promise<SharingKeyPair> {
  const kp = await crypto.subtle.generateKey(ECDH_PARAMS, true, ["deriveBits"]);
  const pubRaw = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", kp.privateKey));
  try {
    const encryptedPrivateKey = await encryptBytes(pkcs8, personalDek);
    const privateKey = await crypto.subtle.importKey(
      "pkcs8",
      ab(pkcs8),
      ECDH_PARAMS,
      false, // non-extractable in RAM
      ["deriveBits"],
    );
    return {
      publicKey: bytesToBase64(pubRaw),
      encryptedPrivateKey,
      privateKey,
    };
  } finally {
    pkcs8.fill(0);
  }
}

/** Decrypt PKCS#8 private key with personal DEK and import as non-extractable. */
export async function unlockSharingPrivateKey(
  encryptedPrivateKey: EncryptedBlob,
  personalDek: CryptoKey,
): Promise<CryptoKey> {
  const pkcs8 = await decryptBytes(encryptedPrivateKey, personalDek);
  try {
    return await crypto.subtle.importKey(
      "pkcs8",
      ab(pkcs8),
      ECDH_PARAMS,
      false,
      ["deriveBits"],
    );
  } finally {
    pkcs8.fill(0);
  }
}

/** Deterministic 64-bit uppercase fingerprint (XXXX-XXXX-XXXX-XXXX) for key verification. */
export async function publicKeyFingerprint(publicKeyB64: string): Promise<string> {
  const raw = decodeP256PublicKey(publicKeyB64);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", ab(raw)));
  const hex = Array.from(digest.slice(0, 8))
    .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
    .join("");
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}`;
}

/** Generate a fresh 256-bit random AES-GCM Workspace Key (WK). */
export async function generateWorkspaceKey(): Promise<CryptoKey> {
  const raw = randomBytes(WK_BYTES);
  try {
    return await importWorkspaceKey(raw);
  } finally {
    raw.fill(0);
  }
}

export async function wrapWorkspaceKeyWithDek(
  wk: CryptoKey,
  personalDek: CryptoKey,
): Promise<EncryptedBlob> {
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", wk));
  try {
    return await encryptBytes(raw, personalDek);
  } finally {
    raw.fill(0);
  }
}

export async function unwrapWorkspaceKeyWithDek(
  blob: EncryptedBlob,
  personalDek: CryptoKey,
): Promise<CryptoKey> {
  const raw = await decryptBytes(blob, personalDek);
  try {
    return await importWorkspaceKey(raw);
  } finally {
    raw.fill(0);
  }
}

/** Wrap a workspace key to a recipient's P-256 public key bound to workspaceId. */
export async function wrapKeyForRecipient(
  wk: CryptoKey,
  recipientPublicKeyB64: string,
  workspaceId: string,
): Promise<EcdhWrappedKey> {
  const recipientPub = await importPublicKey(decodeP256PublicKey(recipientPublicKeyB64));
  const eph = await crypto.subtle.generateKey(ECDH_PARAMS, false, ["deriveBits"]);
  const ephPubRaw = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  let shared: Uint8Array | null = null;
  let rawWk: Uint8Array | null = null;
  try {
    shared = new Uint8Array(
      await crypto.subtle.deriveBits({ name: "ECDH", public: recipientPub }, eph.privateKey, 256),
    );
    rawWk = new Uint8Array(await crypto.subtle.exportKey("raw", wk));
    const wrapKey = await deriveEcdhWrapKey(shared, ephPubRaw, workspaceId, "encrypt");
    const enc = await encryptBytes(rawWk, wrapKey);
    return { ephemeralPub: bytesToBase64(ephPubRaw), iv: enc.iv, ct: enc.ct };
  } finally {
    shared?.fill(0);
    rawWk?.fill(0);
  }
}

/** Unwrap an ECDH-wrapped workspace key using the recipient's in-RAM private key. */
export async function unwrapKeyFromSender(
  wrapped: EcdhWrappedKey,
  recipientPrivateKey: CryptoKey,
  workspaceId: string,
): Promise<CryptoKey> {
  const ephPubRaw = decodeP256PublicKey(wrapped.ephemeralPub);
  const ephPub = await importPublicKey(ephPubRaw);
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: ephPub }, recipientPrivateKey, 256),
  );
  let rawWk: Uint8Array | null = null;
  try {
    const wrapKey = await deriveEcdhWrapKey(shared, ephPubRaw, workspaceId, "decrypt");
    rawWk = await decryptBytes({ iv: wrapped.iv, ct: wrapped.ct }, wrapKey);
    return await importWorkspaceKey(rawWk);
  } finally {
    shared.fill(0);
    rawWk?.fill(0);
  }
}
