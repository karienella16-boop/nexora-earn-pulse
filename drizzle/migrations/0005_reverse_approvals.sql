CREATE OR REPLACE FUNCTION public.reverse_payment_approval(_payment_id uuid, _reason text, _admin_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _p public.payments%ROWTYPE;
  _total numeric;
  _wid uuid;
  _r text := coalesce(nullif(btrim(_reason), ''), 'Approval reversed by admin');
BEGIN
  IF _admin_id IS NULL OR NOT public.has_role(_admin_id, 'admin') THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  SELECT * INTO _p FROM public.payments WHERE id = _payment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Payment not found'; END IF;
  IF _p.status <> 'approved' THEN RAISE EXCEPTION 'Only approved payments can be reversed'; END IF;

  UPDATE public.payments SET status = 'rejected', rejection_reason = _r, reviewed_by = _admin_id, reviewed_at = now() WHERE id = _payment_id;

  IF _p.kind = 'withdrawal_fee' THEN
    SELECT id INTO _wid FROM public.withdrawals WHERE user_id = _p.user_id AND status = 'approved'
      ORDER BY updated_at DESC LIMIT 1 FOR UPDATE;
    IF _wid IS NOT NULL THEN
      UPDATE public.withdrawals SET status = 'pending', admin_note = 'Approval fee reversed: ' || _r, reviewed_by = _admin_id WHERE id = _wid;
    END IF;
    UPDATE public.transactions SET status = 'rejected' WHERE type = 'withdrawal_fee' AND metadata->>'payment_id' = _p.id::text;
  ELSE
    _total := _p.amount + coalesce(_p.reward_amount, 0);
    UPDATE public.wallets SET
      available_balance = available_balance - _total,
      withdrawable_balance = withdrawable_balance - _total,
      promotional_balance = GREATEST(promotional_balance - coalesce(_p.reward_amount, 0), 0)
    WHERE user_id = _p.user_id;
    UPDATE public.transactions SET status = 'rejected' WHERE metadata->>'payment_id' = _p.id::text AND status = 'completed';
    INSERT INTO public.transactions (user_id, reference, type, description, amount, status, metadata)
    VALUES (_p.user_id, 'REV-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)), 'adjustment',
      'Payment approval reversed', -_total, 'completed', jsonb_build_object('payment_id', _p.id, 'reversal', true));
  END IF;

  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES (_p.user_id, 'Payment rejected', 'Your payment ' || _p.reference || ' was rejected. Reason: ' || _r, 'warning');
  INSERT INTO public.audit_logs (admin_id, action, target, reason, previous_value, new_value)
  VALUES (_admin_id, 'payment_approval_reversed', _p.id::text, _r,
    jsonb_build_object('status','approved'),
    jsonb_build_object('status','rejected','amount',_p.amount,'kind',_p.kind,'user_id',_p.user_id,'withdrawal_reopened',_wid));
  RETURN jsonb_build_object('ok', true);
END $$;

CREATE OR REPLACE FUNCTION public.reverse_withdrawal_approval(_withdrawal_id uuid, _reason text, _paid_externally boolean, _admin_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _w public.withdrawals%ROWTYPE;
  _r text := coalesce(nullif(btrim(_reason), ''), 'Approval reversed by admin');
BEGIN
  IF _admin_id IS NULL OR NOT public.has_role(_admin_id, 'admin') THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  SELECT * INTO _w FROM public.withdrawals WHERE id = _withdrawal_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal not found'; END IF;
  IF _w.status NOT IN ('approved','completed') THEN RAISE EXCEPTION 'Only successful withdrawals can be reversed'; END IF;

  UPDATE public.withdrawals SET status = 'rejected', reviewed_by = _admin_id,
    admin_note = CASE WHEN _paid_externally THEN 'REVERSED — already paid to bank; needs balance adjustment. ' || _r ELSE _r END
  WHERE id = _withdrawal_id;

  UPDATE public.transactions SET status = 'rejected' WHERE type = 'withdrawal' AND metadata->>'withdrawal_id' = _w.id::text AND status = 'completed';

  IF NOT _paid_externally THEN
    UPDATE public.wallets SET
      available_balance = available_balance + _w.amount,
      withdrawable_balance = withdrawable_balance + _w.amount
    WHERE user_id = _w.user_id;
    INSERT INTO public.transactions (user_id, reference, type, description, amount, status, metadata)
    VALUES (_w.user_id, 'REV-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)), 'adjustment',
      'Withdrawal reversed — amount returned', _w.amount, 'completed', jsonb_build_object('withdrawal_id', _w.id, 'reversal', true));
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (_w.user_id, 'Withdrawal rejected', 'Your withdrawal ' || _w.reference || ' was rejected and the amount returned to your balance. Reason: ' || _r, 'warning');
  ELSE
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (_w.user_id, 'Withdrawal status updated', 'Your withdrawal ' || _w.reference || ' was marked rejected. Reason: ' || _r, 'warning');
  END IF;

  INSERT INTO public.audit_logs (admin_id, action, target, reason, previous_value, new_value)
  VALUES (_admin_id, CASE WHEN _paid_externally THEN 'withdrawal_reversed_paid_externally' ELSE 'withdrawal_reversed_refunded' END,
    _w.id::text, _r, jsonb_build_object('status', _w.status),
    jsonb_build_object('status','rejected','amount',_w.amount,'user_id',_w.user_id,'refunded', NOT _paid_externally));
  RETURN jsonb_build_object('ok', true, 'refunded', NOT _paid_externally);
END $$;

REVOKE ALL ON FUNCTION public.reverse_payment_approval(uuid, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reverse_withdrawal_approval(uuid, text, boolean, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reverse_payment_approval(uuid, text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.reverse_withdrawal_approval(uuid, text, boolean, uuid) TO service_role;