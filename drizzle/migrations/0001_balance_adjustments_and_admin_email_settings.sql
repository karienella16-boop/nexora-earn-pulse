-- Immutable record of every admin balance adjustment
CREATE TABLE IF NOT EXISTS public.balance_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  admin_id uuid NOT NULL REFERENCES auth.users(id),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  previous_balance numeric NOT NULL,
  amount numeric NOT NULL,
  new_balance numeric NOT NULL,
  reason text NOT NULL DEFAULT '',
  transaction_id uuid REFERENCES public.transactions(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.balance_adjustments TO authenticated;
GRANT ALL ON public.balance_adjustments TO service_role;

ALTER TABLE public.balance_adjustments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read balance adjustments" ON public.balance_adjustments;
CREATE POLICY "Admins read balance adjustments"
ON public.balance_adjustments
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Email notification audience + duplicate protection
ALTER TABLE public.email_notifications
  ADD COLUMN IF NOT EXISTS audience text NOT NULL DEFAULT 'member';

CREATE UNIQUE INDEX IF NOT EXISTS email_notifications_sent_unique
  ON public.email_notifications (notification_type, related_id, email)
  WHERE status = 'sent' AND related_id IS NOT NULL;

-- Default admin notification settings
INSERT INTO public.settings (key, value, description)
VALUES
  ('admin_notification_email', '""'::jsonb, 'Address that receives admin activity alert emails'),
  ('admin_email_new_registration', 'true'::jsonb, 'Email the admin when a new account is created'),
  ('admin_email_new_upload', 'true'::jsonb, 'Email the admin when a member uploads a receipt or document'),
  ('admin_email_new_payment', 'true'::jsonb, 'Email the admin when a new payment receipt is submitted'),
  ('admin_email_new_withdrawal', 'true'::jsonb, 'Email the admin when a new withdrawal request is submitted'),
  ('admin_email_other_activity', 'true'::jsonb, 'Email the admin about other activity that needs review')
ON CONFLICT (key) DO NOTHING;