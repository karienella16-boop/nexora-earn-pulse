ALTER TABLE public.car_plans ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'car';
ALTER TABLE public.car_plans ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.car_plans ADD CONSTRAINT car_plans_category_check CHECK (category IN ('car','promotion'));