-- Keep only the newest active token of each user before enforcing that there is one.
update public.ingest_tokens as token set revoked_at = now()
where token.revoked_at is null and exists (
  select 1 from public.ingest_tokens as newer
  where newer.user_id = token.user_id and newer.revoked_at is null
    and (newer.created_at, newer.id) > (token.created_at, token.id)
);

create unique index ingest_tokens_one_active_per_user
  on public.ingest_tokens (user_id) where revoked_at is null;

-- Clients may revoke a token, never bring one back.
alter policy "Users revoke their ingest tokens" on public.ingest_tokens
  with check ((select auth.uid()) = user_id and revoked_at is not null);
