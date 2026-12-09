// Browser HTTP wrappers for /api/workspaces/*, /api/vault/keypair, and /api/users/public-key.

import type { EncryptedBlobWire } from "@/lib/types/vault";
import type {
  EcdhWrappedKeyWire,
  PendingInviteWire,
  PublicKeyLookupWire,
  WorkspaceMemberWire,
  WorkspaceRole,
  WorkspaceWire,
  WrapMode,
} from "@/lib/types/workspace";
import { apiFetch } from "./http";

export async function saveKeypair(payload: {
  publicKey: string;
  encryptedPrivateKey: EncryptedBlobWire;
}): Promise<void> {
  await apiFetch<{ ok: boolean }>("/api/vault/keypair", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function lookupPublicKey(
  email: string,
): Promise<PublicKeyLookupWire> {
  return apiFetch<PublicKeyLookupWire>(
    `/api/users/public-key?email=${encodeURIComponent(email.trim().toLowerCase())}`,
  );
}

export async function listWorkspaces(): Promise<{
  workspaces: WorkspaceWire[];
  invites: PendingInviteWire[];
}> {
  return apiFetch<{
    workspaces: WorkspaceWire[];
    invites: PendingInviteWire[];
  }>("/api/workspaces");
}

export async function createWorkspaceOnServer(payload: {
  encryptedMeta: EncryptedBlobWire;
  wrappedKey: EncryptedBlobWire;
}): Promise<WorkspaceWire> {
  const res = await apiFetch<{ workspace: WorkspaceWire }>("/api/workspaces", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return res.workspace;
}

export async function renameWorkspaceOnServer(
  id: string,
  payload: { encryptedMeta: EncryptedBlobWire; expectedKeyVersion: number },
): Promise<void> {
  await apiFetch<{ ok: boolean }>(
    `/api/workspaces/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export async function deleteWorkspaceOnServer(id: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(
    `/api/workspaces/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export async function listWorkspaceMembers(id: string): Promise<{
  keyVersion: number;
  members: WorkspaceMemberWire[];
}> {
  return apiFetch<{ keyVersion: number; members: WorkspaceMemberWire[] }>(
    `/api/workspaces/${encodeURIComponent(id)}/members`,
  );
}

export async function inviteMemberOnServer(
  id: string,
  payload: {
    email: string;
    role: WorkspaceRole;
    wrappedKey: EcdhWrappedKeyWire;
    expectedKeyVersion: number;
  },
): Promise<WorkspaceMemberWire> {
  const res = await apiFetch<{ member: WorkspaceMemberWire }>(
    `/api/workspaces/${encodeURIComponent(id)}/members`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return res.member;
}

export async function acceptInviteOnServer(
  id: string,
  payload: { wrappedKey: EncryptedBlobWire; expectedKeyVersion: number },
): Promise<void> {
  await apiFetch<{ ok: boolean }>(
    `/api/workspaces/${encodeURIComponent(id)}/accept`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export async function declineOrLeaveOnServer(id: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(
    `/api/workspaces/${encodeURIComponent(id)}/decline`,
    { method: "POST" },
  );
}

export async function upgradeMyWrapOnServer(
  id: string,
  payload: { wrappedKey: EncryptedBlobWire; expectedKeyVersion: number },
): Promise<void> {
  await apiFetch<{ ok: boolean }>(
    `/api/workspaces/${encodeURIComponent(id)}/my-wrap`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

export async function changeMemberRoleOnServer(
  id: string,
  userId: string,
  role: WorkspaceRole,
): Promise<void> {
  await apiFetch<{ ok: boolean }>(
    `/api/workspaces/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ role }),
    },
  );
}

export interface RotationMemberWrap {
  userId: string;
  wrapMode: WrapMode;
  wrappedKey: EncryptedBlobWire | EcdhWrappedKeyWire;
}

export interface RotationReencryptedItem {
  id: string;
  encrypted_data: string;
  iv: string;
  expectedIv: string;
}

export interface RotationPayload {
  expectedKeyVersion: number;
  encryptedMeta: EncryptedBlobWire;
  memberWraps: RotationMemberWrap[];
  items: RotationReencryptedItem[];
}

export async function removeMemberAndRotateOnServer(
  id: string,
  userId: string,
  payload: RotationPayload,
): Promise<{ keyVersion: number }> {
  return apiFetch<{ ok: boolean; keyVersion: number }>(
    `/api/workspaces/${encodeURIComponent(id)}/members/${encodeURIComponent(userId)}`,
    {
      method: "DELETE",
      body: JSON.stringify(payload),
    },
  );
}

export async function rotateWorkspaceKeyOnServer(
  id: string,
  payload: RotationPayload,
): Promise<{ keyVersion: number }> {
  return apiFetch<{ ok: boolean; keyVersion: number }>(
    `/api/workspaces/${encodeURIComponent(id)}/rotate-key`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}
