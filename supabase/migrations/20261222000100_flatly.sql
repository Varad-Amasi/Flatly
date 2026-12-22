create extension if not exists pgcrypto with schema extensions;
create schema private;
create table public.profiles(id uuid primary key references auth.users, created_at timestamptz not null default now(), display_name text not null check(length(trim(display_name)) between 1 and 100),avatar text);
create function private.signup() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name) values(new.id,left(coalesce(nullif(trim(new.raw_user_meta_data->>'name'),''),'Flatmate'),100));
 return new;
end $$;
create trigger signup after insert on auth.users for each row execute function private.signup();
create table public.spaces(id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), name text not null check(length(trim(name)) between 1 and 100),creator uuid not null references public.profiles,timezone text not null default 'Asia/Kolkata');
create index on public.spaces(creator);
create table public.memberships(id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), space_id uuid not null references public.spaces,user_id uuid not null references public.profiles, role text not null default 'member' check(role in ('member','owner')),joined_at timestamptz not null default now(),unique(space_id,user_id));
create index on public.memberships(user_id);
create table public.invitations(id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), space_id uuid not null references public.spaces,digest bytea unique not null,expires_at timestamptz not null default now()+interval '48 hours',revoked_at timestamptz,redeemed_at timestamptz);
create index on public.invitations(space_id);
create table public.expenses(id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), space_id uuid not null references public.spaces, created_by uuid not null default auth.uid(), foreign key(space_id,created_by) references public.memberships(space_id,user_id), request_id uuid not null, unique(created_by,request_id), amount_paise bigint not null check(amount_paise between 1 and 999999999999),description text not null check(trim(description)<>''),payer uuid not null,foreign key(space_id,payer) references public.memberships(space_id,user_id),split_mode text not null check(split_mode in ('equal','custom')),incurred date not null,unique(space_id,id));
create index on public.expenses(space_id,incurred);
create index on public.expenses(space_id,payer);
create table public.expense_shares(id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), space_id uuid not null references public.spaces,expense_id uuid not null,foreign key(space_id,expense_id) references public.expenses(space_id,id),member uuid not null,foreign key(space_id,member) references public.memberships(space_id,user_id),share_paise bigint not null check(share_paise>=0),unique(expense_id,member));
create index on public.expense_shares(space_id,member);
create table public.settlements(id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), space_id uuid not null references public.spaces, created_by uuid not null default auth.uid(), foreign key(space_id,created_by) references public.memberships(space_id,user_id), request_id uuid not null, unique(created_by,request_id), amount_paise bigint not null check(amount_paise between 1 and 999999999999),sender uuid not null,recipient uuid not null,check(sender<>recipient),foreign key(space_id,sender) references public.memberships(space_id,user_id),foreign key(space_id,recipient) references public.memberships(space_id,user_id));
create index on public.settlements(space_id,sender);
create index on public.settlements(space_id,recipient);

create function private.belongs(s uuid,own boolean default false) returns boolean language sql stable security definer set search_path='' as $$
select exists(select from public.memberships where space_id=s and user_id=auth.uid() and (not own or role='owner'))
$$;
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public,anon;
grant execute on function private.belongs to authenticated;
create table public.chores(id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), space_id uuid not null references public.spaces,created_by uuid not null default auth.uid(), foreign key(space_id,created_by) references public.memberships(space_id,user_id),title text not null check(trim(title)<>''),due_date date not null,assignee uuid not null,foreign key(space_id,assignee) references public.memberships(space_id,user_id),done boolean not null default false,completed_at timestamptz,completed_by uuid,foreign key(space_id,completed_by) references public.memberships(space_id,user_id),version int not null default 1);
create index on public.chores(space_id,due_date);
create index on public.chores(space_id,assignee);
create index on public.chores(space_id,completed_by);
create index on public.chores(space_id,created_by);
create function private.stamp_chores() returns trigger language plpgsql set search_path='' as $$
begin
 new.version=old.version+1;
 if new.done<>old.done then
 new.completed_by=case when new.done then auth.uid() end;
 new.completed_at=case when new.done then now() end;
 end if;
 return new;
end $$;
create trigger stamp before update on public.chores for each row execute function private.stamp_chores();
create policy insert_member on public.chores for insert to authenticated with check(private.belongs(space_id) and created_by=auth.uid());
create policy update_member on public.chores for update to authenticated using(private.belongs(space_id)) with check(private.belongs(space_id));
create table public.grocery_items(id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(), space_id uuid not null references public.spaces,created_by uuid not null default auth.uid(), foreign key(space_id,created_by) references public.memberships(space_id,user_id),name text not null check(trim(name)<>''),quantity text,assignee uuid ,foreign key(space_id,assignee) references public.memberships(space_id,user_id),done boolean not null default false,purchased_at timestamptz,purchased_by uuid,foreign key(space_id,purchased_by) references public.memberships(space_id,user_id),version int not null default 1);
create index on public.grocery_items(space_id,purchased_at);
create index on public.grocery_items(space_id,assignee);
create index on public.grocery_items(space_id,purchased_by);
create index on public.grocery_items(space_id,created_by);
create function private.stamp_grocery_items() returns trigger language plpgsql set search_path='' as $$
begin
 new.version=old.version+1;
 if new.done<>old.done then
 new.purchased_by=case when new.done then auth.uid() end;
 new.purchased_at=case when new.done then now() end;
 end if;
 return new;
end $$;
create trigger stamp before update on public.grocery_items for each row execute function private.stamp_grocery_items();
create policy insert_member on public.grocery_items for insert to authenticated with check(private.belongs(space_id) and created_by=auth.uid());
create policy update_member on public.grocery_items for update to authenticated using(private.belongs(space_id)) with check(private.belongs(space_id));
alter table public.spaces enable row level security;
revoke all on public.spaces from authenticated,anon,public;
grant select on public.spaces to authenticated;
create policy read on public.spaces for select to authenticated using(private.belongs(id));
alter table public.profiles enable row level security;
revoke all on public.profiles from authenticated,anon,public;
grant select on public.profiles to authenticated;
create policy read on public.profiles for select to authenticated using(id=auth.uid() or exists(select from public.memberships m where m.user_id=profiles.id and private.belongs(m.space_id)));
alter table public.memberships enable row level security;
revoke all on public.memberships from authenticated,anon,public;
grant select on public.memberships to authenticated;
create policy read on public.memberships for select to authenticated using(private.belongs(space_id));
alter table public.invitations enable row level security;
revoke all on public.invitations from authenticated,anon,public;

alter table public.expenses enable row level security;
revoke all on public.expenses from authenticated,anon,public;
grant select on public.expenses to authenticated;
create policy read on public.expenses for select to authenticated using(private.belongs(space_id));
alter table public.expense_shares enable row level security;
revoke all on public.expense_shares from authenticated,anon,public;
grant select on public.expense_shares to authenticated;
create policy read on public.expense_shares for select to authenticated using(private.belongs(space_id));
alter table public.settlements enable row level security;
revoke all on public.settlements from authenticated,anon,public;
grant select on public.settlements to authenticated;
create policy read on public.settlements for select to authenticated using(private.belongs(space_id));
alter table public.chores enable row level security;
revoke all on public.chores from authenticated,anon,public;
grant select on public.chores to authenticated;
create policy read on public.chores for select to authenticated using(private.belongs(space_id));
alter table public.grocery_items enable row level security;
revoke all on public.grocery_items from authenticated,anon,public;
grant select on public.grocery_items to authenticated;
create policy read on public.grocery_items for select to authenticated using(private.belongs(space_id));
grant insert(space_id,title,assignee,due_date),update(title,assignee,due_date,done) on public.chores to authenticated;
grant insert(space_id,name,quantity,assignee),update(name,quantity,assignee,done) on public.grocery_items to authenticated;
grant update(display_name,avatar) on public.profiles to authenticated;
create policy edit on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
alter publication supabase_realtime add table public.memberships,public.chores,public.grocery_items,public.expenses,public.expense_shares,public.settlements,public.profiles;

create function public.create_space(label text) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); s uuid;
begin
 if actor is null then raise exception 'Sign in again'; end if;
 insert into public.spaces(name,creator) values(trim(label),actor) returning id into s;
 insert into public.memberships(space_id,user_id,role) values(s,actor,'owner');
 return s;
end $$;
revoke all on function public.create_space from public,anon;
grant execute on function public.create_space to authenticated;

create function public.issue_invite(s uuid) returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); code text:=encode(extensions.gen_random_bytes(32),'hex');
begin
 if actor is null then raise exception 'Sign in again'; end if;
 if not private.belongs(s,true) then raise exception 'Only owners can manage invitations'; end if;
 perform 1 from public.spaces where id=s for update;
 update public.invitations set revoked_at=now() where space_id=s and revoked_at is null and redeemed_at is null;
 insert into public.invitations(space_id,digest) values(s,extensions.digest(code,'sha256'));
 return code;
end $$;
revoke all on function public.issue_invite from public,anon;
grant execute on function public.issue_invite to authenticated;

create function public.revoke_invite(s uuid) returns void language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); 
begin
 if actor is null then raise exception 'Sign in again'; end if;
 if not private.belongs(s,true) then raise exception 'Only owners can manage invitations'; end if;
 perform 1 from public.spaces where id=s for update;
 update public.invitations set revoked_at=now() where space_id=s and revoked_at is null and redeemed_at is null;
end $$;
revoke all on function public.revoke_invite from public,anon;
grant execute on function public.revoke_invite to authenticated;

create function public.join_space(code text) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); i public.invitations;
begin
 if actor is null then raise exception 'Sign in again'; end if;
 select * into i from public.invitations where digest=extensions.digest(code,'sha256') for update;
 if not found or i.revoked_at is not null then raise exception 'Invalid or revoked invitation';
 elsif i.redeemed_at is not null then raise exception 'Invitation already used';
 elsif i.expires_at<=clock_timestamp() then raise exception 'Invitation expired';
 elsif private.belongs(i.space_id) then raise exception 'Already a member'; end if;
 insert into public.memberships(space_id,user_id) values(i.space_id,actor);
 update public.invitations set redeemed_at=now() where id=i.id;
 return i.space_id;
end $$;
revoke all on function public.join_space from public,anon;
grant execute on function public.join_space to authenticated;

create function private.lock_pair(s uuid,a uuid,b uuid) returns void language sql set search_path='' as $$
 select pg_advisory_xact_lock(hashtextextended(s::text||least(a,b)::text||greatest(a,b)::text,0))
$$;
revoke all on function private.lock_pair from public,anon,authenticated;

create function public.post_expense(s uuid,req uuid,label text,total bigint,paid_by uuid,mode text,day date,parts jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); saved uuid; n int; item record;
begin
 if actor is null then raise exception 'Sign in again'; end if;
 if not private.belongs(s) then raise exception 'Space unavailable'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||req::text,1));
 select id into saved from public.expenses where created_by=actor and request_id=req;
 if found then return saved; end if;
 if total<=0 or jsonb_array_length(parts) is null or jsonb_array_length(parts)=0 then raise exception 'Amount and participants required'; end if;
 n=jsonb_array_length(parts);
 for item in select * from jsonb_to_recordset(parts) as x(person uuid,paise numeric) order by person loop
   if item.person<>paid_by then perform private.lock_pair(s,item.person,paid_by); end if;
   if mode='custom' and (item.paise is null or item.paise<0 or trunc(item.paise)<>item.paise) then raise exception 'Invalid share'; end if;
 end loop;
 insert into public.expenses(space_id,created_by,request_id,description,amount_paise,payer,split_mode,incurred)
 values(s,actor,req,trim(label),total,paid_by,mode,day) returning id into saved;
 insert into public.expense_shares(space_id,expense_id,member,share_paise)
 select s,saved,person,case when mode='custom' then paise::bigint else total/n+case when row_number() over(order by person)<=total%n then 1 else 0 end end
 from jsonb_to_recordset(parts) as x(person uuid,paise numeric);
 if (select sum(share_paise) from public.expense_shares where expense_id=saved)<>total then raise exception 'Shares must match the total'; end if;
 return saved;
end $$;
revoke all on function public.post_expense from public,anon;
grant execute on function public.post_expense to authenticated;

create function public.record_payment(s uuid,req uuid,payee uuid,total bigint) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); saved uuid; debt numeric;
begin
 if actor is null then raise exception 'Sign in again'; end if;
 if not private.belongs(s) then raise exception 'Space unavailable'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||req::text,1));
 select id into saved from public.settlements where created_by=actor and request_id=req;
 if found then return saved; end if;
 if payee=actor or total<=0 then raise exception 'Invalid repayment'; end if;
 perform private.lock_pair(s,actor,payee);
 select coalesce(sum(delta),0) into debt from (
 select case when h.member=actor then h.share_paise else -h.share_paise end delta
 from public.expenses e join public.expense_shares h on e.id=h.expense_id
 where e.space_id=s and ((h.member=actor and e.payer=payee) or (h.member=payee and e.payer=actor))
 union all
 select case when sender=actor then -amount_paise else amount_paise end from public.settlements
 where space_id=s and ((sender=actor and recipient=payee) or (sender=payee and recipient=actor))) ledger;
 if total>debt then raise exception 'Balance changed. Payment exceeds outstanding debt'; end if;
 insert into public.settlements(space_id,created_by,request_id,sender,recipient,amount_paise)
 values(s,actor,req,actor,payee,total) returning id into saved;
 return saved;
end $$;
revoke all on function public.record_payment from public,anon;
grant execute on function public.record_payment to authenticated;
