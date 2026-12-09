-- Multi-workspace & zero-knowledge member sharing schema (additive).
-- Existing vault_items keep workspace_id = NULL (private Personal vault).

-- Per-user ECDH P-256 sharing identity.
alter table public.vault_users
  add column if not exists public_key text;

alter table public.vault_config
  add column if not exists encrypted_private_key jsonb;

-- Shared workspaces: metadata (e.g. { name }) is encrypted with the workspace key (WK).
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references public.vault_users (id) on delete set null,
  encrypted_meta jsonb not null,
  key_version int not null default 1 check (key_version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Workspace memberships & pending invites (unified table).
create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.vault_users (id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  status text not null check (status in ('pending', 'active')),
  wrap_mode text not null check (wrap_mode in ('dek', 'ecdh')),
  wrapped_key jsonb not null,
  invited_by uuid references public.vault_users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index if not exists workspace_members_user_status_idx
  on public.workspace_members (user_id, status);

create index if not exists workspace_members_ws_status_idx
  on public.workspace_members (workspace_id, status);

-- Scope vault items to NULL (private Personal vault) or a workspace.
alter table public.vault_items
  add column if not exists workspace_id uuid references public.workspaces (id) on delete cascade;

create index if not exists vault_items_workspace_updated_idx
  on public.vault_items (workspace_id, updated_at desc)
  where workspace_id is not null;

-- updated_at triggers
drop trigger if exists workspaces_updated_at on public.workspaces;
create trigger workspaces_updated_at
  before update on public.workspaces
  for each row execute function public.set_updated_at();

drop trigger if exists workspace_members_updated_at on public.workspace_members;
create trigger workspace_members_updated_at
  before update on public.workspace_members
  for each row execute function public.set_updated_at();
