insert into public.user_roles (user_id, role)
select id, 'admin'::app_role from auth.users where email = 'redpay313@gmail.com'
on conflict (user_id, role) do nothing;

insert into public.admin_users (user_id, access_level)
select id, 'admin'::app_role from auth.users where email = 'redpay313@gmail.com'
on conflict do nothing;