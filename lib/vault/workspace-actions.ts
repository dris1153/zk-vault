// Workspace CRUD, ECDH member invites, invite acceptance, leave/decline, and role updates.

import {
  encryptJSON,
  generateWorkspaceKey,
  wrapKeyForRecipient,
  wrapWorkspaceKeyWithDek,
} from "@/lib/crypto";
import type { WorkspaceMemberWire, WorkspaceRole } from "@/lib/types/workspace";
import {
  acceptInviteOnServer,
  changeMemberRoleOnServer,
  createWorkspaceOnServer,
  declineOrLeaveOnServer,
  deleteWorkspaceOnServer,
  inviteMemberOnServer,
  renameWorkspaceOnServer,
} from "@/lib/api/workspaces";
import { useItems } from "./items-store";
import { useSession } from "./session";
import { refreshWorkspacesAndItems } from "./workspace-loader";
import {
  useWorkspaces,
  type PendingInvite,
  type WorkspaceEntry,
} from "./workspaces-store";

function requireDek(): CryptoKey {
  const dek = useSession.getState().dek;
  if (!dek) throw new Error("Vault đang khóa.");
  return dek;
}

export async function createWorkspace(name: string): Promise<WorkspaceEntry> {
  const dek = requireDek();
  const cleanName = name.trim();
  if (!cleanName) throw new Error("Tên workspace không được để trống.");

  const key = await generateWorkspaceKey();
  const encryptedMeta = await encryptJSON({ name: cleanName }, key);
  const wrappedKey = await wrapWorkspaceKeyWithDek(key, dek);
  const wire = await createWorkspaceOnServer({ encryptedMeta, wrappedKey });

  const entry: WorkspaceEntry = {
    id: wire.id,
    name: cleanName,
    role: wire.role,
    keyVersion: wire.keyVersion,
    key,
    memberCount: wire.memberCount,
  };
  useWorkspaces.getState().upsertWorkspace(entry);
  useWorkspaces.getState().setActiveScope(entry.id);
  return entry;
}

export async function renameWorkspace(
  workspaceId: string,
  name: string,
): Promise<void> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error("Tên workspace không được để trống.");
  const ws = useWorkspaces.getState().workspaces.find((w) => w.id === workspaceId);
  if (!ws) throw new Error("Không tìm thấy workspace.");

  const encryptedMeta = await encryptJSON({ name: cleanName }, ws.key);
  await renameWorkspaceOnServer(workspaceId, {
    encryptedMeta,
    expectedKeyVersion: ws.keyVersion,
  });
  useWorkspaces.getState().upsertWorkspace({ ...ws, name: cleanName });
}

export async function deleteWorkspace(workspaceId: string): Promise<void> {
  await deleteWorkspaceOnServer(workspaceId);
  useWorkspaces.getState().removeWorkspace(workspaceId);
  useItems.getState().removeByWorkspace(workspaceId);
}

export async function inviteMember(
  workspaceId: string,
  email: string,
  role: WorkspaceRole,
  recipientPublicKey: string,
): Promise<WorkspaceMemberWire> {
  const ws = useWorkspaces.getState().workspaces.find((w) => w.id === workspaceId);
  if (!ws) throw new Error("Không tìm thấy workspace.");

  const wrappedKey = await wrapKeyForRecipient(
    ws.key,
    recipientPublicKey,
    workspaceId,
  );
  return inviteMemberOnServer(workspaceId, {
    email: email.trim().toLowerCase(),
    role,
    wrappedKey,
    expectedKeyVersion: ws.keyVersion,
  });
}

export async function acceptInvite(invite: PendingInvite): Promise<void> {
  const dek = requireDek();
  const wrappedKey = await wrapWorkspaceKeyWithDek(invite.key, dek);
  await acceptInviteOnServer(invite.workspaceId, {
    wrappedKey,
    expectedKeyVersion: invite.keyVersion,
  });
  await refreshWorkspacesAndItems();
  useWorkspaces.getState().setActiveScope(invite.workspaceId);
}

export async function declineOrLeaveWorkspace(workspaceId: string): Promise<void> {
  await declineOrLeaveOnServer(workspaceId);
  useWorkspaces.getState().removePendingInvite(workspaceId);
  useWorkspaces.getState().removeWorkspace(workspaceId);
  useItems.getState().removeByWorkspace(workspaceId);
}

export async function changeMemberRole(
  workspaceId: string,
  targetUserId: string,
  role: WorkspaceRole,
): Promise<void> {
  await changeMemberRoleOnServer(workspaceId, targetUserId, role);
}
