create type public.app_role as enum ('admin', 'moderator', 'user');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null default '',
  last_name text not null default '',
  phone text,
  country text,
  avatar_url text,
  account_status text not null default 'active' check (account_status in ('active','suspended','verification_required')),
  email_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Users can view their profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "Users can create their profile" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "Users can update their profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null default 'user',
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users can view their roles" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

grant execute on function public.has_role(uuid, public.app_role) to authenticated;
grant execute on function public.has_role(uuid, public.app_role) to service_role;

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  currency text not null default 'NGN',
  available_balance numeric(14,2) not null default 0 check (available_balance >= 0),
  pending_balance numeric(14,2) not null default 0 check (pending_balance >= 0),
  promotional_balance numeric(14,2) not null default 0 check (promotional_balance >= 0),
  withdrawable_balance numeric(14,2) not null default 0 check (withdrawable_balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.wallets to authenticated;
grant all on public.wallets to service_role;
alter table public.wallets enable row level security;
create policy "Users can view their wallet" on public.wallets for select to authenticated using (user_id = auth.uid());

create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  bank_name text,
  account_name text,
  account_number text,
  currency text not null default 'NGN',
  minimum_deposit numeric(14,2) not null default 1000,
  maximum_deposit numeric(14,2) not null default 10000000,
  fee numeric(14,2) not null default 0,
  instructions text,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.payment_methods to authenticated;
grant all on public.payment_methods to service_role;
alter table public.payment_methods enable row level security;
create policy "Users can view active payment methods" on public.payment_methods for select to authenticated using (active = true or public.has_role(auth.uid(), 'admin'));

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reference text not null unique,
  type text not null check (type in ('welcome_credit','promotional_reward','deposit','withdrawal','adjustment','fee')),
  description text not null,
  amount numeric(14,2) not null,
  fee numeric(14,2) not null default 0,
  currency text not null default 'NGN',
  status text not null default 'pending' check (status in ('pending','processing','completed','rejected','failed')),
  provider_reference text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
grant select on public.transactions to authenticated;
grant all on public.transactions to service_role;
alter table public.transactions enable row level security;
create policy "Users can view their transactions" on public.transactions for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  payment_method_id uuid references public.payment_methods(id),
  amount numeric(14,2) not null check (amount > 0),
  fee numeric(14,2) not null default 0,
  total numeric(14,2) not null check (total > 0),
  payment_reference text not null,
  payment_date date,
  receipt_path text,
  status text not null default 'pending' check (status in ('pending','under_review','completed','rejected')),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert on public.deposits to authenticated;
grant all on public.deposits to service_role;
alter table public.deposits enable row level security;
create policy "Users can view their deposits" on public.deposits for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Users can submit their deposits" on public.deposits for insert to authenticated with check (user_id = auth.uid());

create table public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reference text not null unique,
  amount numeric(14,2) not null check (amount > 0),
  fee numeric(14,2) not null default 0,
  net_amount numeric(14,2) not null check (net_amount > 0),
  currency text not null default 'NGN',
  method text not null default 'bank_account',
  bank_name text not null,
  account_name text not null,
  account_number_last4 text not null,
  status text not null default 'pending' check (status in ('pending','processing','completed','rejected')),
  provider_reference text,
  reviewed_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert on public.withdrawals to authenticated;
grant all on public.withdrawals to service_role;
alter table public.withdrawals enable row level security;
create policy "Users can view their withdrawals" on public.withdrawals for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Users can submit withdrawals" on public.withdrawals for insert to authenticated with check (user_id = auth.uid());

create table public.reward_spins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  idempotency_key text not null unique,
  reward_amount numeric(14,2) not null default 0,
  status text not null default 'created' check (status in ('created','accepted','credited','expired')),
  spun_at timestamptz not null default now(),
  accepted_at timestamptz,
  credited_transaction_id uuid references public.transactions(id)
);
grant select on public.reward_spins to authenticated;
grant all on public.reward_spins to service_role;
alter table public.reward_spins enable row level security;
create policy "Users can view their reward spins" on public.reward_spins for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.reward_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reward_spin_id uuid not null unique references public.reward_spins(id),
  transaction_id uuid not null unique references public.transactions(id),
  amount numeric(14,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);
grant select on public.reward_transactions to authenticated;
grant all on public.reward_transactions to service_role;
alter table public.reward_transactions enable row level security;
create policy "Users can view their reward transactions" on public.reward_transactions for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'info',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
grant select, update on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Users can view and update their notifications" on public.notifications for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Users can mark their notifications read" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  admin_reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.support_tickets to authenticated;
grant all on public.support_tickets to service_role;
alter table public.support_tickets enable row level security;
create policy "Users can manage their support tickets" on public.support_tickets for all to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin')) with check (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  value jsonb not null,
  description text,
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.settings to authenticated;
grant all on public.settings to service_role;
alter table public.settings enable row level security;
create policy "Users can view public settings" on public.settings for select to authenticated using (key in ('withdrawal_threshold','withdrawal_processing_time','welcome_credit'));

create table public.nexora_codes (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Nexora Code',
  price numeric(14,2) not null default 0,
  active boolean not null default true,
  description text not null default 'An additional security credential used to authorize eligible withdrawals.',
  expires_at timestamptz,
  maximum_uses integer,
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.nexora_codes to authenticated;
grant all on public.nexora_codes to service_role;
alter table public.nexora_codes enable row level security;
create policy "Users can view active Nexora Code config" on public.nexora_codes for select to authenticated using (active = true or public.has_role(auth.uid(), 'admin'));

create table public.admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  access_level public.app_role not null default 'admin',
  created_at timestamptz not null default now()
);
grant select on public.admin_users to authenticated;
grant all on public.admin_users to service_role;
alter table public.admin_users enable row level security;
create policy "Admins can view admin access" on public.admin_users for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users(id),
  action text not null,
  previous_value jsonb,
  new_value jsonb,
  reason text,
  target text,
  created_at timestamptz not null default now()
);
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "Admins can view audit logs" on public.audit_logs for select to authenticated using (public.has_role(auth.uid(), 'admin'));

create or replace function public.update_updated_at_column()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end;
$$;

do $$ declare t text; begin foreach t in array array['profiles','wallets','payment_methods','deposits','withdrawals','support_tickets','settings','nexora_codes'] loop execute format('create trigger %I before update on public.%I for each row execute function public.update_updated_at_column()', 'update_' || t || '_updated_at', t); end loop; end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, first_name, email_verified) values (new.id, coalesce(new.raw_user_meta_data->>'first_name',''), new.email_confirmed_at is not null) on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict (user_id, role) do nothing;
  insert into public.wallets (user_id, available_balance, promotional_balance, withdrawable_balance) values (new.id, 3000, 3000, 0) on conflict (user_id) do nothing;
  insert into public.transactions (user_id, reference, type, description, amount, status, metadata) values (new.id, 'WELCOME-' || upper(substr(replace(new.id::text, '-', ''), 1, 10)), 'welcome_credit', 'Promotional welcome credit', 3000, 'completed', jsonb_build_object('promotional', true)) on conflict (reference) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

grant execute on function public.update_updated_at_column() to service_role;
grant execute on function public.handle_new_user() to service_role;

insert into public.settings (key, value, description) values
  ('withdrawal_threshold', '20000'::jsonb, 'Minimum eligible balance required before a withdrawal can be requested.'),
  ('withdrawal_processing_time', '"1-3 business days"'::jsonb, 'Configured withdrawal processing estimate.'),
  ('welcome_credit', '3000'::jsonb, 'Promotional credit shown in a new eligible account.')
on conflict (key) do nothing;

insert into public.nexora_codes (name, price, active, description)
select 'Nexora Code', 0, true, 'Your Nexora Code is an additional security credential used to authorize eligible withdrawals.'
where not exists (select 1 from public.nexora_codes);

insert into public.payment_methods (name, active, currency, minimum_deposit, maximum_deposit, fee, instructions)
select 'Bank Transfer', true, 'NGN', 1000, 10000000, 0, 'Use the configured bank details and include your payment reference.'
where not exists (select 1 from public.payment_methods);