create schema if not exists private;

create or replace function private.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke all on function private.has_role(uuid, public.app_role) from public, anon, authenticated;
grant execute on function private.has_role(uuid, public.app_role) to service_role;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke all on function public.has_role(uuid, public.app_role) from public, anon, authenticated;
revoke execute on function public.has_role(uuid, public.app_role) from service_role;

alter policy "Admins can view admin access" on public.admin_users using ((user_id = auth.uid()) or private.has_role(auth.uid(), 'admin'));
alter policy "Admins can view audit logs" on public.audit_logs using (private.has_role(auth.uid(), 'admin'));
alter policy "Users can view their deposits" on public.deposits using ((user_id = auth.uid()) or private.has_role(auth.uid(), 'admin'));
alter policy "Users can view active Nexora Code config" on public.nexora_codes using ((active = true) or private.has_role(auth.uid(), 'admin'));
alter policy "Users can view and update their notifications" on public.notifications using ((user_id = auth.uid()) or private.has_role(auth.uid(), 'admin'));
alter policy "Users can view active payment methods" on public.payment_methods using ((active = true) or private.has_role(auth.uid(), 'admin'));
alter policy "Users can view their reward spins" on public.reward_spins using ((user_id = auth.uid()) or private.has_role(auth.uid(), 'admin'));
alter policy "Users can view their reward transactions" on public.reward_transactions using ((user_id = auth.uid()) or private.has_role(auth.uid(), 'admin'));
alter policy "Users can manage their support tickets" on public.support_tickets using ((user_id = auth.uid()) or private.has_role(auth.uid(), 'admin')) with check ((user_id = auth.uid()) or private.has_role(auth.uid(), 'admin'));
alter policy "Users can view their transactions" on public.transactions using ((user_id = auth.uid()) or private.has_role(auth.uid(), 'admin'));
alter policy "Users can view their withdrawals" on public.withdrawals using ((user_id = auth.uid()) or private.has_role(auth.uid(), 'admin'));