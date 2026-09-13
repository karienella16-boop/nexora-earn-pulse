REVOKE EXECUTE ON FUNCTION public.review_payment_atomically(uuid, text, text, uuid) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.debit_wallet_for_withdrawal(uuid, numeric) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.refund_wallet_withdrawal(uuid, numeric) FROM anon, authenticated;