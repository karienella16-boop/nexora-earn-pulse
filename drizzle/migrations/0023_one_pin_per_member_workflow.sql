CREATE OR REPLACE FUNCTION public.guard_member_pin_purchase() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('member-pin:' || NEW.user_id::text,0));
 IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
  IF EXISTS(SELECT 1 FROM public.pin_purchases WHERE user_id=NEW.user_id AND status='approved') THEN RAISE EXCEPTION 'Your PIN has already been issued. View your existing PIN in Buy PIN.'; END IF;
  IF EXISTS(SELECT 1 FROM public.pin_purchases WHERE user_id=NEW.user_id AND status='pending') THEN RAISE EXCEPTION 'Your payment is currently under review. Please wait for admin confirmation.'; END IF;
 END IF;
 IF NEW.status='approved' AND EXISTS(SELECT 1 FROM public.pin_purchases WHERE user_id=NEW.user_id AND status='approved' AND id<>NEW.id) THEN RAISE EXCEPTION 'This account already has an approved PIN payment'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_member_pin_purchase() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_member_pin_purchase BEFORE INSERT OR UPDATE OF status ON public.pin_purchases FOR EACH ROW EXECUTE FUNCTION public.guard_member_pin_purchase();
CREATE UNIQUE INDEX pin_purchases_one_approved_per_user ON public.pin_purchases(user_id) WHERE status='approved';