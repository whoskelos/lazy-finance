-- A refund undoes spending: it keeps the expense type, so it uses an expense
-- category, and gives its amount back instead of taking it.
alter table public.transactions
  add column is_refund boolean not null default false,
  add constraint refunds_are_expenses check (not is_refund or type = 'expense');

create or replace function public.account_balances()
returns table (account_id uuid, balance numeric)
language sql stable security invoker set search_path = '' as $$
  with movements as (
    select t.account_id,
      sum(case when t.type = 'income' or t.is_refund then t.amount else -t.amount end) as total
    from public.transactions t
    group by t.account_id
  )
  select a.id, a.initial_balance + coalesce(m.total, 0)
  from public.accounts a
  left join movements m on m.account_id = a.id
  union all
  select null, m.total from movements m where m.account_id is null;
$$;

create or replace function public.month_summary(
  p_from timestamptz, p_to timestamptz, p_account_id uuid default null
) returns table (status text, type text, category_id uuid, total numeric, movements bigint)
language sql stable security invoker set search_path = '' as $$
  select t.status, t.type, t.category_id,
    sum(case when t.is_refund then -t.amount else t.amount end), count(*)
  from public.transactions t
  where t.occurred_at >= p_from and t.occurred_at < p_to
    and (p_account_id is null or t.account_id = p_account_id)
  group by t.status, t.type, t.category_id;
$$;
