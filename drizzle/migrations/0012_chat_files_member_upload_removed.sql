-- Members may no longer upload photos/documents to the live chat; only admins can.
DROP POLICY IF EXISTS "Members upload own chat files" ON storage.objects;

COMMENT ON COLUMN public.chat_messages.image_path IS 'Attachment stored in the private chat-files bucket. Written only by admin replies; member messages never carry attachments.';