-- Linking or relinking a card moves its unconfirmed payments in the same operation.
create function public.move_pending_card_payments() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  update public.transactions
  set account_id = new.account_id
  where user_id = new.user_id and status = 'pending' and card_name = new.name;
  return null;
end $$;

revoke execute on function public.move_pending_card_payments() from public, anon;

create trigger move_pending_payments
  after insert or update of account_id on public.cards
  for each row execute function public.move_pending_card_payments();
