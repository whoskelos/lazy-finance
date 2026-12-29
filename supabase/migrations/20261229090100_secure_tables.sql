-- Access is granted explicitly instead of relying on platform defaults.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated, service_role;
alter default privileges for role postgres
  revoke execute on functions from public;

revoke all on
  public.accounts, public.categories, public.cards, public.transactions,
  public.merchant_categories, public.ingest_tokens
from anon, authenticated, service_role;

grant select, insert, update, delete on
  public.accounts, public.categories, public.cards, public.transactions,
  public.merchant_categories
to authenticated;

-- Clients can list and revoke tokens, but never read or write a hash.
grant select (id, user_id, last_used_at, revoked_at, created_at), update (revoked_at)
  on public.ingest_tokens to authenticated;

alter table public.accounts enable row level security;
alter table public.categories enable row level security;
alter table public.cards enable row level security;
alter table public.transactions enable row level security;
alter table public.merchant_categories enable row level security;
alter table public.ingest_tokens enable row level security;

create policy "Users manage their accounts" on public.accounts
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users manage their categories" on public.categories
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users manage their cards" on public.cards
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users manage their transactions" on public.transactions
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users manage their merchant categories" on public.merchant_categories
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users view their ingest tokens" on public.ingest_tokens
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "Users revoke their ingest tokens" on public.ingest_tokens
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
