-- Returns the token once; only its hash is stored. Replaces any active token.
create function public.create_ingest_token() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid := auth.uid();
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  update public.ingest_tokens set revoked_at = now()
  where user_id = v_user_id and revoked_at is null;

  insert into public.ingest_tokens (user_id, token_hash)
  values (v_user_id, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'));

  return v_token;
end $$;

-- Called only by the ingest-payment Edge Function. Returns null for an invalid token.
create function public.ingest_payment(
  p_token_hash text,
  p_amount numeric,
  p_merchant text,
  p_card_name text,
  p_raw_payload jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user_id uuid;
  v_account_id uuid;
  v_category_id uuid;
  v_transaction_id uuid;
begin
  update public.ingest_tokens set last_used_at = now()
  where token_hash = p_token_hash and revoked_at is null
  returning user_id into v_user_id;

  if v_user_id is null then
    return null;
  end if;

  select a.id into v_account_id
  from public.cards c
  join public.accounts a on a.id = c.account_id
  where c.user_id = v_user_id and c.name = p_card_name and a.archived_at is null;

  select c.id into v_category_id
  from public.merchant_categories m
  join public.categories c on c.id = m.category_id
  where m.user_id = v_user_id
    and m.merchant_key = lower(trim(p_merchant))
    and c.type = 'expense'
    and c.archived_at is null;

  insert into public.transactions (
    user_id, status, type, source, amount, merchant, card_name, account_id,
    suggested_category_id, suggestion_source, raw_payload
  ) values (
    v_user_id, 'pending', 'expense', 'applepay', p_amount, p_merchant, p_card_name, v_account_id,
    v_category_id, case when v_category_id is not null then 'memory' end, p_raw_payload
  )
  returning id into v_transaction_id;

  return v_transaction_id;
end $$;

-- Confirms a payment and remembers its merchant's category.
create function public.confirm_transaction(
  p_id uuid, p_amount numeric, p_account_id uuid, p_category_id uuid
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_merchant_key text;
begin
  update public.transactions
  set status = 'confirmed', amount = p_amount,
      account_id = p_account_id, category_id = p_category_id
  where id = p_id and status = 'pending'
  returning merchant_key into v_merchant_key;

  if not found then
    raise exception 'Transaction not found or already confirmed';
  end if;

  if v_merchant_key is not null then
    insert into public.merchant_categories (merchant_key, category_id)
    values (v_merchant_key, p_category_id)
    on conflict (user_id, merchant_key)
    do update set category_id = excluded.category_id, updated_at = now();
  end if;
end $$;

create function public.month_summary(
  p_from timestamptz, p_to timestamptz, p_account_id uuid default null
) returns table (status text, type text, category_id uuid, total numeric, movements bigint)
language sql stable security invoker set search_path = '' as $$
  select t.status, t.type, t.category_id, sum(t.amount), count(*)
  from public.transactions t
  where t.occurred_at >= p_from and t.occurred_at < p_to
    and (p_account_id is null or t.account_id = p_account_id)
  group by t.status, t.type, t.category_id;
$$;

-- The row with a null account_id holds pending payments without an account.
create function public.account_balances()
returns table (account_id uuid, balance numeric)
language sql stable security invoker set search_path = '' as $$
  with movements as (
    select t.account_id,
      sum(case when t.type = 'income' then t.amount else -t.amount end) as total
    from public.transactions t
    group by t.account_id
  )
  select a.id, a.initial_balance + coalesce(m.total, 0)
  from public.accounts a
  left join movements m on m.account_id = a.id
  union all
  select null, m.total from movements m where m.account_id is null;
$$;

create function public.create_default_categories() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.categories (user_id, name, type, icon, color) values
    (new.id, 'Comer fuera', 'expense', 'utensils', '#E27D72'),
    (new.id, 'Regalos', 'expense', 'gift', '#D98CB3'),
    (new.id, 'Comida', 'expense', 'shopping-basket', '#78BA78'),
    (new.id, 'Casa', 'expense', 'house', '#6FA8DC'),
    (new.id, 'Higiene/Cuidados', 'expense', 'heart-pulse', '#68B8B2'),
    (new.id, 'Transporte', 'expense', 'bus', '#E9965A'),
    (new.id, 'Ocio', 'expense', 'ticket', '#A98BC9'),
    (new.id, 'Suscripciones', 'expense', 'repeat', '#D9C45F'),
    (new.id, 'Otros', 'expense', 'ellipsis', '#A9B4B0'),
    (new.id, 'Nómina', 'income', 'wallet', '#83D6B2'),
    (new.id, 'Otros ingresos', 'income', 'plus', '#B5D99C');
  return new;
end $$;

create trigger create_default_categories_on_signup
  after insert on auth.users
  for each row execute function public.create_default_categories();

revoke all on all functions in schema public from public, anon, authenticated, service_role;

grant execute on function
  public.create_ingest_token(),
  public.confirm_transaction(uuid, numeric, uuid, uuid),
  public.month_summary(timestamptz, timestamptz, uuid),
  public.account_balances()
to authenticated;

grant execute on function public.ingest_payment(text, numeric, text, text, jsonb) to service_role;
