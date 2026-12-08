REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.pin_packages, public.pin_purchases, public.purchase_pins FROM authenticated;
REVOKE ALL ON public.pin_packages, public.pin_purchases, public.purchase_pins FROM anon;
GRANT SELECT ON public.pin_packages, public.pin_purchases, public.purchase_pins TO authenticated;
GRANT ALL ON public.pin_packages, public.pin_purchases, public.purchase_pins TO service_role;