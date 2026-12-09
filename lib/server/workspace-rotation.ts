// Shared atomic Workspace Key (WK) rotation transaction used by both member kick
// (DELETE /api/workspaces/[id]/members/[userId]) and manual rotation
// (POST /api/workspaces/[id]/rotate-key). Enforces exact member-set, wrapMode
// invariants, and per-item IV compare-and-swap to prevent silent data loss.

import {
  isEncryptedBlobWire,
  sanitizeEncryptedBlob,
  type EncryptedBlobWire,
} from "@/lib/types/vault";
import {
  isEcdhWrappedKeyWire,
  sanitizeEcdhWrappedKey,
  type EcdhWrappedKeyWire,
  type WorkspaceMemberStatus,
  type WrapMode,
} from "@/lib/types/workspace";
import { withTransaction } from "./db";
import { ApiError, assertUuid } from "./http";
import {
  assertExpectedKeyVersion,
  assertValidP256PublicKey,
  countActiveOwners,
  getMembership,
  requireWorkspaceOwner,
} from "./workspaces";

interface MemberWrapInput {
  userId: string;
  wrapMode: WrapMode;
  wrappedKey: EncryptedBlobWire | EcdhWrappedKeyWire;
}

interface ItemReencryptInput {
  id: string;
  encrypted_data: string;
  iv: string;
  expectedIv: string;
}

async function parseMemberWraps(raw: unknown): Promise<MemberWrapInput[]> {
  if (!Array.isArray(raw)) throw new ApiError(400, "memberWraps must be an array");
  const out: MemberWrapInput[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") throw new ApiError(400, "Invalid memberWrap");
    const o = entry as Record<string, unknown>;
    const uid = assertUuid(o.userId, "member userId");
    if (seen.has(uid)) throw new ApiError(400, "Duplicate userId in memberWraps");
    seen.add(uid);
    if (o.wrapMode === "dek" && isEncryptedBlobWire(o.wrappedKey)) {
      out.push({ userId: uid, wrapMode: "dek", wrappedKey: sanitizeEncryptedBlob(o.wrappedKey) });
    } else if (o.wrapMode === "ecdh" && isEcdhWrappedKeyWire(o.wrappedKey)) {
      await assertValidP256PublicKey(o.wrappedKey.ephemeralPub);
      out.push({ userId: uid, wrapMode: "ecdh", wrappedKey: sanitizeEcdhWrappedKey(o.wrappedKey) });
    } else {
      throw new ApiError(400, "Invalid wrappedKey in memberWraps");
    }
  }
  return out;
}

function parseReencryptedItems(raw: unknown): ItemReencryptInput[] {
  if (!Array.isArray(raw)) throw new ApiError(400, "items must be an array");
  const out: ItemReencryptInput[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") throw new ApiError(400, "Invalid item entry");
    const o = entry as Record<string, unknown>;
    const id = assertUuid(o.id, "item id");
    if (seen.has(id)) throw new ApiError(400, "Duplicate item id in rotation");
    seen.add(id);
    if (
      typeof o.encrypted_data !== "string" || !o.encrypted_data ||
      typeof o.iv !== "string" || !o.iv ||
      typeof o.expectedIv !== "string" || !o.expectedIv
    ) {
      throw new ApiError(400, "Invalid re-encrypted item payload");
    }
    out.push({ id, encrypted_data: o.encrypted_data, iv: o.iv, expectedIv: o.expectedIv });
  }
  return out;
}

export async function executeWorkspaceRotation(opts: {
  workspaceId: string;
  callerId: string;
  removeUserId: string | null;
  body: Record<string, unknown>;
}): Promise<number> {
  const { workspaceId, callerId, removeUserId, body } = opts;
  const expectedKeyVersion = assertExpectedKeyVersion(body.expectedKeyVersion);
  if (!isEncryptedBlobWire(body.encryptedMeta)) {
    throw new ApiError(400, "Invalid encryptedMeta payload");
  }
  const encryptedMeta = sanitizeEncryptedBlob(body.encryptedMeta);
  const memberWraps = await parseMemberWraps(body.memberWraps);
  const items = parseReencryptedItems(body.items);

  return withTransaction(async (client) => {
    const ws = await client.query<{ key_version: number }>(
      "SELECT key_version FROM public.workspaces WHERE id = $1 FOR UPDATE",
      [workspaceId],
    );
    if (!ws.rows[0]) throw new ApiError(404, "Workspace not found");
    await requireWorkspaceOwner(client, workspaceId, callerId);
    if (ws.rows[0].key_version !== expectedKeyVersion) {
      throw new ApiError(409, "Workspace key version changed concurrently");
    }

    if (removeUserId !== null) {
      const target = await getMembership(client, workspaceId, removeUserId);
      if (!target) throw new ApiError(404, "Không tìm thấy thành viên.");
      if (target.status === "active" && target.role === "owner") {
        if ((await countActiveOwners(client, workspaceId)) <= 1) {
          throw new ApiError(409, "Không thể xóa Owner duy nhất của workspace.");
        }
      }
      await client.query(
        "DELETE FROM public.workspace_members WHERE workspace_id = $1 AND user_id = $2",
        [workspaceId, removeUserId],
      );
    }

    const remMembers = await client.query<{
      user_id: string;
      status: WorkspaceMemberStatus;
    }>(
      "SELECT user_id, status FROM public.workspace_members WHERE workspace_id = $1 FOR UPDATE",
      [workspaceId],
    );
    const statusById = new Map(remMembers.rows.map((r) => [r.user_id, r.status]));
    if (
      statusById.size !== memberWraps.length ||
      !memberWraps.every((w) => statusById.has(w.userId))
    ) {
      throw new ApiError(409, "Workspace members changed concurrently");
    }
    for (const w of memberWraps) {
      const st = statusById.get(w.userId);
      if (w.userId === callerId) {
        if (st !== "active" || w.wrapMode !== "dek") {
          throw new ApiError(400, "Caller wrapMode must be dek");
        }
      } else if (w.wrapMode !== "ecdh") {
        throw new ApiError(400, "Non-caller member wrapMode must be ecdh");
      }
    }

    const curItems = await client.query<{ id: string; iv: string }>(
      "SELECT id, iv FROM public.vault_items WHERE workspace_id = $1 FOR UPDATE",
      [workspaceId],
    );
    const curIvById = new Map(curItems.rows.map((r) => [r.id, r.iv]));
    if (
      curIvById.size !== items.length ||
      !items.every((it) => curIvById.get(it.id) === it.expectedIv)
    ) {
      throw new ApiError(409, "Workspace items changed concurrently");
    }

    await client.query(
      `UPDATE public.workspaces
       SET encrypted_meta = $1::jsonb, key_version = key_version + 1
       WHERE id = $2`,
      [JSON.stringify(encryptedMeta), workspaceId],
    );

    if (memberWraps.length > 0) {
      await client.query(
        `UPDATE public.workspace_members AS m
         SET wrap_mode = u.mode, wrapped_key = u.wk
         FROM unnest($1::uuid[], $2::text[], $3::jsonb[]) AS u(uid, mode, wk)
         WHERE m.workspace_id = $4 AND m.user_id = u.uid`,
        [
          memberWraps.map((w) => w.userId),
          memberWraps.map((w) => w.wrapMode),
          memberWraps.map((w) => JSON.stringify(w.wrappedKey)),
          workspaceId,
        ],
      );
    }

    if (items.length > 0) {
      await client.query(
        `UPDATE public.vault_items AS vi
         SET encrypted_data = u.ct, iv = u.iv
         FROM unnest($1::uuid[], $2::text[], $3::text[]) AS u(id, ct, iv)
         WHERE vi.id = u.id AND vi.workspace_id = $4`,
        [items.map((i) => i.id), items.map((i) => i.encrypted_data), items.map((i) => i.iv), workspaceId],
      );
    }

    return expectedKeyVersion + 1;
  });
}
