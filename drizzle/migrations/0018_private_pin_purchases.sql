CREATE TABLE public.pin_packages (id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1), name text NOT NULL, price numeric NOT NULL CHECK (price > 0), instructions text NOT NULL, active boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.pin_packages TO authenticated;
GRANT ALL ON public.pin_packages TO service_role;
ALTER TABLE public.pin_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active members read PIN package" ON public.pin_packages FOR SELECT TO authenticated USING (public.is_account_active(auth.uid()));
INSERT INTO public.pin_packages (name, price, instructions) VALUES ('Nexora PIN', 6200, 'Pay the fixed package price to the payment account shown, then upload your receipt. Your purchase stays pending until an administrator confirms payment. A unique PIN is issued only after approval. This purchase does not add funds to your wallet.');
CREATE TABLE public.pin_purchases (id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES public.profiles(id), package_name text NOT NULL, amount numeric NOT NULL CHECK (amount > 0), payment_method_id uuid NOT NULL REFERENCES public.payment_methods(id), receipt_path text NOT NULL UNIQUE, reference text NOT NULL UNIQUE, status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')), rejection_reason text NOT NULL DEFAULT '', reviewed_by uuid, reviewed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.pin_purchases TO authenticated;
GRANT ALL ON public.pin_purchases TO service_role;
ALTER TABLE public.pin_purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Private PIN purchase history" ON public.pin_purchases FOR SELECT TO authenticated USING (public.is_account_active(auth.uid()) AND (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin')));
CREATE TABLE public.purchase_pins (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, purchase_id uuid UNIQUE REFERENCES public.pin_purchases(id), user_id uuid REFERENCES public.profiles(id), status text NOT NULL DEFAULT 'available' CHECK (status IN ('available','active','disabled','used')), created_by uuid, created_at timestamptz NOT NULL DEFAULT now(), issued_at timestamptz, used_at timestamptz, updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.purchase_pins TO authenticated;
GRANT ALL ON public.purchase_pins TO service_role;
ALTER TABLE public.purchase_pins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Private issued PINs" ON public.purchase_pins FOR SELECT TO authenticated USING (public.is_account_active(auth.uid()) AND (public.has_role(auth.uid(), 'admin') OR (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.pin_purchases p WHERE p.id = purchase_id AND p.status = 'approved'))));
CREATE OR REPLACE FUNCTION public.submit_pin_purchase(_id uuid, _user_id uuid, _method_id uuid, _receipt_path text, _expected_price numeric) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.pin_purchases; pkg public.pin_packages;
BEGIN
 IF NOT public.is_account_active(_user_id) THEN RAISE EXCEPTION 'Your account cannot purchase a PIN'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_id::text, 0));
 SELECT * INTO p FROM public.pin_purchases WHERE id = _id;
 IF FOUND THEN
  IF p.user_id <> _user_id THEN RAISE EXCEPTION 'Purchase reference unavailable'; END IF;
  RETURN to_jsonb(p);
 END IF;
 SELECT * INTO pkg FROM public.pin_packages WHERE id = 1 AND active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'PIN purchases are currently unavailable'; END IF;
 IF _expected_price <> pkg.price THEN RAISE EXCEPTION 'PIN price changed. Review the current price before paying'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.payment_methods WHERE id = _method_id AND active) THEN RAISE EXCEPTION 'Payment account is no longer available'; END IF;
 IF _receipt_path NOT LIKE _user_id::text || '/%' OR NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id = 'deposit-receipts' AND name = _receipt_path) THEN RAISE EXCEPTION 'Upload a valid payment receipt'; END IF;
 INSERT INTO public.pin_purchases (id,user_id,package_name,amount,payment_method_id,receipt_path,reference) VALUES (_id,_user_id,pkg.name,pkg.price,_method_id,_receipt_path,'PIN-' || upper(replace(_id::text,'-',''))) RETURNING * INTO p;
 RETURN to_jsonb(p);
END $$;
REVOKE ALL ON FUNCTION public.submit_pin_purchase(uuid,uuid,uuid,text,numeric) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_pin_purchase(uuid,uuid,uuid,text,numeric) TO service_role;
CREATE OR REPLACE FUNCTION public.review_pin_purchase(_id uuid, _decision text, _reason text, _admin_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.pin_purchases; issued public.purchase_pins;
BEGIN
 IF NOT public.has_role(_admin_id,'admin') OR NOT public.is_account_active(_admin_id) THEN RAISE EXCEPTION 'Administrator access required'; END IF;
 IF _decision NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Invalid decision'; END IF;
 SELECT * INTO p FROM public.pin_purchases WHERE id = _id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Purchase not found'; END IF;
 IF p.status = _decision THEN RETURN to_jsonb(p); END IF;
 IF p.status <> 'pending' THEN RAISE EXCEPTION 'This purchase has already been reviewed'; END IF;
 IF _decision = 'approved' THEN
  SELECT * INTO issued FROM public.purchase_pins WHERE status = 'available' AND purchase_id IS NULL ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1;
  IF FOUND THEN
   UPDATE public.purchase_pins SET purchase_id = p.id,user_id = p.user_id,status = 'active',issued_at = now(),updated_at = now() WHERE id = issued.id;
  ELSE
   INSERT INTO public.purchase_pins(code,purchase_id,user_id,status,created_by,issued_at) VALUES ('NX-' || upper(replace(gen_random_uuid()::text,'-','')),p.id,p.user_id,'active',_admin_id,now());
  END IF;
 END IF;
 UPDATE public.pin_purchases SET status = _decision,rejection_reason = CASE WHEN _decision = 'rejected' THEN _reason ELSE '' END,reviewed_by = _admin_id,reviewed_at = now() WHERE id = p.id RETURNING * INTO p;
 INSERT INTO public.audit_logs(admin_id,action,target,previous_value,new_value,reason) VALUES (_admin_id,'pin_purchase_' || _decision,p.id::text,jsonb_build_object('status','pending'),jsonb_build_object('status',_decision),_reason);
 INSERT INTO public.notifications(user_id,title,message,type) VALUES (p.user_id,'PIN purchase ' || _decision,CASE WHEN _decision = 'approved' THEN 'Your payment is confirmed. Your unique PIN is available in Buy PIN history.' ELSE 'Your PIN payment was rejected. ' || _reason END,'info');
 RETURN to_jsonb(p);
END $$;
REVOKE ALL ON FUNCTION public.review_pin_purchase(uuid,text,text,uuid) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.review_pin_purchase(uuid,text,text,uuid) TO service_role;