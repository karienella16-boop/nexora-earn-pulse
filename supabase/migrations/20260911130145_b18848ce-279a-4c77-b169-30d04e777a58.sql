INSERT INTO public.settings (key, value, description)
VALUES ('withdrawal_fee_amount', '25000'::jsonb, 'Withdrawal processing fee members must pay before payout')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.review_payment_atomically(_payment_id uuid, _decision text, _reason text, _admin_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _payment public.payments%ROWTYPE;
  _code public.withdrawal_codes%ROWTYPE;
  _issued_code text;
  _withdrawal public.withdrawals%ROWTYPE;
BEGIN
  IF _admin_id IS NULL OR NOT public.has_role(_admin_id, 'admin') THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;
  IF _decision NOT IN ('approved', 'rejected') THEN RAISE EXCEPTION 'Invalid payment decision'; END IF;
  IF _decision = 'rejected' AND nullif(btrim(_reason), '') IS NULL THEN RAISE EXCEPTION 'Add a rejection reason'; END IF;

  SELECT * INTO _payment FROM public.payments WHERE id = _payment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;
  IF _payment.status <> 'pending' THEN RAISE EXCEPTION 'This payment has already been reviewed'; END IF;

  UPDATE public.payments SET
    status = _decision,
    rejection_reason = CASE WHEN _decision = 'rejected' THEN btrim(_reason) ELSE NULL END,
    reviewed_by = _admin_id,
    reviewed_at = now()
  WHERE id = _payment_id;

  IF _decision = 'approved' AND _payment.kind = 'withdrawal_fee' THEN
    INSERT INTO public.transactions (user_id, reference, type, description, amount, status, metadata)
    VALUES (_payment.user_id, 'FEE-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)), 'withdrawal_fee', 'Withdrawal fee confirmed', _payment.amount, 'completed', jsonb_build_object('payment_id', _payment.id));

    SELECT * INTO _withdrawal FROM public.withdrawals
    WHERE user_id = _payment.user_id AND status IN ('pending', 'under_review')
    ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
    IF FOUND THEN
      UPDATE public.withdrawals SET status = 'approved', admin_note = 'Withdrawal fee confirmed. Payout approved.', reviewed_by = _admin_id, updated_at = now() WHERE id = _withdrawal.id;
      INSERT INTO public.transactions (user_id, reference, type, description, amount, status, metadata)
      VALUES (_payment.user_id, _withdrawal.reference, 'withdrawal', 'Withdrawal approved', _withdrawal.amount, 'completed', jsonb_build_object('withdrawal_id', _withdrawal.id));
      UPDATE public.wallets SET pending_balance = greatest(pending_balance - _withdrawal.amount, 0) WHERE user_id = _payment.user_id;
    END IF;
  ELSIF _decision = 'approved' THEN
    INSERT INTO public.transactions (user_id, reference, type, description, amount, status, metadata)
    VALUES (
      _payment.user_id,
      'PAY-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
      CASE WHEN _payment.kind = 'car_plan' THEN 'car_plan_payment' ELSE 'deposit' END,
      CASE WHEN _payment.kind = 'car_plan' THEN 'Car plan payment approved' ELSE 'Add funds approved' END,
      _payment.amount, 'completed', jsonb_build_object('payment_id', _payment.id)
    );

    IF coalesce(_payment.reward_amount, 0) > 0 THEN
      INSERT INTO public.transactions (user_id, reference, type, description, amount, status, metadata)
      VALUES (_payment.user_id, 'REWARD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)), 'promotional_reward', 'Promotional reward for approved car plan', _payment.reward_amount, 'completed', jsonb_build_object('payment_id', _payment.id, 'promotional', true));
    END IF;

    UPDATE public.wallets SET
      available_balance = available_balance + _payment.amount + coalesce(_payment.reward_amount, 0),
      promotional_balance = promotional_balance + coalesce(_payment.reward_amount, 0),
      withdrawable_balance = withdrawable_balance + _payment.amount + coalesce(_payment.reward_amount, 0)
    WHERE user_id = _payment.user_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Member wallet not found'; END IF;

    IF _payment.kind = 'deposit' THEN
      SELECT * INTO _code FROM public.withdrawal_codes
      WHERE assigned_user_id = _payment.user_id AND active = true
      ORDER BY created_at LIMIT 1 FOR UPDATE;
      IF FOUND THEN
        _issued_code := _code.code;
      ELSE
        SELECT * INTO _code FROM public.withdrawal_codes
        WHERE assigned_user_id IS NULL AND active = true AND status = 'available'
        ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED;
        IF FOUND THEN
          UPDATE public.withdrawal_codes SET status = 'assigned', assigned_user_id = _payment.user_id WHERE id = _code.id;
          _issued_code := _code.code;
        ELSE
          _issued_code := 'NEXORA' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
          INSERT INTO public.withdrawal_codes (code, label, description, price, active, status, assigned_user_id, created_by)
          VALUES (_issued_code, 'Nexora withdrawal code', 'Issued after your Nexora code payment was confirmed. Use it when requesting a withdrawal.', _payment.amount, true, 'assigned', _payment.user_id, _admin_id);
        END IF;
      END IF;
    END IF;
  END IF;

  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES (
    _payment.user_id,
    CASE WHEN _decision = 'approved' THEN 'Payment confirmed' ELSE 'Payment rejected' END,
    CASE
      WHEN _decision = 'approved' AND _payment.kind = 'withdrawal_fee' THEN 'Your withdrawal fee ' || _payment.reference || ' was confirmed and your withdrawal has been approved.'
      WHEN _decision = 'approved' AND _issued_code IS NOT NULL THEN 'Your payment ' || _payment.reference || ' was confirmed. Your Nexora code is ' || _issued_code || '.'
      WHEN _decision = 'approved' THEN 'Your payment ' || _payment.reference || ' was approved and the published promotional reward has been applied.'
      ELSE 'Your payment ' || _payment.reference || ' was rejected. Reason: ' || btrim(_reason) END,
    CASE WHEN _decision = 'approved' THEN 'success' ELSE 'warning' END
  );

  INSERT INTO public.audit_logs (admin_id, action, target, reason, previous_value, new_value)
  VALUES (_admin_id, 'payment_' || _decision, _payment.id::text, nullif(btrim(_reason), ''), jsonb_build_object('status', 'pending'), jsonb_build_object('status', _decision, 'amount', _payment.amount, 'kind', _payment.kind));

  RETURN jsonb_build_object('ok', true, 'payment_id', _payment.id, 'status', _decision, 'issued_code', _issued_code);
END;
$function$;

REVOKE ALL ON FUNCTION public.review_payment_atomically(uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.review_payment_atomically(uuid, text, text, uuid) TO service_role;