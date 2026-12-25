create extension if not exists btree_gist with schema extensions;
set search_path = public, extensions;
create table public.workspace_members (
 workspace_id uuid not null references public.workspaces,
 user_id uuid not null references auth.users,
 role text not null check(role in ('manager','accountant','cleaner')),
 primary key(workspace_id,user_id)
);
alter table public.workspace_members enable row level security;
revoke all on public.workspace_members from anon, authenticated;
grant select on public.workspace_members to authenticated;
create policy own_membership on public.workspace_members for select using(user_id=auth.uid());
create policy member_workspace on public.workspaces for select using(
 exists(select 1 from public.workspace_members m where m.workspace_id=id and m.user_id=auth.uid()));
create function public.stay_role(w uuid) returns text language sql stable security invoker set search_path='' as $$
 select case when exists(select 1 from public.workspaces where id=w and owner_id=auth.uid()) then 'owner'
 else (select role from public.workspace_members where workspace_id=w and user_id=auth.uid()) end
$$;
create table public.stay_properties (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces,
 name text not null check(length(trim(name))>0), unique(workspace_id,id)
);
create table public.stay_units (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null, property_id uuid not null,
 name text not null check(length(trim(name))>0),unique(workspace_id,id),
 foreign key(workspace_id,property_id) references public.stay_properties(workspace_id,id)
);
create table public.stay_bookings (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null, unit_id uuid not null,
 guest text not null check(length(trim(guest))>0), arrival date not null, departure date not null,
 nightly_cents integer not null check(nightly_cents>=0), cancelled boolean not null default false,
 foreign key(workspace_id,unit_id) references public.stay_units(workspace_id,id),
 check(departure>arrival),exclude using gist(unit_id with =, daterange(arrival,departure,'[)') with &&) where(not cancelled)
);
create table public.stay_movements (
 id uuid primary key default gen_random_uuid(), workspace_id uuid not null references public.workspaces,
 description text not null, day date not null, cents integer not null check(cents<>0)
);
create table public.stay_preferences (
 workspace_id uuid primary key references public.workspaces, business_label text not null
);
create table public.stay_billing (
 workspace_id uuid primary key references public.workspaces, customer text unique not null,
 subscription text unique, status text, paid_until timestamptz, price_id text, monthly_cents integer not null default 0
);
alter table public.stay_billing enable row level security;
revoke all on public.stay_billing from anon, authenticated;
grant select on public.stay_billing to authenticated;
create policy owner_billing on public.stay_billing for select using(public.stay_role(workspace_id)='owner');
create function public.stay_can_write(w uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.workspaces where id=w and trial_end>now())
 or exists(select 1 from public.stay_billing where workspace_id=w and paid_until>now() and status='active')
$$;
do $$
declare t text;
begin
 foreach t in array array['stay_properties','stay_units','stay_bookings','stay_movements','stay_preferences'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  execute format('create policy readable on public.%I for select using(public.stay_role(workspace_id) in (''owner'',''manager'',''accountant''))',t);
  execute format('create policy editable on public.%I for all using(public.stay_role(workspace_id) in (''owner'',''manager'') and public.stay_can_write(workspace_id)) with check(public.stay_role(workspace_id) in (''owner'',''manager'') and public.stay_can_write(workspace_id))',t);
 end loop;
end $$;
create table public.stay_admins(user_id uuid primary key references auth.users);
alter table public.stay_admins enable row level security;
revoke all on public.stay_admins from anon, authenticated;
create function public.stay_admin_stats() returns jsonb language plpgsql security definer set search_path='' as $$
declare r jsonb;
begin
 if not exists(select 1 from public.stay_admins where user_id=auth.uid()) then raise insufficient_privilege; end if;
 select jsonb_build_object('customers',(select count(*) from public.workspaces),'trials',(select count(*) from public.workspaces w where trial_end>now() and not exists(select 1 from public.stay_billing b where b.workspace_id=w.id and paid_until>now())),
 'active',count(*) filter(where status='active' and paid_until>now()),'mrr',coalesce(sum(monthly_cents) filter(where status='active' and paid_until>now()),0),
 'cancelled',count(*) filter(where status='canceled'),'failed',count(*) filter(where status='past_due')) into r from public.stay_billing;
 return r;
end $$;
revoke all on function public.stay_admin_stats() from public;
grant execute on function public.stay_admin_stats() to authenticated;
