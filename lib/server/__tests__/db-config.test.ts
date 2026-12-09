import { describe, it, expect } from "vitest";
import { parsePgConfig, toIsoTimestamp } from "../db-config";

describe("parsePgConfig", () => {
  it("strips sslmode=require and allows self-signed certs by default on IP hosts", () => {
    const cfg = parsePgConfig(
      "postgres://vault:secret@203.0.113.10:5432/vaultdb?sslmode=require",
      false,
    );
    expect(cfg.connectionString).toBe(
      "postgres://vault:secret@203.0.113.10:5432/vaultdb",
    );
    expect(cfg.connectionString).not.toContain("sslmode");
    expect(cfg.ssl).toEqual({ rejectUnauthorized: false });
  });

  it("enforces strict CA verification for sslmode=require when sslStrict=true", () => {
    const cfg = parsePgConfig(
      "postgres://vault:secret@203.0.113.10:5432/vaultdb?sslmode=require",
      true,
    );
    expect(cfg.ssl).toEqual({ rejectUnauthorized: true });
  });

  it("handles sslmode=prefer, verify-full, verify-ca, disable, and omitted", () => {
    expect(
      parsePgConfig("postgres://u:p@host:5432/db?sslmode=prefer", false).ssl,
    ).toEqual({ rejectUnauthorized: false });
    expect(
      parsePgConfig("postgres://u:p@host:5432/db?sslmode=verify-full", false).ssl,
    ).toEqual({ rejectUnauthorized: true });
    expect(
      parsePgConfig("postgres://u:p@host:5432/db?sslmode=verify-ca", false).ssl,
    ).toEqual({ rejectUnauthorized: true });
    expect(
      parsePgConfig("postgres://u:p@host:5432/db?sslmode=disable", true).ssl,
    ).toBe(false);
    expect(parsePgConfig("postgres://u:p@host:5432/db", true).ssl).toBe(false);
  });

  it("preserves unrelated query parameters when stripping sslmode", () => {
    const cfg = parsePgConfig(
      "postgres://u:p@203.0.113.10:5432/db?application_name=zkvault&sslmode=require",
      false,
    );
    expect(cfg.connectionString).toContain("application_name=zkvault");
    expect(cfg.connectionString).not.toContain("sslmode");
  });

  it("strips SSLMODE case-insensitively and ssl=true query params", () => {
    const upper = parsePgConfig(
      "postgresql://u:p@203.0.113.10:5432/db?SSLMODE=require",
      false,
    );
    expect(upper.connectionString).not.toMatch(/sslmode/i);
    expect(upper.ssl).toEqual({ rejectUnauthorized: false });

    const sslTrue = parsePgConfig(
      "postgres://u:p@203.0.113.10:5432/db?ssl=true",
      false,
    );
    expect(sslTrue.connectionString).not.toMatch(/ssl=/i);
    expect(sslTrue.ssl).toEqual({ rejectUnauthorized: false });
  });

  it("throws on empty, malformed, or non-postgres connection strings", () => {
    expect(() => parsePgConfig("")).toThrow(/DATABASE_URL/i);
    expect(() => parsePgConfig("not-a-url")).toThrow(/Invalid PostgreSQL/i);
    expect(() => parsePgConfig("http://203.0.113.10:5432/db")).toThrow(
      /postgres:\/\//i,
    );
  });

  it("normalizes Date and string timestamps to ISO strings", () => {
    const d = new Date("2026-12-09T03:00:00.000Z");
    expect(toIsoTimestamp(d)).toBe("2026-12-09T03:00:00.000Z");
    expect(toIsoTimestamp("2026-12-09T03:00:00.000Z")).toBe(
      "2026-12-09T03:00:00.000Z",
    );
  });
});
