// Atomic client-side Workspace Key (WK) rotation used for both member revocation
// (removeMemberWithRotation) and manual post-leave rotation (rotateWorkspaceKey).
// Sends expectedIv per item for CAS protection and auto-syncs on 409 / stale key.

import {
  decryptJSON,
  encryptJSON,
  generateWorkspaceKey,
  wrapKeyForRecipient,
  wrapWorkspaceKeyWithDek,
} from "@/lib/crypto";
import { ApiHttpError } from "@/lib/api/http";
import { fetchItemRows } from "@/lib/api/items";
import {
  listWorkspaceMembers,
  removeMemberAndRotateOnServer,
  rotateWorkspaceKeyOnServer,
  type RotationMemberWrap,
  type RotationReencryptedItem,
} from "@/lib/api/workspaces";
import { getVaultEmail } from "./identity";
import { useSession } from "./session";
import { refreshWorkspacesAndItems } from "./workspace-loader";
import { useWorkspaces } from "./workspaces-store";

const STALE_MSG =
  "Dữ liệu workspace vừa thay đổi, đã tự động đồng bộ lại. Vui lòng thử lại.";

async function runClientKeyRotation(
  workspaceId: string,
  targetUserId: string | null,
): Promise<void> {
  const { dek, userId: myUserId, email: sessionEmail } = useSession.getState();
  if (!dek) throw new Error("Vault đang khóa.");

  const ws = useWorkspaces.getState().workspaces.find((w) => w.id === workspaceId);
  if (!ws) throw new Error("Không tìm thấy workspace.");

  const callerEmail = (sessionEmail ?? getVaultEmail() ?? "").trim().toLowerCase();
  const [{ keyVersion, members }, itemRows] = await Promise.all([
    listWorkspaceMembers(workspaceId),
    fetchItemRows(undefined, workspaceId),
  ]);

  if (keyVersion !== ws.keyVersion) {
    await refreshWorkspacesAndItems();
    throw new Error(STALE_MSG);
  }

  const remaining =
    targetUserId === null
      ? members
      : members.filter((m) => m.userId !== targetUserId);
  if (targetUserId !== null && remaining.length === members.length) {
    throw new Error("Không tìm thấy thành viên cần xóa.");
  }

  const nextKey = await generateWorkspaceKey();
  const encryptedMeta = await encryptJSON({ name: ws.name }, nextKey);

  const reencryptedItems: RotationReencryptedItem[] = [];
  for (const row of itemRows) {
    let plain: Record<string, unknown>;
    try {
      plain = await decryptJSON<Record<string, unknown>>(
        { iv: row.iv, ct: row.encrypted_data },
        ws.key,
      );
    } catch {
      await refreshWorkspacesAndItems();
      throw new Error(STALE_MSG);
    }
    const nextBlob = await encryptJSON(plain, nextKey);
    reencryptedItems.push({
      id: row.id,
      encrypted_data: nextBlob.ct,
      iv: nextBlob.iv,
      expectedIv: row.iv,
    });
  }

  const memberWraps: RotationMemberWrap[] = [];
  for (const m of remaining) {
    const isSelf = myUserId
      ? m.userId === myUserId
      : m.email.trim().toLowerCase() === callerEmail;
    if (isSelf) {
      const wrappedKey = await wrapWorkspaceKeyWithDek(nextKey, dek);
      memberWraps.push({ userId: m.userId, wrapMode: "dek", wrappedKey });
    } else {
      if (!m.publicKey) {
        throw new Error(
          `Thành viên ${m.email} chưa có khóa chia sẻ, không thể xoay vòng khóa.`,
        );
      }
      const wrappedKey = await wrapKeyForRecipient(
        nextKey,
        m.publicKey,
        workspaceId,
      );
      memberWraps.push({ userId: m.userId, wrapMode: "ecdh", wrappedKey });
    }
  }

  const payload = {
    expectedKeyVersion: keyVersion,
    encryptedMeta,
    memberWraps,
    items: reencryptedItems,
  };

  try {
    if (targetUserId === null) {
      await rotateWorkspaceKeyOnServer(workspaceId, payload);
    } else {
      await removeMemberAndRotateOnServer(workspaceId, targetUserId, payload);
    }
  } catch (err) {
    if (err instanceof ApiHttpError && err.status === 409) {
      await refreshWorkspacesAndItems();
      throw new Error(STALE_MSG);
    }
    throw err;
  }

  await refreshWorkspacesAndItems();
}

export function removeMemberWithRotation(
  workspaceId: string,
  targetUserId: string,
): Promise<void> {
  return runClientKeyRotation(workspaceId, targetUserId);
}

export function rotateWorkspaceKey(workspaceId: string): Promise<void> {
  return runClientKeyRotation(workspaceId, null);
}
