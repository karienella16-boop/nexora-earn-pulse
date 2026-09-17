CREATE TABLE public.email_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  email text NOT NULL,
  notification_type text NOT NULL,
  related_type text,
  related_id uuid,
  status text NOT NULL DEFAULT 'sent',
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_email_notifications_created_at ON public.email_notifications (created_at DESC);
CREATE INDEX idx_email_notifications_related ON public.email_notifications (related_type, related_id);

GRANT SELECT ON public.email_notifications TO authenticated;
GRANT ALL ON public.email_notifications TO service_role;

ALTER TABLE public.email_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view email notifications"
ON public.email_notifications
FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));
