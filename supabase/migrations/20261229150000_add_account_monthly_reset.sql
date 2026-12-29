-- The account starts every month from zero instead of carrying its balance over.
alter table public.accounts
  add column resets_monthly boolean not null default false;
