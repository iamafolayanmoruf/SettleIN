alter table public.admin_staff add column if not exists permissions text[];
alter table public.admin_staff add column if not exists sessions_ended_at timestamptz;

create table if not exists public.admin_roles (
  id text primary key,
  label text not null,
  description text not null default '',
  built_in boolean not null default false,
  permissions text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_roles enable row level security;

drop policy if exists "Admins read roles" on public.admin_roles;
create policy "Admins read roles" on public.admin_roles
  for select to authenticated
  using (public.is_dashboard_admin());

drop policy if exists "Super admins write roles" on public.admin_roles;
create policy "Super admins write roles" on public.admin_roles
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

grant select on public.admin_roles to authenticated;
grant all on public.admin_roles to service_role;

insert into public.admin_roles (id, label, description, built_in, permissions) values
  ('super', 'Super Admin', 'Unrestricted access to the whole platform.', true, array['*']),
  ('operations', 'Operations Admin', 'Users, partners, airport pickup, and day-to-day operations.', true, array['users.view','users.edit','users.suspend','partners.view','partners.approve','partners.assign_drivers','pickup.view','pickup.assign','pickup.reassign','pickup.cancel','pickup.tracking','pickup.locations','support.view','support.reply','reports.view']),
  ('support', 'Customer Support Admin', 'Tickets, member messages, and support follow-up.', true, array['users.view','messages.send','support.view','support.reply','support.close','reports.view']),
  ('finance', 'Finance Admin', 'Payments, refunds, revenue, payouts, and financial reports.', true, array['payments.view','payments.refund','payments.revenue','payments.payouts','payments.export','reports.view','reports.export','reports.analytics']),
  ('partners', 'Partner Management Admin', 'Partner applications, verification, badges, and driver assignment.', true, array['partners.view','partners.approve','partners.assign_drivers','partners.suspend','partners.ban','partners.verify','partners.badge','pickup.view','pickup.assign','pickup.reassign','users.view']),
  ('content', 'Content Admin', 'Guides, SettlingAI, and published content.', true, array['content.view','content.edit','assistant.view','assistant.edit']),
  ('marketing', 'Marketing Admin', 'Announcements, broadcasts, and marketing analytics.', true, array['messages.send','messages.announce','messages.broadcast','reports.analytics','content.view'])
on conflict (id) do update set
  label = excluded.label,
  description = excluded.description,
  built_in = true,
  permissions = excluded.permissions,
  updated_at = now();
