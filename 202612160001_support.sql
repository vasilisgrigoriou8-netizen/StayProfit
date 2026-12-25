alter table public.workspaces add column created_at timestamptz;
alter table public.workspaces alter column created_at set default now();
create table public.stay_support (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces,
 subject text not null check(length(trim(subject)) between 1 and 120),
 message text not null check(length(trim(message)) between 1 and 3000),
 status text not null default 'open' check(status in ('open','closed')),
 reply text not null default '', created_at timestamptz not null default now()
);
alter table public.stay_support enable row level security;
revoke all on public.stay_support from authenticated,anon;
grant select,insert(workspace_id,subject,message),update(status,reply) on public.stay_support to authenticated;
create function public.stay_is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.stay_admins where user_id=auth.uid())
$$;
create policy ticket_read on public.stay_support for select using(public.stay_role(workspace_id) in ('owner','manager') or public.stay_is_admin());
create policy ticket_open on public.stay_support for insert with check(public.stay_role(workspace_id) in ('owner','manager'));
create policy ticket_answer on public.stay_support for update using(public.stay_is_admin()) with check(public.stay_is_admin());
create function public.stay_growth() returns table(month text, businesses bigint) language plpgsql stable security definer set search_path='' as $$
begin
 if not public.stay_is_admin() then raise insufficient_privilege; end if;
 return query select to_char(date_trunc('month',created_at at time zone 'UTC'),'YYYY-MM'),count(*) from public.workspaces where created_at is not null group by 1 order by 1;
end $$;
revoke all on function public.stay_growth() from public;
grant execute on function public.stay_growth() to authenticated;
