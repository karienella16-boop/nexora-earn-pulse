
CREATE TABLE public.admin_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  device_name text,
  platform text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_push_subscriptions TO authenticated;
GRANT ALL ON public.admin_push_subscriptions TO service_role;
ALTER TABLE public.admin_push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage their own push devices"
ON public.admin_push_subscriptions FOR ALL TO authenticated
USING (auth.uid() = admin_user_id AND public.has_role(auth.uid(), 'admin'))
WITH CHECK (auth.uid() = admin_user_id AND public.has_role(auth.uid(), 'admin'));

CREATE INDEX admin_push_subscriptions_admin_idx ON public.admin_push_subscriptions (admin_user_id) WHERE active;

CREATE TABLE public.admin_notification_prefs (
  id uuid primary key default gen_random_uuid(),
  admin_user_id uuid not null unique references auth.users(id) on delete cascade,
  new_payment boolean not null default true,
  new_withdrawal boolean not null default true,
  new_registration boolean not null default true,
  system_alert boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_notification_prefs TO authenticated;
GRANT ALL ON public.admin_notification_prefs TO service_role;
ALTER TABLE public.admin_notification_prefs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage their own notification settings"
ON public.admin_notification_prefs FOR ALL TO authenticated
USING (auth.uid() = admin_user_id AND public.has_role(auth.uid(), 'admin'))
WITH CHECK (auth.uid() = admin_user_id AND public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_admin_notification_prefs_updated_at
BEFORE UPDATE ON public.admin_notification_prefs
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
