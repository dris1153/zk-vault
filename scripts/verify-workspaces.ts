// Live PostgreSQL verification for multi-workspace sharing, ECDH invites, and
// atomic WK_1 -> WK_2 key rotation on member revocation. Invoked by verify-db.ts.

import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import {
  bytesEqual,
  createVault,
  decryptJSON,
  encryptJSON,
  generateSharingKeyPair,
  generateWorkspaceKey,
  unwrapKeyFromSender,
  wrapKeyForRecipient,
  wrapWorkspaceKeyWithDek,
} from "../lib/crypto/index";
import { hashAuthSecret } from "../lib/server/auth-crypto";
import { withTransaction } from "../lib/server/db";
import { fail, ok } from "./script-env";

const TUNING = { memKiB: 1024, iterations: 1, parallelism: 1 };

async function exportRaw(k: CryptoKey): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.exportKey("raw", k));
}

async function createTestUser(pool: Pool, label: string, ids: string[]) {
  const email = `ws-${label}-${randomUUID().slice(0, 8)}+zkverify@example.test`;
  const created = await createVault(`pw-${randomUUID()}`, email, TUNING);
  const sharing = await generateSharingKeyPair(created.dek);
  const authHash = await hashAuthSecret(created.authSecret);

  const userId = await withTransaction(async (client) => {
    const u = await client.query<{ id: string }>(
      "INSERT INTO public.vault_users (email, auth_hash, public_key) VALUES ($1, $2, $3) RETURNING id",
      [email, authHash, sharing.publicKey],
    );
    const id = u.rows[0].id;
    await client.query(
      `INSERT INTO public.vault_config (
         user_id, version, kdf_params, wrapped_dek_master, wrapped_dek_recovery, encrypted_private_key
       ) VALUES ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb, $6::jsonb)`,
      [
        id,
        created.config.version,
        JSON.stringify(created.config.kdfParams),
        JSON.stringify(created.config.wrappedDekMaster),
        JSON.stringify(created.config.wrappedDekRecovery),
        JSON.stringify(sharing.encryptedPrivateKey),
      ],
    );
    return id;
  }, pool);

  ids.push(userId);
  return { id: userId, email, dek: created.dek, sharing };
}

export async function verifyWorkspaces(pool: Pool, createdUserIds: string[]) {
  const owner = await createTestUser(pool, "owner", createdUserIds);
  const editor = await createTestUser(pool, "editor", createdUserIds);
  const revoked = await createTestUser(pool, "viewer", createdUserIds);

  // 1. Owner creates shared workspace (WK_1) + encrypted shared item.
  const wsId = randomUUID();
  const wk1 = await generateWorkspaceKey();
  const meta1 = await encryptJSON({ name: "Verify Team" }, wk1);
  const ownerWrap1 = await wrapWorkspaceKeyWithDek(wk1, owner.dek);

  await withTransaction(async (client) => {
    await client.query(
      "INSERT INTO public.workspaces (id, created_by, encrypted_meta, key_version) VALUES ($1, $2, $3::jsonb, 1)",
      [wsId, owner.id, JSON.stringify(meta1)],
    );
    await client.query(
      `INSERT INTO public.workspace_members (workspace_id, user_id, role, status, wrap_mode, wrapped_key, invited_by)
       VALUES ($1, $2, 'owner', 'active', 'dek', $3::jsonb, $2)`,
      [wsId, owner.id, JSON.stringify(ownerWrap1)],
    );
  }, pool);

  const sharedSecret = { title: "Prod DB", password: `shared-${randomUUID()}`, tags: [] };
  const itemBlob1 = await encryptJSON(sharedSecret, wk1);
  const itemRes = await pool.query<{ id: string }>(
    `INSERT INTO public.vault_items (user_id, workspace_id, type, favorite, encrypted_data, iv)
     VALUES ($1, $2, 'database', false, $3, $4) RETURNING id`,
    [owner.id, wsId, itemBlob1.ct, itemBlob1.iv],
  );
  const itemId = itemRes.rows[0].id;
  if (itemBlob1.ct.includes(sharedSecret.password)) {
    fail("Plaintext leaked in shared workspace item");
  }
  ok("workspace created with encrypted metadata and shared item");

  // 2. Owner invites editor + viewer via ECDH; editor accepts and decrypts item.
  const editorEcdh1 = await wrapKeyForRecipient(wk1, editor.sharing.publicKey, wsId);
  const revokedEcdh1 = await wrapKeyForRecipient(wk1, revoked.sharing.publicKey, wsId);
  await pool.query(
    `INSERT INTO public.workspace_members (workspace_id, user_id, role, status, wrap_mode, wrapped_key, invited_by)
     VALUES ($1, $2, 'editor', 'pending', 'ecdh', $3::jsonb, $6),
            ($1, $4, 'viewer', 'active', 'ecdh', $5::jsonb, $6)`,
    [wsId, editor.id, JSON.stringify(editorEcdh1), revoked.id, JSON.stringify(revokedEcdh1), owner.id],
  );

  const editorWk1 = await unwrapKeyFromSender(editorEcdh1, editor.sharing.privateKey, wsId);
  if (!bytesEqual(await exportRaw(editorWk1), await exportRaw(wk1))) {
    fail("Editor ECDH unwrap mismatch");
  }
  const editorDecrypted = await decryptJSON(itemBlob1, editorWk1);
  if (JSON.stringify(editorDecrypted) !== JSON.stringify(sharedSecret)) {
    fail("Editor could not decrypt shared workspace item");
  }
  const editorDekWrap1 = await wrapWorkspaceKeyWithDek(editorWk1, editor.dek);
  await pool.query(
    "UPDATE public.workspace_members SET status = 'active', wrap_mode = 'dek', wrapped_key = $1::jsonb WHERE workspace_id = $2 AND user_id = $3",
    [JSON.stringify(editorDekWrap1), wsId, editor.id],
  );
  ok("ECDH workspace invite, accept, and shared decryption verified");

  // 3. Owner kicks viewer and atomically rotates WK_1 -> WK_2 (key_version 1 -> 2).
  const wk2 = await generateWorkspaceKey();
  const meta2 = await encryptJSON({ name: "Verify Team" }, wk2);
  const itemBlob2 = await encryptJSON(sharedSecret, wk2);
  const ownerWrap2 = await wrapWorkspaceKeyWithDek(wk2, owner.dek);
  const editorEcdh2 = await wrapKeyForRecipient(wk2, editor.sharing.publicKey, wsId);

  await withTransaction(async (client) => {
    await client.query(
      "DELETE FROM public.workspace_members WHERE workspace_id = $1 AND user_id = $2",
      [wsId, revoked.id],
    );
    await client.query(
      "UPDATE public.workspaces SET encrypted_meta = $1::jsonb, key_version = key_version + 1 WHERE id = $2",
      [JSON.stringify(meta2), wsId],
    );
    await client.query(
      "UPDATE public.workspace_members SET wrap_mode = 'dek', wrapped_key = $1::jsonb WHERE workspace_id = $2 AND user_id = $3",
      [JSON.stringify(ownerWrap2), wsId, owner.id],
    );
    await client.query(
      "UPDATE public.workspace_members SET wrap_mode = 'ecdh', wrapped_key = $1::jsonb WHERE workspace_id = $2 AND user_id = $3",
      [JSON.stringify(editorEcdh2), wsId, editor.id],
    );
    await client.query(
      "UPDATE public.vault_items SET encrypted_data = $1, iv = $2 WHERE id = $3 AND workspace_id = $4",
      [itemBlob2.ct, itemBlob2.iv, itemId, wsId],
    );
  }, pool);

  // 4. Verify revoked member's WK_1 fails on rotated ciphertext while editor unwraps WK_2.
  let revokedDecrypted = false;
  try {
    await decryptJSON(itemBlob2, wk1);
    revokedDecrypted = true;
  } catch {
    revokedDecrypted = false;
  }
  if (revokedDecrypted) fail("Revoked member key WK_1 decrypted rotated WK_2 item");

  const editorWk2 = await unwrapKeyFromSender(editorEcdh2, editor.sharing.privateKey, wsId);
  const afterRot = await decryptJSON(itemBlob2, editorWk2);
  if (JSON.stringify(afterRot) !== JSON.stringify(sharedSecret)) {
    fail("Editor failed to decrypt rotated WK_2 item");
  }
  ok("atomic member kick + WK_1 -> WK_2 rotation verified");
}
