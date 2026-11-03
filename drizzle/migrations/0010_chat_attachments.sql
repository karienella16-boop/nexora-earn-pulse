ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS image_path text, ADD COLUMN IF NOT EXISTS file_name text, ADD COLUMN IF NOT EXISTS file_size integer;
CREATE OR REPLACE FUNCTION public.admin_chat_user_emails(_ids uuid[])
RETURNS TABLE(id uuid, email text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT u.id, u.email::text FROM auth.users u WHERE u.id = ANY(_ids)
$$;
REVOKE ALL ON FUNCTION public.admin_chat_user_emails(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_chat_user_emails(uuid[]) TO service_role;