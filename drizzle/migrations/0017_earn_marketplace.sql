ALTER TABLE public.car_plans
  ADD COLUMN IF NOT EXISTS brand text,
  ADD COLUMN IF NOT EXISTS collection text,
  ADD COLUMN IF NOT EXISTS duration text,
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_new boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_premium boolean NOT NULL DEFAULT false;

CREATE TABLE public.plan_collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  label text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.plan_collections TO authenticated;
GRANT ALL ON public.plan_collections TO service_role;
ALTER TABLE public.plan_collections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read collections" ON public.plan_collections FOR SELECT TO authenticated USING (true);
INSERT INTO public.plan_collections (slug, label, sort_order) VALUES
  ('premium','Premium Cars',1),('luxury','Luxury Cars',2),('suv','SUV Collection',3),('sports','Sports Cars',4),('executive','Executive Collection',5);

CREATE TABLE public.plan_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  payment_id uuid NOT NULL UNIQUE REFERENCES public.payments(id) ON DELETE CASCADE,
  car_plan_id uuid REFERENCES public.car_plans(id) ON DELETE SET NULL,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  message text NOT NULL DEFAULT '',
  display_name text NOT NULL,
  avatar_url text,
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX plan_reviews_user_idx ON public.plan_reviews(user_id);
CREATE INDEX plan_reviews_plan_idx ON public.plan_reviews(car_plan_id);
CREATE INDEX plan_reviews_created_idx ON public.plan_reviews(created_at DESC);
GRANT SELECT ON public.plan_reviews TO authenticated;
GRANT ALL ON public.plan_reviews TO service_role;
ALTER TABLE public.plan_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read visible reviews" ON public.plan_reviews FOR SELECT TO authenticated USING (hidden = false OR user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.plan_review_stats()
RETURNS TABLE(average numeric, total bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(round(avg(rating)::numeric, 1), 0), count(*) FROM public.plan_reviews
$$;
REVOKE EXECUTE ON FUNCTION public.plan_review_stats() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.plan_review_stats() TO authenticated, service_role;

CREATE POLICY "Plan images public read" ON storage.objects FOR SELECT USING (bucket_id = 'plan-images');
CREATE POLICY "Admins upload plan images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'plan-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update plan images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'plan-images' AND public.has_role(auth.uid(), 'admin'));