-- Hardening from the Supabase security advisor.

-- Pin search_path so the trigger function can't be hijacked by objects in other schemas.
alter function public.set_updated_at() set search_path = '';

-- handle_new_user only runs as the auth.users trigger; it must not be callable via /rpc.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
