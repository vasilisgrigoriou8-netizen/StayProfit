create table public.stay_cleanings (
 booking_id uuid primary key references public.stay_bookings on delete cascade,
 workspace_id uuid not null, unit_id uuid not null, due date not null, assignee uuid references auth.users,
 done boolean not null default false,
 foreign key(workspace_id,unit_id) references public.stay_units(workspace_id,id)
);
alter table public.stay_cleanings enable row level security;
revoke all on public.stay_cleanings from anon, authenticated;
grant select,update(done) on public.stay_cleanings to authenticated;
create policy task_read on public.stay_cleanings for select using (
 public.stay_role(workspace_id) in ('owner','manager') or
 (public.stay_role(workspace_id)='cleaner' and assignee=auth.uid()));
create policy task_finish on public.stay_cleanings for update using (
 public.stay_can_write(workspace_id) and (public.stay_role(workspace_id) in ('owner','manager') or
 (public.stay_role(workspace_id)='cleaner' and assignee=auth.uid())));
create function public.stay_sync_cleaning() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.cancelled then delete from public.stay_cleanings where booking_id=new.id;
 else insert into public.stay_cleanings(booking_id,workspace_id,unit_id,due)
 values(new.id,new.workspace_id,new.unit_id,new.departure)
 on conflict(booking_id) do update set due=excluded.due, unit_id=excluded.unit_id, workspace_id=excluded.workspace_id,
 done=case when stay_cleanings.due=excluded.due and stay_cleanings.unit_id=excluded.unit_id then stay_cleanings.done else false end;
 end if;
 return new;
end $$;
create trigger stay_cleaning after insert or update on public.stay_bookings for each row execute function public.stay_sync_cleaning();
insert into public.stay_cleanings(booking_id,workspace_id,unit_id,due)
select id,workspace_id,unit_id,departure from public.stay_bookings where not cancelled on conflict do nothing;
create table public.stay_stripe_events(id text primary key, received_at timestamptz not null default now());
alter table public.stay_stripe_events enable row level security;
revoke all on public.stay_stripe_events from authenticated,anon;
create table public.stay_checkout_attempts(workspace_id uuid primary key references public.workspaces,
 nonce uuid not null default gen_random_uuid(),price_id text not null, expires_at timestamptz not null);
alter table public.stay_checkout_attempts enable row level security;
revoke all on public.stay_checkout_attempts from authenticated,anon;
create function public.stay_checkout_nonce(w uuid,p text) returns uuid language plpgsql set search_path='' as $$
declare attempt public.stay_checkout_attempts;
begin
 insert into public.stay_checkout_attempts(workspace_id,price_id,expires_at) values(w,p,now()+interval '1 hour')
 on conflict(workspace_id) do update set nonce=gen_random_uuid(),price_id=p,expires_at=now()+interval '1 hour'
 where stay_checkout_attempts.expires_at<=now();
 select * into strict attempt from public.stay_checkout_attempts where workspace_id=w for update;
 if attempt.price_id<>p then raise exception 'Another checkout is open'; end if;
 return attempt.nonce;
end $$;
revoke all on function public.stay_checkout_nonce(uuid,text) from public,anon,authenticated;
grant execute on function public.stay_checkout_nonce(uuid,text) to service_role;
grant all on public.stay_checkout_attempts, public.stay_stripe_events, public.stay_billing to service_role;
