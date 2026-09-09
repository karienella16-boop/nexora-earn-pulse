create or replace function public.debit_wallet_for_withdrawal(_user_id uuid, _amount numeric)
returns numeric
language plpgsql
security definer
set search_path = public
as $$
declare
  _available numeric;
begin
  if _amount is null or _amount <= 0 then
    raise exception 'Enter a valid withdrawal amount';
  end if;

  select available_balance into _available
  from public.wallets
  where user_id = _user_id
  for update;

  if _available is null then
    raise exception 'Unable to verify your available balance. Please try again.';
  end if;

  if _amount > _available then
    raise exception 'Amount is higher than your available balance';
  end if;

  update public.wallets
     set available_balance = available_balance - _amount,
         withdrawable_balance = greatest(withdrawable_balance - _amount, 0),
         pending_balance = pending_balance + _amount
   where user_id = _user_id;

  return _available - _amount;
end;
$$;

revoke all on function public.debit_wallet_for_withdrawal(uuid, numeric) from public, anon, authenticated;
grant execute on function public.debit_wallet_for_withdrawal(uuid, numeric) to service_role;

create or replace function public.refund_wallet_withdrawal(_user_id uuid, _amount numeric)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.wallets
     set available_balance = available_balance + _amount,
         withdrawable_balance = withdrawable_balance + _amount,
         pending_balance = greatest(pending_balance - _amount, 0)
   where user_id = _user_id;
end;
$$;

revoke all on function public.refund_wallet_withdrawal(uuid, numeric) from public, anon, authenticated;
grant execute on function public.refund_wallet_withdrawal(uuid, numeric) to service_role;