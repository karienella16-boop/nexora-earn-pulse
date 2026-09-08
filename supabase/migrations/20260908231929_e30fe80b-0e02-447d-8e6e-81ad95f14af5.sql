ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'NGN',
  ADD COLUMN IF NOT EXISTS dial_code text;

-- Backfill dial_code / currency from existing stored phone numbers
UPDATE public.profiles p SET dial_code = m.dial
FROM (SELECT id, substring(regexp_replace(coalesce(phone,''), '[^0-9+]', '', 'g') from '^\+[0-9]{1,4}') AS dial FROM public.profiles) m
WHERE p.id = m.id AND p.dial_code IS NULL AND m.dial IS NOT NULL;

CREATE OR REPLACE FUNCTION public.currency_for_dial_code(_dial text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN _dial IS NULL THEN 'NGN'
    WHEN _dial LIKE '+234%' THEN 'NGN'
    WHEN _dial LIKE '+233%' THEN 'GHS'
    WHEN _dial LIKE '+254%' THEN 'KES'
    WHEN _dial LIKE '+27%'  THEN 'ZAR'
    WHEN _dial LIKE '+237%' THEN 'XAF'
    WHEN _dial LIKE '+225%' THEN 'XOF'
    WHEN _dial LIKE '+221%' THEN 'XOF'
    WHEN _dial LIKE '+255%' THEN 'TZS'
    WHEN _dial LIKE '+256%' THEN 'UGX'
    WHEN _dial LIKE '+260%' THEN 'ZMW'
    WHEN _dial LIKE '+250%' THEN 'RWF'
    WHEN _dial LIKE '+91%'  THEN 'INR'
    WHEN _dial LIKE '+44%'  THEN 'GBP'
    WHEN _dial LIKE '+1%'   THEN 'USD'
    ELSE 'USD'
  END
$$;

-- Trigger: members cannot change their own currency; admins can.
CREATE OR REPLACE FUNCTION public.protect_profile_currency()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
begin
  if new.currency is distinct from old.currency
     and not public.has_role(auth.uid(), 'admin') then
    new.currency := old.currency;
  end if;
  if new.dial_code is distinct from old.dial_code
     and not public.has_role(auth.uid(), 'admin') then
    new.dial_code := old.dial_code;
  end if;
  return new;
end;
$$;

DROP TRIGGER IF EXISTS protect_profile_currency ON public.profiles;
CREATE TRIGGER protect_profile_currency
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_currency();

-- New signups: store the country, dial code and derived currency
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
declare
  bonus numeric := 30000;
  _dial text := new.raw_user_meta_data->>'dial_code';
  _cur text := upper(coalesce(nullif(new.raw_user_meta_data->>'currency',''), public.currency_for_dial_code(new.raw_user_meta_data->>'dial_code')));
begin
  insert into public.profiles (id, first_name, phone, country, dial_code, currency, email_verified)
  values (new.id, coalesce(new.raw_user_meta_data->>'first_name',''), new.raw_user_meta_data->>'phone', new.raw_user_meta_data->>'country', _dial, _cur, true)
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict (user_id, role) do nothing;
  insert into public.wallets (user_id, available_balance, promotional_balance, withdrawable_balance)
  values (new.id, bonus, bonus, 0) on conflict (user_id) do nothing;
  insert into public.transactions (user_id, reference, type, description, amount, status, metadata)
  values (new.id, 'WELCOME-' || upper(substr(replace(new.id::text, '-', ''), 1, 10)), 'welcome_bonus', 'Promotional welcome bonus', bonus, 'completed', jsonb_build_object('promotional', true))
  on conflict (reference) do nothing;
  return new;
end;
$$;

UPDATE public.profiles SET currency = public.currency_for_dial_code(dial_code)
WHERE dial_code IS NOT NULL AND currency = 'NGN' AND dial_code NOT LIKE '+234%';