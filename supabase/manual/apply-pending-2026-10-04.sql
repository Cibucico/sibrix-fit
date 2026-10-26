
-- ---------------------------------------------------------------------------
-- 20261007000001_app_config: remote feature flags (camera form coach beta)
-- ---------------------------------------------------------------------------
-- Remote app configuration and feature flags (e.g. the camera form coach beta).
-- Readable by every signed-in user; only the service role / dashboard writes it.

create table public.app_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create trigger app_config_updated_at before update on public.app_config
  for each row execute function public.set_updated_at();

alter table public.app_config enable row level security;
create policy "config is readable by signed-in users" on public.app_config
  for select to authenticated using (true);

-- Camera form coach: beta, on by default; switch off here to disable it everywhere.
insert into public.app_config (key, value)
values ('form_coach', '{"enabled": true}')
on conflict (key) do nothing;

insert into supabase_migrations.schema_migrations (version, name) values ('20261007000001', 'app_config');

commit;
