CREATE TABLE public.video_tutorials (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 160),
 description text NOT NULL DEFAULT '',
 video_path text NOT NULL UNIQUE,
 thumbnail_path text,
 published boolean NOT NULL DEFAULT false,
 sort_order integer NOT NULL DEFAULT 0,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.video_tutorials TO authenticated;
GRANT ALL ON public.video_tutorials TO service_role;
ALTER TABLE public.video_tutorials ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members view published tutorials" ON public.video_tutorials FOR SELECT TO authenticated USING (published AND public.is_account_active(auth.uid()));
CREATE POLICY "Admins manage tutorials" ON public.video_tutorials FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER tutorial_updated_at BEFORE UPDATE ON public.video_tutorials FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE POLICY "Admins manage tutorial media" ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'tutorial-media' AND public.has_role(auth.uid(), 'admin')) WITH CHECK (bucket_id = 'tutorial-media' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Members read published tutorial media" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'tutorial-media' AND public.is_account_active(auth.uid()) AND EXISTS (SELECT 1 FROM public.video_tutorials t WHERE t.published AND (t.video_path = name OR t.thumbnail_path = name)));
