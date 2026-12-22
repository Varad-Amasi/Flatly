-- One statement, one MVCC snapshot. Existing table policies apply to the caller.
create function public.household_ledger(s uuid)
returns table(expenses public.expenses[], shares public.expense_shares[], payments public.settlements[])
language sql stable security invoker set search_path='' as $$
 select
  array(select e from public.expenses e where e.space_id=s order by incurred desc, created_at desc, id),
  array(select h from public.expense_shares h where h.space_id=s order by expense_id, member),
  array(select p from public.settlements p where p.space_id=s order by created_at desc, id)
 where private.belongs(s)
$$;
revoke all on function public.household_ledger from public,anon;
grant execute on function public.household_ledger to authenticated;

-- Allow one independent link per flatmate. Explicit revocation still cancels all outstanding links.
create or replace function public.issue_invite(s uuid) returns text language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); code text:=encode(extensions.gen_random_bytes(32),'hex');
begin
 if actor is null then raise exception 'Sign in again'; end if;
 if not private.belongs(s,true) then raise exception 'Only owners can manage invitations'; end if;
 perform 1 from public.spaces where id=s for update;
 insert into public.invitations(space_id,digest) values(s,extensions.digest(code,'sha256'));
 return code;
end $$;

-- All invitation operations lock the household before locking invitation rows.
create or replace function public.join_space(code text) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); i public.invitations;
begin
 if actor is null then raise exception 'Sign in again'; end if;
 perform 1 from public.spaces where id=(
   select space_id from public.invitations where digest=extensions.digest(code,'sha256')
 ) for update;
 select * into i from public.invitations where digest=extensions.digest(code,'sha256') for update;
 if not found or i.revoked_at is not null then raise exception 'Invalid or revoked invitation';
 elsif i.redeemed_at is not null then raise exception 'Invitation already used';
 elsif i.expires_at<=clock_timestamp() then raise exception 'Invitation expired';
 elsif private.belongs(i.space_id) then raise exception 'Already a member'; end if;
 insert into public.memberships(space_id,user_id) values(i.space_id,actor);
 update public.invitations set redeemed_at=now() where id=i.id;
 return i.space_id;
end $$;

-- A retry may return an existing receipt only if it represents the same operation.
create or replace function public.post_expense(s uuid,req uuid,label text,total bigint,paid_by uuid,mode text,day date,parts jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); saved uuid; n int; item record;
begin
 if actor is null then raise exception 'Sign in again'; end if;
 if not private.belongs(s) then raise exception 'Space unavailable'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||req::text,1));
 select id into saved from public.expenses where created_by=actor and request_id=req;
 if found then
   if not exists (
     select 1 from public.expenses e where e.id=saved
     and (e.space_id,e.amount_paise,e.description,e.payer,e.split_mode,e.incurred)
         = (s,total,trim(label),paid_by,mode,day)
     and (select array_agg(member order by member) from public.expense_shares where expense_id=saved)
         = (select array_agg(person order by person) from jsonb_to_recordset(parts) as p(person uuid))
     and (mode='equal' or
        (select array_agg(share_paise::numeric order by member) from public.expense_shares where expense_id=saved)
        = (select array_agg(paise order by person) from jsonb_to_recordset(parts) as p(person uuid,paise numeric)))
   ) then
     raise exception 'An earlier expense was saved with different details. Check expense history before entering another.';
   end if;
   return saved;
 end if;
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

create or replace function public.record_payment(s uuid,req uuid,payee uuid,total bigint) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); saved uuid; debt numeric;
begin
 if actor is null then raise exception 'Sign in again'; end if;
 if not private.belongs(s) then raise exception 'Space unavailable'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text||req::text,1));
 select id into saved from public.settlements where created_by=actor and request_id=req;
 if found then
   if not exists (
     select 1 from public.settlements where id=saved and space_id=s and recipient=payee and amount_paise=total
   ) then
     raise exception 'An earlier payment was saved with different details. Check repayments before entering another.';
   end if;
   return saved;
 end if;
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
