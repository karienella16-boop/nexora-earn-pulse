DROP POLICY IF EXISTS "Plan images public read" ON storage.objects;
CREATE POLICY "Active members read available plan images" ON storage.objects FOR SELECT TO authenticated USING (
 bucket_id = 'plan-images' AND auth.uid() IS NOT NULL AND public.is_account_active(auth.uid()) AND EXISTS (
 SELECT 1 FROM public.car_plans p WHERE p.active AND p.image_url = storage.objects.name
 )
);
CREATE POLICY "Admins read plan images" ON storage.objects FOR SELECT TO authenticated USING (
 bucket_id = 'plan-images' AND auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin')
);