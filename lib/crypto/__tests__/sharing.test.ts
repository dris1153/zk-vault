import { describe, it, expect } from "vitest";
import {
  bytesEqual,
  decryptJSON,
  encryptJSON,
  generateSharingKeyPair,
  generateWorkspaceKey,
  publicKeyFingerprint,
  unlockSharingPrivateKey,
  unwrapKeyFromSender,
  unwrapWorkspaceKeyWithDek,
  wrapKeyForRecipient,
  wrapWorkspaceKeyWithDek,
} from "../index";

async function randomAesKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
}

async function exportRaw(k: CryptoKey): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.exportKey("raw", k));
}

describe("ECDH P-256 sharing & workspace keys", () => {
  it("generates a non-extractable private key and unlocks it with the same DEK", async () => {
    const dek = await randomAesKey();
    const otherDek = await randomAesKey();
    const pair = await generateSharingKeyPair(dek);

    expect(pair.privateKey.extractable).toBe(false);
    expect(pair.publicKey.length).toBeGreaterThan(20);

    const unlocked = await unlockSharingPrivateKey(
      pair.encryptedPrivateKey,
      dek,
    );
    expect(unlocked.extractable).toBe(false);

    await expect(
      unlockSharingPrivateKey(pair.encryptedPrivateKey, otherDek),
    ).rejects.toThrow();
  });

  it("computes deterministic XXXX-XXXX-XXXX-XXXX fingerprints that differ across keys", async () => {
    const dek = await randomAesKey();
    const a = await generateSharingKeyPair(dek);
    const b = await generateSharingKeyPair(dek);

    const fpA1 = await publicKeyFingerprint(a.publicKey);
    const fpA2 = await publicKeyFingerprint(a.publicKey);
    const fpB = await publicKeyFingerprint(b.publicKey);

    expect(fpA1).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(fpA1).toBe(fpA2);
    expect(fpA1).not.toBe(fpB);
  });

  it("wraps and unwraps a Workspace Key with DEK", async () => {
    const dek = await randomAesKey();
    const wrongDek = await randomAesKey();
    const wk = await generateWorkspaceKey();

    const wrapped = await wrapWorkspaceKeyWithDek(wk, dek);
    const unwrapped = await unwrapWorkspaceKeyWithDek(wrapped, dek);

    expect(bytesEqual(await exportRaw(wk), await exportRaw(unwrapped))).toBe(true);
    await expect(unwrapWorkspaceKeyWithDek(wrapped, wrongDek)).rejects.toThrow();
  });

  it("wraps WK for recipient via ephemeral ECDH + HKDF bound to workspaceId", async () => {
    const dekRecipient = await randomAesKey();
    const dekOther = await randomAesKey();
    const recipient = await generateSharingKeyPair(dekRecipient);
    const other = await generateSharingKeyPair(dekOther);

    const wk = await generateWorkspaceKey();
    const wsId = "11111111-1111-4111-8111-111111111111";
    const otherWsId = "22222222-2222-4222-8222-222222222222";

    const wrapped = await wrapKeyForRecipient(wk, recipient.publicKey, wsId);
    const unwrapped = await unwrapKeyFromSender(
      wrapped,
      recipient.privateKey,
      wsId,
    );

    expect(bytesEqual(await exportRaw(wk), await exportRaw(unwrapped))).toBe(true);

    // Payload encrypted under wk decrypts identically with unwrapped key.
    const secret = { title: "Shared DB", password: "top-secret-password" };
    const ct = await encryptJSON(secret, wk);
    expect(await decryptJSON(ct, unwrapped)).toEqual(secret);

    // Cross-workspace replay MUST fail because HKDF info binds workspaceId.
    await expect(
      unwrapKeyFromSender(wrapped, recipient.privateKey, otherWsId),
    ).rejects.toThrow();

    // Wrong recipient private key MUST fail.
    await expect(
      unwrapKeyFromSender(wrapped, other.privateKey, wsId),
    ).rejects.toThrow();

    // Tampered ciphertext MUST fail AES-GCM auth tag verification.
    const tampered = {
      ...wrapped,
      ct: wrapped.ct.slice(0, -2) + (wrapped.ct.endsWith("AA") ? "BB" : "AA"),
    };
    await expect(
      unwrapKeyFromSender(tampered, recipient.privateKey, wsId),
    ).rejects.toThrow();
  });
});
