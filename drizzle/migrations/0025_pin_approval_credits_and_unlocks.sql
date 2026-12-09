CREATE OR REPLACE FUNCTION public.credit_pin_purchase(_purchase_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE p public.pin_purchases; ref text;
BEGIN
 SELECT * INTO p FROM public.pin_purchases WHERE id=_purchase_id AND status='approved';
 IF NOT FOUND THEN RETURN; END IF;
 ref := 'PINPAY-' || upper(substr(replace(p.id::text,'-',''),1,16));
 PERFORM 1 FROM public.wallets WHERE user_id=p.user_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM public.transactions WHERE reference=ref) THEN RETURN; END IF;
 INSERT INTO public.transactions(user_id,reference,type,description,amount,status,metadata)
 VALUES(p.user_id,ref,'deposit','Nexora PIN payment approved',p.amount,'completed',jsonb_build_object('pin_purchase_id',p.id));
 UPDATE public.wallets SET available_balance=available_balance+p.amount, withdrawable_balance=withdrawable_balance+p.amount WHERE user_id=p.user_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.credit_pin_purchase(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.trg_credit_pin_purchase() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF NEW.status='approved' AND OLD.status IS DISTINCT FROM 'approved' THEN PERFORM public.credit_pin_purchase(NEW.id); END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS credit_pin_purchase_on_approval ON public.pin_purchases;
CREATE TRIGGER credit_pin_purchase_on_approval AFTER UPDATE ON public.pin_purchases FOR EACH ROW EXECUTE FUNCTION public.trg_credit_pin_purchase();

SELECT public.credit_pin_purchase(id) FROM public.pin_purchases WHERE status='approved';

CREATE OR REPLACE FUNCTION public.request_pin_withdrawal(_user_id uuid, _pin_id uuid, _amount numeric, _bank_name text, _account_name text, _last4 text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE pin public.purchase_pins; withdrawal public.withdrawals; minimum numeric;
BEGIN
 IF NOT public.is_account_active(_user_id) THEN RAISE EXCEPTION 'Your account is not eligible for withdrawals'; END IF;
 SELECT * INTO pin FROM public.purchase_pins WHERE id = _pin_id AND user_id = _user_id FOR UPDATE;
 IF NOT FOUND OR pin.status <> 'active' THEN RAISE EXCEPTION 'This PIN is inactive or has already been used'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.pin_purchases WHERE id = pin.purchase_id AND user_id = _user_id AND status = 'approved') THEN RAISE EXCEPTION 'PIN payment must be approved first'; END IF;
 SELECT (value #>> '{}')::numeric INTO minimum FROM public.settings WHERE key = 'minimum_withdrawal';
 minimum := coalesce(minimum,20000);
 IF _amount < minimum OR _amount <= 0 THEN RAISE EXCEPTION 'Minimum withdrawal amount is ₦%', minimum; END IF;
 IF length(_last4) <> 4 OR _last4 !~ '^[0-9]{4}$' OR length(trim(_bank_name)) < 2 OR length(trim(_account_name)) < 2 THEN RAISE EXCEPTION 'Enter valid account details'; END IF;
 PERFORM public.debit_wallet_for_withdrawal(_user_id,_amount);
 INSERT INTO public.withdrawals(user_id,reference,amount,fee,net_amount,bank_name,account_name,account_number_last4,account_verified,status) VALUES (_user_id,'WD-' || upper(replace(gen_random_uuid()::text,'-','')),_amount,0,_amount,_bank_name,_account_name,_last4,false,'pending') RETURNING * INTO withdrawal;
 UPDATE public.purchase_pins SET status='used',used_at=now(),updated_at=now() WHERE id=pin.id;
 RETURN to_jsonb(withdrawal);
END $function$;