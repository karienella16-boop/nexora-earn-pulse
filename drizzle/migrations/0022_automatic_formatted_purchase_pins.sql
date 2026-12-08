CREATE OR REPLACE FUNCTION public.validate_automatic_purchase_pin() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP = 'UPDATE' THEN
  IF NEW.code IS DISTINCT FROM OLD.code OR NEW.purchase_id IS DISTINCT FROM OLD.purchase_id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
   RAISE EXCEPTION 'Issued PIN identity cannot be changed';
  END IF;
  RETURN NEW;
 END IF;
 IF NEW.code !~ '^NX-[0-9]{4}-[0-9]{4}$' THEN RAISE EXCEPTION 'PIN must use NX-0000-0000 format'; END IF;
 IF NEW.purchase_id IS NULL OR NEW.user_id IS NULL OR NEW.status <> 'active' OR NOT EXISTS (SELECT 1 FROM public.pin_purchases p WHERE p.id = NEW.purchase_id AND p.user_id = NEW.user_id AND p.status = 'approved' AND p.reviewed_at IS NOT NULL) THEN
  RAISE EXCEPTION 'PIN issuance requires its member approved payment';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.validate_automatic_purchase_pin() FROM public, anon, authenticated;
CREATE TRIGGER validate_automatic_purchase_pin BEFORE INSERT OR UPDATE ON public.purchase_pins FOR EACH ROW EXECUTE FUNCTION public.validate_automatic_purchase_pin();
CREATE UNIQUE INDEX IF NOT EXISTS purchase_pins_global_code_unique ON public.purchase_pins(code);
CREATE UNIQUE INDEX IF NOT EXISTS purchase_pins_one_per_payment ON public.purchase_pins(purchase_id);
CREATE OR REPLACE FUNCTION public.review_pin_purchase(_id uuid, _decision text, _reason text, _admin_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.pin_purchases; candidate text; sample bigint; digits text; attempts integer := 0; conflict_constraint text;
BEGIN
 IF NOT public.has_role(_admin_id,'admin') OR NOT public.is_account_active(_admin_id) THEN RAISE EXCEPTION 'Administrator access required'; END IF;
 IF _decision IS NULL OR _decision NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 SELECT * INTO p FROM public.pin_purchases WHERE id = _id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Purchase not found'; END IF;
 IF p.status = _decision THEN RETURN to_jsonb(p); END IF;
 IF p.status <> 'pending' THEN RAISE EXCEPTION 'This purchase has already been reviewed'; END IF;
 UPDATE public.pin_purchases SET status = _decision,rejection_reason = CASE WHEN _decision = 'rejected' THEN coalesce(_reason,'') ELSE '' END,reviewed_by = _admin_id,reviewed_at = now() WHERE id = p.id RETURNING * INTO p;
 IF _decision = 'approved' THEN
  LOOP
   attempts := attempts + 1;
   IF attempts > 1000 THEN RAISE EXCEPTION 'Unable to issue a unique PIN. Please retry approval.'; END IF;
   -- Rejection sampling avoids modulo bias: 4.2 billion is divisible by 100 million.
   sample := ('x' || encode(extensions.gen_random_bytes(4),'hex'))::bit(32)::bigint;
   IF sample >= 4200000000 THEN CONTINUE; END IF;
   digits := lpad((sample % 100000000)::text,8,'0');
   candidate := 'NX-' || substr(digits,1,4) || '-' || substr(digits,5,4);
   IF EXISTS (SELECT 1 FROM public.withdrawal_codes WHERE upper(code) = candidate) THEN CONTINUE; END IF;
   BEGIN
    INSERT INTO public.purchase_pins(code,purchase_id,user_id,status,created_by,issued_at) VALUES (candidate,p.id,p.user_id,'active',_admin_id,now());
    EXIT;
   EXCEPTION WHEN unique_violation THEN
    GET STACKED DIAGNOSTICS conflict_constraint = CONSTRAINT_NAME;
    IF conflict_constraint NOT IN ('purchase_pins_code_key','purchase_pins_global_code_unique') THEN RAISE; END IF;
   END;
  END LOOP;
 END IF;
 INSERT INTO public.audit_logs(admin_id,action,target,previous_value,new_value,reason) VALUES (_admin_id,'pin_purchase_' || _decision,p.id::text,jsonb_build_object('status','pending'),jsonb_build_object('status',_decision),coalesce(_reason,''));
 INSERT INTO public.notifications(user_id,title,message,type) VALUES (p.user_id,'PIN purchase ' || _decision,CASE WHEN _decision = 'approved' THEN 'Your payment is confirmed. Your unique PIN is available in Buy PIN history.' ELSE 'Your PIN payment was rejected. ' || coalesce(_reason,'') END,'info');
 RETURN to_jsonb(p);
END $$;
REVOKE ALL ON FUNCTION public.review_pin_purchase(uuid,text,text,uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.review_pin_purchase(uuid,text,text,uuid) TO service_role;