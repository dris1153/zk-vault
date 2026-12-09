"use client";

import { useRef, useState } from "react";
import {
  MagnifyingGlass,
  PaperPlaneTilt,
  ShieldCheck,
} from "@phosphor-icons/react/dist/ssr";
import { publicKeyFingerprint } from "@/lib/crypto";
import type {
  WorkspaceMemberWire,
  WorkspaceRole,
} from "@/lib/types/workspace";
import { lookupPublicKey } from "@/lib/api/workspaces";
import { inviteMember } from "@/lib/vault/workspace-actions";
import { PillButton, TextInput } from "./ui-kit";

interface VerifiedRecipient {
  email: string;
  publicKey: string;
  fingerprint: string;
}

export function WorkspaceInviteForm({
  workspaceId,
  disabled,
  onInvited,
}: {
  workspaceId: string;
  disabled?: boolean;
  onInvited: (member: WorkspaceMemberWire) => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<WorkspaceRole>("editor");
  const [recipient, setRecipient] = useState<VerifiedRecipient | null>(null);
  const [lookingUp, setLookingUp] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lookupSeqRef = useRef(0);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    const seq = ++lookupSeqRef.current;
    setLookingUp(true);
    setError(null);
    setRecipient(null);
    try {
      const res = await lookupPublicKey(clean);
      const fingerprint = await publicKeyFingerprint(res.publicKey);
      if (seq !== lookupSeqRef.current) return;
      setRecipient({
        email: res.email,
        publicKey: res.publicKey,
        fingerprint,
      });
    } catch (err) {
      if (seq !== lookupSeqRef.current) return;
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (seq === lookupSeqRef.current) setLookingUp(false);
    }
  }

  async function handleSend() {
    if (!recipient) return;
    setSending(true);
    setError(null);
    try {
      const member = await inviteMember(
        workspaceId,
        recipient.email,
        role,
        recipient.publicKey,
      );
      setEmail("");
      setRecipient(null);
      onInvited(member);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-line bg-canvas p-3.5">
      <div className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted">
        Mời thành viên mới
      </div>

      <form onSubmit={handleLookup} className="flex flex-col gap-2 sm:flex-row">
        <TextInput
          type="email"
          value={email}
          onChange={(e) => {
            lookupSeqRef.current += 1;
            setEmail(e.target.value);
            if (recipient) setRecipient(null);
          }}
          placeholder="email@congty.com"
          disabled={disabled || lookingUp || sending}
          className="flex-1 bg-surface"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as WorkspaceRole)}
          disabled={disabled || sending}
          aria-label="Vai trò thành viên"
          className="rounded-lg border border-line bg-surface px-2.5 py-2 text-sm text-ink"
        >
          <option value="editor">Editor</option>
          <option value="viewer">Chỉ xem</option>
          <option value="owner">Owner</option>
        </select>
        <PillButton
          type="submit"
          variant="ghost"
          disabled={disabled || lookingUp || sending || !email.trim()}
        >
          <MagnifyingGlass size={15} />
          {lookingUp ? "Đang tìm..." : "Tìm"}
        </PillButton>
      </form>

      {recipient && (
        <div className="flex flex-col gap-2.5 rounded-lg border border-line bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-medium text-ink">
              <ShieldCheck size={16} className="shrink-0 text-accent-ink" />
              <span className="truncate">{recipient.email}</span>
            </div>
            <div className="mt-0.5 text-xs text-muted">
              Mã vân tay khóa:{" "}
              <span className="font-mono font-medium text-ink">
                {recipient.fingerprint}
              </span>
            </div>
          </div>
          <PillButton
            type="button"
            disabled={disabled || sending}
            onClick={() => void handleSend()}
          >
            <PaperPlaneTilt size={15} />
            {sending ? "Đang gửi..." : "Gửi lời mời"}
          </PillButton>
        </div>
      )}

      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
