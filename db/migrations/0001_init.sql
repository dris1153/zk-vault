-- Zero-Knowledge Vault schema (vanilla PostgreSQL 13+).
-- Tables store ONLY bcrypt auth hashes, session token hashes, ciphertext,
-- and minimal non-secret metadata (type, favorite).

-- updated_at trigger ------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- vault_users: auth accounts (auth_hash is bcrypt of client-derived authSecret).
create table if not exists public.vault_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email))),
  auth_hash text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- vault_sessions: HttpOnly cookie sessions (DB stores SHA-256 hash only).
create table if not exists public.vault_sessions (
  token_hash text primary key,
  user_id uuid not null references public.vault_users (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists vault_sessions_user_id_idx
  on public.vault_sessions (user_id);

create index if not exists vault_sessions_expires_at_idx
  on public.vault_sessions (expires_at);

-- vault_config: one row per user, holds KDF params + both wrapped DEK copies.
create table if not exists public.vault_config (
  user_id uuid primary key references public.vault_users (id) on delete cascade,
  version int not null default 1,
  kdf_params jsonb not null,
  wrapped_dek_master jsonb not null,
  wrapped_dek_recovery jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- vault_items: ciphertext items. type + favorite are the ONLY plaintext fields
-- (used for category counts/filters/pinning without decrypting).
create table if not exists public.vault_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.vault_users (id) on delete cascade,
  type text not null constraint vault_items_type_check check (
    type in (
      'login',
      'authenticator',
      'wallet',
      'ssh_key',
      'secure_note',
      'api_key',
      'database'
    )
  ),
  favorite boolean not null default false,
  encrypted_data text not null,
  iv text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vault_items_user_type_idx
  on public.vault_items (user_id, type);

create index if not exists vault_items_user_updated_idx
  on public.vault_items (user_id, updated_at desc);

-- updated_at triggers
drop trigger if exists vault_users_updated_at on public.vault_users;
create trigger vault_users_updated_at
  before update on public.vault_users
  for each row execute function public.set_updated_at();

drop trigger if exists vault_config_updated_at on public.vault_config;
create trigger vault_config_updated_at
  before update on public.vault_config
  for each row execute function public.set_updated_at();

drop trigger if exists vault_items_updated_at on public.vault_items;
create trigger vault_items_updated_at
  before update on public.vault_items
  for each row execute function public.set_updated_at();
