CREATE OR REPLACE FUNCTION public.is_account_active(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'admin')
      OR coalesce((SELECT account_status FROM public.profiles WHERE id = _user_id), 'active') = 'active'
$$;

CREATE OR REPLACE FUNCTION public.account_status_for_email(_email text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.account_status FROM auth.users u JOIN public.profiles p ON p.id = u.id
  WHERE lower(u.email) = lower(btrim(_email)) AND p.account_status IN ('suspended','banned') LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.account_status_for_email(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.account_status_for_email(text) TO service_role;

-- Members cannot change their own account status.
CREATE OR REPLACE FUNCTION public.protect_profile_currency()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if auth.uid() is not null and not public.has_role(auth.uid(), 'admin') then
    if new.currency is distinct from old.currency then new.currency := old.currency; end if;
    if new.dial_code is distinct from old.dial_code then new.dial_code := old.dial_code; end if;
    if new.account_status is distinct from old.account_status then new.account_status := old.account_status; end if;
  end if;
  return new;
end;
$$;

-- Suspended/banned members lose access to all private data immediately, even with a still-valid session.
CREATE POLICY "Active accounts only" ON public.wallets AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_account_active(auth.uid())) WITH CHECK (public.is_account_active(auth.uid()));
CREATE POLICY "Active accounts only" ON public.transactions AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_account_active(auth.uid())) WITH CHECK (public.is_account_active(auth.uid()));
CREATE POLICY "Active accounts only" ON public.payments AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_account_active(auth.uid())) WITH CHECK (public.is_account_active(auth.uid()));
CREATE POLICY "Active accounts only" ON public.withdrawals AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_account_active(auth.uid())) WITH CHECK (public.is_account_active(auth.uid()));
CREATE POLICY "Active accounts only" ON public.receipts AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_account_active(auth.uid())) WITH CHECK (public.is_account_active(auth.uid()));
CREATE POLICY "Active accounts only" ON public.deposits AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_account_active(auth.uid())) WITH CHECK (public.is_account_active(auth.uid()));
CREATE POLICY "Active accounts only" ON public.notifications AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_account_active(auth.uid())) WITH CHECK (public.is_account_active(auth.uid()));
CREATE POLICY "Active accounts only" ON public.chat_messages AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_account_active(auth.uid())) WITH CHECK (public.is_account_active(auth.uid()));
CREATE POLICY "Active accounts only" ON public.withdrawal_codes AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_account_active(auth.uid())) WITH CHECK (public.is_account_active(auth.uid()));
CREATE POLICY "Active accounts only" ON public.balance_adjustments AS RESTRICTIVE FOR ALL TO authenticated USING (public.is_account_active(auth.uid())) WITH CHECK (public.is_account_active(auth.uid()));