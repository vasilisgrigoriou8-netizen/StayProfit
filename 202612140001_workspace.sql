create table public.workspaces (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null unique references auth.users(id),
 name text not null check(length(trim(name)) between 1 and 150),
 trial_end timestamptz not null default now() + interval '14 days'
);
alter table public.workspaces enable row level security;
revoke all on public.workspaces from anon, authenticated;
grant select on public.workspaces to authenticated;
grant insert (name, owner_id) on public.workspaces to authenticated;
create policy owner_reads on public.workspaces for select to authenticated using (owner_id = auth.uid());
create policy owner_starts on public.workspaces for insert to authenticated with check (owner_id = auth.uid());
