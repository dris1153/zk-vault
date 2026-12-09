import { describe, it, expect } from "vitest";
import bcrypt from "bcryptjs";
import {
  normalizeEmail,
  assertValidAuthSecret,
  hashAuthSecret,
  verifyAuthSecret,
  generateSessionToken,
  hashSessionToken,
} from "../auth-crypto";

// 44-char base64 string matching a real 32-byte Argon2id authSecret.
const SAMPLE_SECRET = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

describe("server auth-crypto", () => {
  it("normalizes emails and rejects invalid addresses", () => {
    expect(normalizeEmail("  User@Example.COM  ")).toBe("user@example.com");
    expect(() => normalizeEmail("not-an-email")).toThrow(/Invalid email/i);
    expect(() => normalizeEmail("")).toThrow(/Invalid email/i);
  });

  it("enforces 32..72 byte bounds on authSecret (prevents bcrypt truncation)", () => {
    expect(assertValidAuthSecret(SAMPLE_SECRET)).toBe(SAMPLE_SECRET);
    expect(() => assertValidAuthSecret("too-short")).toThrow(/length/i);
    expect(() => assertValidAuthSecret("a".repeat(73))).toThrow(/length/i);
  });

  it("hashes and verifies a 44-char authSecret", async () => {
    const hash = await hashAuthSecret(SAMPLE_SECRET);
    expect(hash.startsWith("$2")).toBe(true);
    expect(await verifyAuthSecret(SAMPLE_SECRET, hash)).toBe(true);
    expect(
      await verifyAuthSecret(
        "BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB=",
        hash,
      ),
    ).toBe(false);
  });

  it("verifies migrated Supabase GoTrue $2a$10$ bcrypt hashes", async () => {
    const salt2a = await bcrypt.genSalt(10);
    const rawHash = await bcrypt.hash(SAMPLE_SECRET, salt2a);
    const goTrueStyleHash = `$2a$${rawHash.slice(4)}`;
    expect(goTrueStyleHash.startsWith("$2a$10$")).toBe(true);
    expect(await verifyAuthSecret(SAMPLE_SECRET, goTrueStyleHash)).toBe(true);
  });

  it("generates unique session tokens and hashes them deterministically with SHA-256", () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);
    const h1 = hashSessionToken(t1);
    expect(h1).toHaveLength(64);
    expect(h1).toBe(hashSessionToken(t1));
  });
});
