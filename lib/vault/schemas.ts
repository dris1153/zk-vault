// Per-type item schemas. The validated object is what gets JSON-encrypted into
// `encrypted_data`. `type` and `favorite` live as plaintext columns separately.

import { z } from "zod";
import type { VaultItemType } from "@/lib/types/vault";

const tags = z.array(z.string()).default([]);
const title = z.string().min(1, "Vui lòng nhập tiêu đề");

export const apiKeyFieldSchema = z.object({
  label: z.string().min(1, "Vui lòng nhập tên trường"),
  envKey: z.string().optional(),
  value: z.string().default(""),
  secret: z.boolean().default(false),
});

export type ApiKeyFieldData = z.infer<typeof apiKeyFieldSchema>;

export const loginSchema = z.object({
  title,
  auth_method: z.string().optional(), // "credential" (default) | "oauth"
  platform: z.string().optional(), // explicit platform id for self-hosted/custom domains
  username: z.string().default(""),
  password: z.string().default(""),
  url: z.string().optional(),
  totp_secret: z.string().optional(),
  oauth_provider: z.string().optional(),
  oauth_account: z.string().optional(),
  notes: z.string().optional(),
  tags,
});

export const authenticatorSchema = z.object({
  title,
  account: z.string().default(""),
  totp_secret: z.string().min(1, "Vui lòng nhập secret hoặc quét QR"),
  notes: z.string().optional(),
  tags,
});

export const walletSchema = z.object({
  title,
  network: z.string().default(""),
  address: z.string().default(""),
  private_key: z.string().default(""),
  seed_phrase: z.string().optional(),
  derivation_path: z.string().optional(),
  notes: z.string().optional(),
  tags,
});

export const sshKeySchema = z.object({
  title,
  host: z.string().optional(),
  port: z.string().optional(),
  username: z.string().optional(),
  private_key: z.string().default(""),
  public_key: z.string().optional(),
  passphrase: z.string().optional(),
  notes: z.string().optional(),
  tags,
});

export const secureNoteSchema = z.object({
  title,
  content: z.string().default(""),
  tags,
});

export const apiKeySchema = z.object({
  title,
  service: z.string().default(""),
  preset: z.string().optional(),
  key: z.string().default(""),
  secret: z.string().optional(),
  fields: z.array(apiKeyFieldSchema).optional(),
  notes: z.string().optional(),
  tags,
});

export const databaseSchema = z.object({
  title,
  engine: z.string().default(""),
  scheme: z.string().optional(),
  host: z.string().default(""),
  port: z.string().optional(),
  database: z.string().optional(),
  username: z.string().default(""),
  password: z.string().default(""),
  params: z.string().optional(),
  notes: z.string().optional(),
  tags,
});

export const schemaByType: Record<VaultItemType, z.ZodTypeAny> = {
  login: loginSchema,
  authenticator: authenticatorSchema,
  wallet: walletSchema,
  ssh_key: sshKeySchema,
  secure_note: secureNoteSchema,
  api_key: apiKeySchema,
  database: databaseSchema,
};

export type ItemData = Record<string, unknown>;

/** Validate + normalize the payload for a given item type. Throws on invalid. */
export function parseItemData(type: VaultItemType, data: unknown): ItemData {
  return schemaByType[type].parse(data) as ItemData;
}
