// In-RAM store of decrypted workspaces, workspace keys (WK), and pending invites.
// Never persisted to disk or localStorage; cleared on vault lock.

import { create } from "zustand";
import type { WorkspaceRole } from "@/lib/types/workspace";

export type WorkspaceScope = "personal" | string;

export interface WorkspaceEntry {
  id: string;
  name: string;
  role: WorkspaceRole;
  keyVersion: number;
  key: CryptoKey;
  memberCount: number;
}

export interface PendingInvite {
  workspaceId: string;
  name: string;
  role: WorkspaceRole;
  keyVersion: number;
  invitedByEmail: string | null;
  key: CryptoKey;
  createdAt: string;
}

interface WorkspacesState {
  workspaces: WorkspaceEntry[];
  pendingInvites: PendingInvite[];
  activeScope: WorkspaceScope;
  loading: boolean;
  setWorkspaces: (workspaces: WorkspaceEntry[]) => void;
  setPendingInvites: (pendingInvites: PendingInvite[]) => void;
  setActiveScope: (scope: WorkspaceScope) => void;
  setLoading: (loading: boolean) => void;
  upsertWorkspace: (entry: WorkspaceEntry) => void;
  removeWorkspace: (id: string) => void;
  removePendingInvite: (workspaceId: string) => void;
  clear: () => void;
}

export const useWorkspaces = create<WorkspacesState>((set) => ({
  workspaces: [],
  pendingInvites: [],
  activeScope: "personal",
  loading: false,
  setWorkspaces: (workspaces) =>
    set((s) => ({
      workspaces,
      activeScope:
        s.activeScope === "personal" ||
        workspaces.some((w) => w.id === s.activeScope)
          ? s.activeScope
          : "personal",
    })),
  setPendingInvites: (pendingInvites) => set({ pendingInvites }),
  setActiveScope: (activeScope) => set({ activeScope }),
  setLoading: (loading) => set({ loading }),
  upsertWorkspace: (entry) =>
    set((s) => {
      const idx = s.workspaces.findIndex((w) => w.id === entry.id);
      if (idx === -1) return { workspaces: [...s.workspaces, entry] };
      const next = [...s.workspaces];
      next[idx] = entry;
      return { workspaces: next };
    }),
  removeWorkspace: (id) =>
    set((s) => ({
      workspaces: s.workspaces.filter((w) => w.id !== id),
      activeScope: s.activeScope === id ? "personal" : s.activeScope,
    })),
  removePendingInvite: (workspaceId) =>
    set((s) => ({
      pendingInvites: s.pendingInvites.filter(
        (inv) => inv.workspaceId !== workspaceId,
      ),
    })),
  clear: () =>
    set({
      workspaces: [],
      pendingInvites: [],
      activeScope: "personal",
      loading: false,
    }),
}));

export function clearWorkspaces(): void {
  useWorkspaces.getState().clear();
}

export function getWorkspaceKeyMap(): Map<string, CryptoKey> {
  const map = new Map<string, CryptoKey>();
  for (const ws of useWorkspaces.getState().workspaces) {
    map.set(ws.id, ws.key);
  }
  return map;
}

/** Resolve encryption key, wire workspaceId, and keyVersion for a target scope. */
export function getScopeKey(
  scope: WorkspaceScope,
  dek: CryptoKey,
): { key: CryptoKey; workspaceId: string | null; keyVersion?: number } {
  if (scope === "personal") {
    return { key: dek, workspaceId: null };
  }
  const ws = useWorkspaces.getState().workspaces.find((w) => w.id === scope);
  if (!ws) {
    throw new Error("Không tìm thấy khóa cho workspace này.");
  }
  return { key: ws.key, workspaceId: ws.id, keyVersion: ws.keyVersion };
}

export function canEditScope(scope: WorkspaceScope): boolean {
  if (scope === "personal") return true;
  const ws = useWorkspaces.getState().workspaces.find((w) => w.id === scope);
  return ws ? ws.role === "owner" || ws.role === "editor" : false;
}
