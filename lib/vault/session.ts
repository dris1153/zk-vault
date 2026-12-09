// In-RAM vault session. The DEK and sharing privateKey live ONLY here and are
// never persisted (no Zustand persist middleware, no localStorage). Cleared on lock.
// `epoch` increments on every unlock attempt and lock so stale async loads can
// never repopulate RAM after the user locks the vault.

import { create } from "zustand";

export type VaultStatus = "locked" | "unlocking" | "unlocked";

export interface SessionMeta {
  privateKey?: CryptoKey | null;
  publicKey?: string | null;
  userId?: string | null;
  email?: string | null;
}

interface SessionState {
  dek: CryptoKey | null;
  privateKey: CryptoKey | null;
  publicKey: string | null;
  userId: string | null;
  email: string | null;
  status: VaultStatus;
  epoch: number;
  beginUnlock: () => number;
  setUnlocked: (
    dek: CryptoKey,
    meta?: SessionMeta,
    expectedEpoch?: number,
  ) => boolean;
  reset: () => void;
}

export const useSession = create<SessionState>((set, get) => ({
  dek: null,
  privateKey: null,
  publicKey: null,
  userId: null,
  email: null,
  status: "locked",
  epoch: 0,
  beginUnlock: () => {
    const next = get().epoch + 1;
    set({ status: "unlocking", epoch: next });
    return next;
  },
  setUnlocked: (dek, meta = {}, expectedEpoch) => {
    if (expectedEpoch !== undefined && get().epoch !== expectedEpoch) {
      return false;
    }
    set({
      dek,
      privateKey: meta.privateKey ?? null,
      publicKey: meta.publicKey ?? null,
      userId: meta.userId ?? null,
      email: meta.email ?? null,
      status: "unlocked",
    });
    return true;
  },
  reset: () =>
    set((s) => ({
      dek: null,
      privateKey: null,
      publicKey: null,
      userId: null,
      email: null,
      status: "locked",
      epoch: s.epoch + 1,
    })),
}));
