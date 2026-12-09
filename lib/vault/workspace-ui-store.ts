// Shared in-RAM modal state for workspace dialogs (create, invites, members, move item).

import { create } from "zustand";
import type { VaultItem } from "./items";

interface WorkspaceUiState {
  createOpen: boolean;
  invitesOpen: boolean;
  membersWorkspaceId: string | null;
  movingItem: VaultItem | null;
  openCreate: () => void;
  openInvites: () => void;
  openMembers: (workspaceId: string) => void;
  openMove: (item: VaultItem) => void;
  closeAll: () => void;
}

export const useWorkspaceUi = create<WorkspaceUiState>((set) => ({
  createOpen: false,
  invitesOpen: false,
  membersWorkspaceId: null,
  movingItem: null,
  openCreate: () =>
    set({
      createOpen: true,
      invitesOpen: false,
      membersWorkspaceId: null,
      movingItem: null,
    }),
  openInvites: () =>
    set({
      createOpen: false,
      invitesOpen: true,
      membersWorkspaceId: null,
      movingItem: null,
    }),
  openMembers: (workspaceId) =>
    set({
      createOpen: false,
      invitesOpen: false,
      membersWorkspaceId: workspaceId,
      movingItem: null,
    }),
  openMove: (item) =>
    set({
      createOpen: false,
      invitesOpen: false,
      membersWorkspaceId: null,
      movingItem: item,
    }),
  closeAll: () =>
    set({
      createOpen: false,
      invitesOpen: false,
      membersWorkspaceId: null,
      movingItem: null,
    }),
}));

export function isWorkspaceModalOpen(s: WorkspaceUiState): boolean {
  return (
    s.createOpen ||
    s.invitesOpen ||
    s.membersWorkspaceId !== null ||
    s.movingItem !== null
  );
}
