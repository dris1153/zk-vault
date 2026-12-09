"use client";

import { useWorkspaceUi } from "@/lib/vault/workspace-ui-store";
import { WorkspaceCreateModal } from "./workspace-create-modal";
import { WorkspaceInvitesModal } from "./workspace-invites-modal";
import { WorkspaceMembersModal } from "./workspace-members-modal";
import { MoveItemModal } from "./move-item-modal";

export function WorkspaceModals() {
  const createOpen = useWorkspaceUi((s) => s.createOpen);
  const invitesOpen = useWorkspaceUi((s) => s.invitesOpen);
  const membersWorkspaceId = useWorkspaceUi((s) => s.membersWorkspaceId);
  const movingItem = useWorkspaceUi((s) => s.movingItem);
  const closeAll = useWorkspaceUi((s) => s.closeAll);

  return (
    <>
      <WorkspaceCreateModal open={createOpen} onClose={closeAll} />
      <WorkspaceInvitesModal open={invitesOpen} onClose={closeAll} />
      <WorkspaceMembersModal
        workspaceId={membersWorkspaceId}
        onClose={closeAll}
      />
      <MoveItemModal item={movingItem} onClose={closeAll} />
    </>
  );
}
