ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS audio_path text, ADD COLUMN IF NOT EXISTS voice text, ADD COLUMN IF NOT EXISTS delivered_at timestamptz;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;
CREATE OR REPLACE FUNCTION public.admin_find_user_by_email(_email text)
RETURNS TABLE(id uuid, email text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT u.id, u.email::text, u.created_at FROM auth.users u WHERE lower(u.email) = lower(trim(_email)) LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.admin_find_user_by_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_find_user_by_email(text) TO service_role;
INSERT INTO storage.objects (bucket_id, name) SELECT 'x','x' WHERE false;