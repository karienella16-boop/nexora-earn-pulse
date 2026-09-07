
CREATE TABLE public.car_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  image_key text not null default 'car-1',
  price numeric not null,
  reward_amount numeric not null,
  terms text not null default 'Promotional reward is credited only after your payment is reviewed and approved. Rewards are promotional credit and are not guaranteed income.',
  eligibility text not null default 'Available to verified members with an active account.',
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
GRANT SELECT ON public.car_plans TO authenticated;
GRANT ALL ON public.car_plans TO service_role;
ALTER TABLE public.car_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can view active car plans" ON public.car_plans FOR SELECT TO authenticated USING (active = true OR private.has_role(auth.uid(), 'admin'::app_role));
CREATE TRIGGER update_car_plans_updated_at BEFORE UPDATE ON public.car_plans FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null default 'car_plan',
  car_plan_id uuid references public.car_plans(id),
  payment_method_id uuid references public.payment_methods(id),
  amount numeric not null,
  reward_amount numeric not null default 0,
  reference text not null,
  status text not null default 'pending',
  rejection_reason text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
GRANT SELECT, INSERT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can view their payments" ON public.payments FOR SELECT TO authenticated USING (user_id = auth.uid() OR private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Members can submit payments" ON public.payments FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND status = 'pending');
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.receipts (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  file_path text not null,
  note text,
  created_at timestamptz not null default now()
);
GRANT SELECT, INSERT ON public.receipts TO authenticated;
GRANT ALL ON public.receipts TO service_role;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can view their receipts" ON public.receipts FOR SELECT TO authenticated USING (user_id = auth.uid() OR private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Members can add their receipts" ON public.receipts FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE TABLE public.withdrawal_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null default 'Withdrawal code',
  price numeric not null default 0,
  active boolean not null default true,
  status text not null default 'available',
  assigned_user_id uuid references auth.users(id) on delete set null,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
GRANT SELECT ON public.withdrawal_codes TO authenticated;
GRANT ALL ON public.withdrawal_codes TO service_role;
ALTER TABLE public.withdrawal_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members can view codes assigned to them" ON public.withdrawal_codes FOR SELECT TO authenticated USING (assigned_user_id = auth.uid() OR private.has_role(auth.uid(), 'admin'::app_role));
CREATE TRIGGER update_withdrawal_codes_updated_at BEFORE UPDATE ON public.withdrawal_codes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS admin_note text;

DROP POLICY IF EXISTS "Users can view public settings" ON public.settings;
CREATE POLICY "Users can view public settings" ON public.settings FOR SELECT TO authenticated USING (key = ANY (ARRAY['withdrawal_threshold','withdrawal_processing_time','welcome_credit','support_email','support_telegram','support_phone','support_message','deposit_fixed_amount']));

INSERT INTO public.settings (key, value, description) VALUES
  ('withdrawal_threshold', '100000'::jsonb, 'Minimum eligible balance required for withdrawal'),
  ('welcome_credit', '300000'::jsonb, 'Promotional welcome bonus for new members'),
  ('deposit_fixed_amount', '15000'::jsonb, 'Fixed add funds amount'),
  ('support_email', '"support@nexoraearnings.com"'::jsonb, 'Support email shown to members'),
  ('support_telegram', '"@nexoraearnings"'::jsonb, 'Support Telegram handle'),
  ('support_phone', '"+234 800 000 0000"'::jsonb, 'Support phone shown to members'),
  ('support_message', '"Our support team replies within 24 hours on business days."'::jsonb, 'Support message shown to members')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, description = EXCLUDED.description;

INSERT INTO public.car_plans (name, image_key, price, reward_amount, sort_order) VALUES
  ('Toyota Corolla — Starter', 'car-1', 15000, 30000, 1),
  ('Honda Accord — Standard', 'car-2', 25000, 55000, 2),
  ('Toyota RAV4 — Premium', 'car-3', 30000, 65000, 3),
  ('Lexus RX — Elite', 'car-4', 40000, 80000, 4);

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare bonus numeric := 300000;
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
