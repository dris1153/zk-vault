"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useVault } from "@/lib/vault/use-vault";
import { useItems } from "@/lib/vault/items-store";
import { removeItem } from "@/lib/vault/item-actions";
import { refreshWorkspacesAndItems } from "@/lib/vault/workspace-loader";
import type { VaultItem } from "@/lib/vault/items";
import type { VaultItemType } from "@/lib/types/vault";
import type { Category } from "@/lib/ui/item-filters";
import { useSettings } from "@/lib/vault/settings-store";
import { usePasswordHealth } from "@/lib/vault/use-password-health";
import { canEditScope, useWorkspaces } from "@/lib/vault/workspaces-store";
import {
  isWorkspaceModalOpen,
  useWorkspaceUi,
} from "@/lib/vault/workspace-ui-store";
import { useTab } from "@/lib/ui/use-tab";
import { useMediaQuery } from "@/lib/ui/use-media-query";
import { Sidebar } from "./sidebar";
import { BottomNav } from "./bottom-nav";
import { CodesScreen } from "./codes-screen";
import { VaultScreen } from "./vault-screen";
import { AddEditModal } from "./add-edit-modal";
import { SettingsDialog } from "./settings-dialog";
import { SecurityCheckModal } from "./security-check-modal";
import { WorkspaceModals } from "./workspace-modals";
import type { FormData } from "./item-form";

export function AppShell() {
  const { dek, lock } = useVault();
  const items = useItems((s) => s.items);
  const itemsLoading = useItems((s) => s.loading);
  const activeScope = useWorkspaces((s) => s.activeScope);
  const workspaces = useWorkspaces((s) => s.workspaces);
  const setActiveScope = useWorkspaces((s) => s.setActiveScope);
  const wsModalOpen = useWorkspaceUi(isWorkspaceModalOpen);
  const breachEnabled = useSettings((s) => s.settings.breachCheckEnabled);
  const isDesktop = useMediaQuery("(min-width: 1024px)");

  const { tab, setTab, detailId, openDetail, closeDetail } = useTab();

  const [editing, setEditing] = useState<VaultItem | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [presetType, setPresetType] = useState<VaultItemType>("login");
  const [presetData, setPresetData] = useState<FormData | undefined>(undefined);
  const [presetFavorite, setPresetFavorite] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [healthDeep, setHealthDeep] = useState(false); // latches once the panel is opened
  const prevScopeRef = useRef(activeScope);

  const scopedItems = useMemo(
    () =>
      items.filter((i) =>
        activeScope === "personal"
          ? i.workspaceId === null
          : i.workspaceId === activeScope,
      ),
    [items, activeScope],
  );

  // Compute role capability reactively when activeScope or workspaces change.
  const canEditActive = useMemo(() => {
    void workspaces;
    return canEditScope(activeScope);
  }, [activeScope, workspaces]);

  useEffect(() => {
    if (prevScopeRef.current !== activeScope) {
      prevScopeRef.current = activeScope;
      closeDetail();
    }
  }, [activeScope, closeDetail]);

  const { report, loading: healthLoading } = usePasswordHealth(
    {
      breach: breachEnabled && securityOpen,
      weak: healthDeep,
    },
    scopedItems,
  );

  if (!dek) return null;

  const openAdd = (type: VaultItemType, data?: FormData, favorite = false) => {
    if (!canEditActive) return;
    setEditing(null);
    setPresetType(type);
    setPresetData(data);
    setPresetFavorite(favorite);
    setAddOpen(true);
  };

  const openAddForCategory = (cat: Category) => {
    if (cat === "favorites") openAdd("login", undefined, true);
    else if (cat === "all") openAdd("login");
    else openAdd(cat);
  };

  const openEdit = (item: VaultItem) => {
    if (!canEditScope(item.workspaceId ?? "personal")) return;
    setAddOpen(false);
    setEditing(item);
  };

  const handleDelete = async (item: VaultItem) => {
    try {
      await removeItem(item.id);
      if (detailId === item.id) closeDetail();
    } catch {
      void refreshWorkspacesAndItems().catch(() => {});
    }
  };

  const handleOpenLoginDetail = (item: VaultItem) => {
    const targetScope = item.workspaceId ?? "personal";
    if (targetScope !== activeScope) {
      prevScopeRef.current = targetScope;
      setActiveScope(targetScope);
    }
    openDetail(item.id, !isDesktop);
  };

  const openSecurity = () => {
    setHealthDeep(true);
    setSecurityOpen(true);
  };

  const modalOpen =
    addOpen || editing !== null || settingsOpen || securityOpen || wsModalOpen;

  return (
    <div className="grid h-dvh grid-cols-1 bg-canvas md:grid-cols-[240px_1fr]">
      <Sidebar
        className="hidden md:flex"
        items={scopedItems}
        tab={tab}
        onTab={setTab}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenSecurity={openSecurity}
        onLock={lock}
        issueCount={report?.totalIssues ?? 0}
      />

      <main className="flex min-h-0 min-w-0 flex-col">
        {tab === "codes" ? (
          <CodesScreen
            items={scopedItems}
            allItems={items}
            canEdit={canEditActive}
            loading={itemsLoading}
            dek={dek}
            modalOpen={modalOpen}
            onLock={lock}
            onAddManual={(data) => openAdd("authenticator", data)}
            onEdit={openEdit}
            onOpenLoginDetail={handleOpenLoginDetail}
          />
        ) : (
          <VaultScreen
            items={scopedItems}
            canEdit={canEditActive}
            loading={itemsLoading}
            selectedId={detailId}
            modalOpen={modalOpen}
            onSelect={openDetail}
            onCloseDetail={closeDetail}
            onAdd={openAddForCategory}
            onEdit={openEdit}
            onDelete={handleDelete}
            onLock={lock}
          />
        )}
      </main>

      <BottomNav
        tab={tab}
        onTab={setTab}
        onOpenSecurity={openSecurity}
        onOpenSettings={() => setSettingsOpen(true)}
        issueCount={report?.totalIssues ?? 0}
      />

      <AddEditModal
        open={addOpen || editing !== null}
        editing={editing}
        presetType={presetType}
        presetData={presetData}
        presetFavorite={presetFavorite}
        dek={dek}
        onClose={() => {
          setAddOpen(false);
          setEditing(null);
          setPresetData(undefined);
          setPresetFavorite(false);
        }}
      />

      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />

      <SecurityCheckModal
        open={securityOpen}
        onClose={() => setSecurityOpen(false)}
        report={report}
        loading={healthLoading}
        onOpenItem={(id) => {
          setSecurityOpen(false);
          openDetail(id, !isDesktop);
        }}
      />

      <WorkspaceModals />
    </div>
  );
}
