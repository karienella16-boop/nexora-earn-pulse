ALTER TABLE public.transactions DROP CONSTRAINT IF EXISTS transactions_type_check;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_type_check CHECK (type = ANY (ARRAY['welcome_credit','welcome_bonus','promotional_reward','deposit','withdrawal','adjustment','fee','car_plan_payment']));

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_account_status_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_account_status_check CHECK (account_status = ANY (ARRAY['active','suspended','banned','verification_required']));

ALTER TABLE public.withdrawals DROP CONSTRAINT IF EXISTS withdrawals_status_check;
ALTER TABLE public.withdrawals ADD CONSTRAINT withdrawals_status_check CHECK (status = ANY (ARRAY['pending','under_review','processing','approved','completed','rejected']));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare bonus numeric := 30000;
begin
  insert into public.profiles (id, first_name, phone, country, email_verified)
  values (new.id, coalesce(new.raw_user_meta_data->>'first_name',''), new.raw_user_meta_data->>'phone', new.raw_user_meta_data->>'country', true)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict (user_id, role) do nothing;
  insert into public.wallets (user_id, available_balance, promotional_balance, withdrawable_balance)
  values (new.id, bonus, bonus, 0) on conflict (user_id) do nothing;
  insert into public.transactions (user_id, reference, type, description, amount, status, metadata)
  values (new.id, 'WELCOME-' || upper(substr(replace(new.id::text, '-', ''), 1, 10)), 'welcome_bonus', 'Promotional welcome bonus', bonus, 'completed', jsonb_build_object('promotional', true))
  on conflict (reference) do nothing;
  return new;
end;
$function$;