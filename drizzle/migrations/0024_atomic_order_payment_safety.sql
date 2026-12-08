CREATE UNIQUE INDEX IF NOT EXISTS transactions_one_completed_payment_component ON public.transactions ((metadata->>'payment_id'), type) WHERE metadata ? 'payment_id' AND status = 'completed' AND type IN ('car_plan_payment','deposit','promotional_reward','withdrawal_fee');
DO $patch$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.review_payment_atomically(uuid,text,text,uuid)'::regprocedure) INTO definition;
 IF position('IF _payment.status <> ''pending'' THEN' IN definition)=0 THEN RAISE EXCEPTION 'Unexpected payment review definition'; END IF;
 definition := replace(definition, 'IF _payment.status <> ''pending'' THEN RAISE EXCEPTION ''This payment has already been reviewed''; END IF;', 'IF _payment.status = _decision THEN RETURN jsonb_build_object(''ok'',true,''payment_id'',_payment.id,''status'',_payment.status,''already_reviewed'',true); END IF;
  IF _payment.status <> ''pending'' THEN RAISE EXCEPTION ''This payment has already been reviewed''; END IF;
  IF _payment.amount IS NULL OR _payment.amount <= 0 OR coalesce(_payment.reward_amount,0) < 0 THEN RAISE EXCEPTION ''Invalid payment or reward amount''; END IF;');
 EXECUTE definition;
END $patch$;
REVOKE ALL ON FUNCTION public.review_payment_atomically(uuid,text,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.review_payment_atomically(uuid,text,text,uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.submit_order_payment_atomically(_user_id uuid,_kind text,_plan_id uuid,_method_id uuid,_expected_amount numeric,_reference text,_receipt_path text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $function$
DECLARE p public.payments%ROWTYPE; plan public.car_plans%ROWTYPE; amount numeric; reward numeric:=0; setting_key text;
BEGIN
 IF NOT public.is_account_active(_user_id) THEN RAISE EXCEPTION 'Your account cannot submit payments'; END IF;
 IF _kind IS NULL OR _kind NOT IN ('car_plan','deposit','withdrawal_fee') THEN RAISE EXCEPTION 'Invalid payment kind'; END IF;
 IF _receipt_path IS NULL OR split_part(_receipt_path,'/',1) <> _user_id::text THEN RAISE EXCEPTION 'Invalid receipt path'; END IF;
 IF nullif(btrim(_reference),'') IS NULL THEN RAISE EXCEPTION 'Payment reference is required'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text || ':' || _receipt_path,0));
 SELECT p2.* INTO p FROM public.payments p2 JOIN public.receipts r ON r.payment_id=p2.id WHERE p2.user_id=_user_id AND r.user_id=_user_id AND r.file_path=_receipt_path LIMIT 1;
 IF FOUND THEN
  IF p.kind<>_kind OR p.car_plan_id IS DISTINCT FROM _plan_id OR p.payment_method_id IS DISTINCT FROM _method_id THEN RAISE EXCEPTION 'This receipt is already linked to a different payment'; END IF;
  RETURN jsonb_build_object('id',p.id,'reference',p.reference,'status',p.status,'amount',p.amount,'already_submitted',true);
 END IF;
 IF NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='deposit-receipts' AND name=_receipt_path) THEN RAISE EXCEPTION 'Receipt upload was not found. Upload the receipt again.'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.payment_methods WHERE id=_method_id AND active) THEN RAISE EXCEPTION 'This payment method is no longer available'; END IF;
 IF _kind='car_plan' THEN
  SELECT * INTO plan FROM public.car_plans WHERE id=_plan_id AND active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'This car plan is no longer available'; END IF;
  amount:=plan.price; reward:=plan.reward_amount;
 ELSE
  IF _plan_id IS NOT NULL THEN RAISE EXCEPTION 'Only an order can reference a car plan'; END IF;
  setting_key:=CASE WHEN _kind='deposit' THEN 'deposit_fixed_amount' ELSE 'withdrawal_fee_amount' END;
  SELECT value #>> '{}' INTO setting_key FROM public.settings WHERE key=setting_key;
  amount:=coalesce(nullif(setting_key,'')::numeric,CASE WHEN _kind='deposit' THEN 6200 ELSE 25000 END);
 END IF;
 IF amount<=0 OR reward<0 THEN RAISE EXCEPTION 'Invalid package amount'; END IF;
 IF _expected_amount IS DISTINCT FROM amount THEN RAISE EXCEPTION 'The payment amount changed. Refresh and review the current amount before paying.'; END IF;
 INSERT INTO public.payments(user_id,kind,car_plan_id,payment_method_id,amount,reward_amount,reference,status) VALUES(_user_id,_kind,_plan_id,_method_id,amount,reward,_reference,'pending') RETURNING * INTO p;
 INSERT INTO public.receipts(payment_id,user_id,file_path) VALUES(p.id,_user_id,_receipt_path);
 RETURN jsonb_build_object('id',p.id,'reference',p.reference,'status',p.status,'amount',p.amount,'already_submitted',false);
END $function$;
REVOKE ALL ON FUNCTION public.submit_order_payment_atomically(uuid,text,uuid,uuid,numeric,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_order_payment_atomically(uuid,text,uuid,uuid,numeric,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.adjust_member_balance_atomically(_user_id uuid,_amount numeric,_reason text,_admin_id uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $function$
DECLARE w public.wallets%ROWTYPE; next_balance numeric; ref text; tid uuid;
BEGIN
 IF _admin_id IS NULL OR NOT public.has_role(_admin_id,'admin') THEN RAISE EXCEPTION 'Administrator access required'; END IF;
 IF _amount IS NULL OR _amount=0 OR abs(_amount)>10000000 OR length(btrim(coalesce(_reason,'')))<3 THEN RAISE EXCEPTION 'Invalid balance adjustment'; END IF;
 SELECT * INTO w FROM public.wallets WHERE user_id=_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'This member has no wallet yet'; END IF;
 next_balance:=round(w.available_balance+_amount,2);
 IF next_balance<0 THEN RAISE EXCEPTION 'This reduction is larger than the member balance'; END IF;
 ref:='ADJ-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
 UPDATE public.wallets SET available_balance=next_balance,withdrawable_balance=greatest(0,round(w.withdrawable_balance+_amount,2)),updated_at=now() WHERE id=w.id;
 INSERT INTO public.transactions(user_id,reference,type,description,amount,fee,currency,status,metadata) VALUES(_user_id,ref,'adjustment',CASE WHEN _amount>0 THEN 'Balance credit — ' ELSE 'Balance debit — ' END||_reason,_amount,0,w.currency,'completed',jsonb_build_object('reason',_reason,'admin_id',_admin_id)) RETURNING id INTO tid;
 INSERT INTO public.balance_adjustments(reference,admin_id,user_id,previous_balance,amount,new_balance,reason,transaction_id) VALUES(ref,_admin_id,_user_id,w.available_balance,_amount,next_balance,_reason,tid);
 INSERT INTO public.audit_logs(admin_id,action,target,reason,previous_value,new_value) VALUES(_admin_id,'balance_adjusted',_user_id::text,_reason,jsonb_build_object('available_balance',w.available_balance),jsonb_build_object('available_balance',next_balance,'amount',_amount,'reference',ref));
 INSERT INTO public.notifications(user_id,title,message,type) VALUES(_user_id,'Balance updated','Your balance was adjusted. Reference '||ref,CASE WHEN _amount>0 THEN 'success' ELSE 'info' END);
 RETURN jsonb_build_object('previousBalance',w.available_balance,'newBalance',next_balance,'reference',ref,'transactionId',tid);
END $function$;
REVOKE ALL ON FUNCTION public.adjust_member_balance_atomically(uuid,numeric,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_member_balance_atomically(uuid,numeric,text,uuid) TO service_role;