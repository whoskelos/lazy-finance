-- The Edge Function has no access to the tables: these two functions are all it gets.

-- What the AI needs to suggest a category, or null when the payment needs no suggestion.
-- Amounts, accounts and cards are left out on purpose.
create function public.suggestion_context(p_transaction_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'merchant', t.merchant,
    'categories', (
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name)
      from public.categories c
      where c.user_id = t.user_id and c.type = 'expense' and c.archived_at is null
    ),
    'examples', coalesce((
      select jsonb_agg(jsonb_build_object('merchant', e.merchant_key, 'category', e.name))
      from (
        select m.merchant_key, c.name
        from public.merchant_categories m
        join public.categories c on c.id = m.category_id
        where m.user_id = t.user_id and c.type = 'expense' and c.archived_at is null
        order by m.updated_at desc
        limit 20
      ) e
    ), '[]'::jsonb)
  )
  from public.transactions t
  where t.id = p_transaction_id and t.status = 'pending'
    and t.suggested_category_id is null and t.merchant_key is not null;
$$;

create function public.save_ai_suggestion(
  p_transaction_id uuid, p_category_id uuid, p_confidence numeric
) returns void
language sql security definer set search_path = '' as $$
  update public.transactions t
  set suggested_category_id = c.id, suggestion_source = 'ai', suggestion_confidence = p_confidence
  from public.categories c
  where t.id = p_transaction_id and t.status = 'pending' and t.suggested_category_id is null
    and c.id = p_category_id and c.user_id = t.user_id and c.type = t.type and c.archived_at is null;
$$;

revoke all on function
  public.suggestion_context(uuid), public.save_ai_suggestion(uuid, uuid, numeric)
from public, anon, authenticated, service_role;

grant execute on function
  public.suggestion_context(uuid), public.save_ai_suggestion(uuid, uuid, numeric)
to service_role;
