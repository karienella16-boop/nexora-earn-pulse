ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS is_auto boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS chat_messages_one_intro ON public.chat_messages (user_id) WHERE is_auto;
CREATE POLICY "Admins read all chat" ON public.chat_messages FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;