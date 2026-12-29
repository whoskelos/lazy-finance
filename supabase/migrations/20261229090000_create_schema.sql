-- Composite keys that include user_id stop a row from referencing another
-- user's data, even when the request bypasses RLS.

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (trim(name) <> ''),
  type text not null check (type in ('savings', 'investment', 'cash', 'leisure')),
  initial_balance numeric(12, 2) not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (trim(name) <> ''),
  type text not null check (type in ('expense', 'income')),
  icon text,
  color text check (color ~ '^#[0-9A-Fa-f]{6}$'),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  unique (id, user_id, type)
);

create unique index categories_active_name_key
  on public.categories (user_id, type, lower(name))
  where archived_at is null;

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  account_id uuid not null,
  unique (user_id, name),
  foreign key (account_id, user_id) references public.accounts (id, user_id) on delete cascade
);

comment on column public.cards.name is 'Exact card name sent by the iOS Shortcut';

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  status text not null default 'confirmed' check (status in ('pending', 'confirmed')),
  type text not null check (type in ('income', 'expense')),
  amount numeric(12, 2) not null check (amount >= 0),
  account_id uuid,
  category_id uuid,
  merchant text,
  merchant_key text generated always as (nullif(lower(trim(merchant)), '')) stored,
  card_name text,
  note text,
  source text not null default 'manual' check (source in ('manual', 'applepay')),
  suggested_category_id uuid,
  suggestion_source text check (suggestion_source in ('memory', 'ai')),
  suggestion_confidence numeric(3, 2) check (suggestion_confidence between 0 and 1),
  raw_payload jsonb,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.accounts (id, user_id),
  foreign key (category_id, user_id, type) references public.categories (id, user_id, type),
  foreign key (suggested_category_id, user_id, type) references public.categories (id, user_id, type),
  constraint confirmed_transactions_are_complete check (
    status = 'pending'
    or (account_id is not null and category_id is not null and amount > 0)
  )
);

comment on column public.transactions.raw_payload is 'Original Shortcut request, kept to diagnose parsing problems';

create index transactions_user_occurred_at_idx on public.transactions (user_id, occurred_at desc);
create index transactions_account_id_idx on public.transactions (account_id);
create index transactions_category_id_idx on public.transactions (category_id);

create table public.merchant_categories (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  merchant_key text not null,
  category_id uuid not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, merchant_key),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade
);

create table public.ingest_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  token_hash text not null unique,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
