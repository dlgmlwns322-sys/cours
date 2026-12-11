drop policy if exists "allow all" on public.app_data;
alter table public.app_data enable row level security;
revoke all on public.app_data from anon, authenticated;
