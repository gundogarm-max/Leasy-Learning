create type public.staff_role as enum ('super_admin','content_admin','sales_rep');
create type public.tenant_role as enum ('corporate_admin','regional_manager','property_manager','employee');
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) between 1 and 150), timezone text not null default 'America/New_York',
  status text not null default 'pending' check (status in ('pending','active','suspended','archived'))
);
create table public.properties (
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies,
  code text not null check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(code)<=64),
  name text not null check (length(trim(name)) between 1 and 150), active boolean not null default true,
  unique(company_id,id), unique(company_id,code)
);
create table public.memberships (
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies,
  user_id uuid not null references auth.users, active boolean not null default true,
  unique(company_id,id), unique(company_id,user_id)
);
create table public.tenant_grants (
  id uuid primary key default gen_random_uuid(), company_id uuid not null,
  membership_id uuid not null, property_id uuid, role public.tenant_role not null,
  foreign key(company_id,membership_id) references public.memberships(company_id,id),
  foreign key(company_id,property_id) references public.properties(company_id,id),
  check ((role='corporate_admin' and property_id is null) or
         (role='employee' or property_id is not null) and role<>'corporate_admin'),
  unique nulls not distinct(company_id,membership_id,property_id,role)
);
create table public.staff_grants (
  user_id uuid references auth.users, role public.staff_role, active boolean not null default true,
  primary key(user_id,role)
);
create table public.crm_accounts (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users,
  name text not null check (length(trim(name)) between 1 and 150),
  contact_email text not null check (length(contact_email)<=254 and contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$')
);
create table public.crm_opportunities (
  id uuid primary key default gen_random_uuid(), account_id uuid not null references public.crm_accounts,
  name text not null check(length(trim(name)) between 1 and 150), stage text not null default 'lead' check(stage in ('lead','qualified','won','lost')),
  company_id uuid unique references public.companies
);
create table public.crm_activities (
  id uuid primary key default gen_random_uuid(), opportunity_id uuid not null references public.crm_opportunities,
  actor_id uuid not null references auth.users, note text not null check(length(trim(note)) between 1 and 2000), created_at timestamptz not null default now()
);
create table public.invitations (
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies,
  property_id uuid, email text not null check (length(email)<=254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  role public.tenant_role not null,
  token_digest bytea not null unique, issued_by uuid not null references auth.users,
  expires_at timestamptz not null, status text not null default 'pending' check(status in ('pending','revoked','accepted')),
  foreign key(company_id,property_id) references public.properties(company_id,id),
  check ((role='corporate_admin' and property_id is null) or (role='employee' and property_id is not null))
);
create unique index pending_invite on public.invitations (company_id, email, role, property_id) nulls not distinct where status='pending';
create table public.support_grants (
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies,
  staff_id uuid not null references auth.users, approver_id uuid not null references auth.users,
  case_reference text not null check(length(trim(case_reference)) between 1 and 150), expires_at timestamptz not null, revoked_at timestamptz,
  check(staff_id <> approver_id)
);
create table public.audit_events (
  id bigint generated always as identity primary key, company_id uuid references public.companies,
  actor_id uuid references auth.users, action text not null, resource_id uuid,
  created_at timestamptz not null default now()
);
create table public.invitation_outbox (
  id uuid primary key default gen_random_uuid(), invitation_id uuid not null unique references public.invitations,
  status text not null default 'pending' check(status in ('pending','sent','cancelled','failed')),
  attempts integer not null default 0 check(attempts between 0 and 8),
  available_at timestamptz not null default now(), lease_until timestamptz,
  created_at timestamptz not null default now()
);
create index outbox_ready on public.invitation_outbox(available_at,created_at) where status='pending';
create index membership_user on public.memberships(user_id,active);
create index grant_property on public.tenant_grants(company_id,property_id,membership_id);
create index audit_company_time on public.audit_events(company_id,created_at desc);

create function public.is_staff(wanted public.staff_role) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce(auth.jwt()->>'aal'='aal2',false) and exists (
    select from public.staff_grants where user_id=auth.uid() and role=wanted and active)
$$;
create function public.company_access(cid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists (select from public.memberships m join public.companies c on c.id=m.company_id
    where c.id=cid and c.status='active' and m.user_id=auth.uid() and m.active)
$$;
create function public.has_grant(cid uuid, wanted public.tenant_role, pid uuid default null) returns boolean language sql stable security definer set search_path='' as $$
  select public.company_access(cid) and exists (
    select from public.tenant_grants g join public.memberships m on m.id=g.membership_id
    where g.company_id=cid and m.user_id=auth.uid() and g.role=wanted and g.property_id is not distinct from pid)
$$;
create function public.support_read(cid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select public.is_staff('super_admin') and exists (
    select from public.support_grants where company_id=cid and staff_id=auth.uid()
      and revoked_at is null and expires_at>now())
$$;
create function public.property_access(cid uuid,pid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select public.has_grant(cid,'corporate_admin') or public.has_grant(cid,'regional_manager',pid)
      or public.has_grant(cid,'property_manager',pid) or public.has_grant(cid,'employee',pid) or public.support_read(cid)
$$;
create function public.roster_access(cid uuid, mid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select public.has_grant(cid,'corporate_admin') or public.support_read(cid) or
    (public.company_access(cid) and exists (select from public.memberships where id=mid and company_id=cid and user_id=auth.uid())) or
    exists (select from public.tenant_grants g where g.company_id=cid and g.membership_id=mid
      and (public.has_grant(cid,'regional_manager',g.property_id) or public.has_grant(cid,'property_manager',g.property_id)))
$$;
create function public.crm_access(account uuid) returns boolean language sql stable security definer set search_path='' as $$
  select public.is_staff('super_admin') or (public.is_staff('sales_rep') and exists
    (select from public.crm_accounts where id=account and owner_id=auth.uid()))
$$;

do $$ declare rel text; begin
  foreach rel in array array['companies','properties','memberships','tenant_grants','staff_grants','crm_accounts',
    'crm_opportunities','crm_activities','invitations','support_grants','audit_events','invitation_outbox'] loop
    execute format('alter table public.%I enable row level security',rel);
    execute format('revoke all on public.%I from public, anon, authenticated',rel);
  end loop;
end $$;
grant select on public.companies, public.properties, public.memberships, public.tenant_grants,
  public.staff_grants, public.crm_accounts, public.crm_opportunities, public.crm_activities,
  public.support_grants, public.audit_events to authenticated;
grant select (id,company_id,property_id,email,role,expires_at,status) on public.invitations to authenticated;
create policy company_read on public.companies for select to authenticated using (public.company_access(id) or public.is_staff('super_admin'));
create policy property_read on public.properties for select to authenticated using (public.property_access(company_id,id));
create policy member_read on public.memberships for select to authenticated using (public.roster_access(company_id,id));
create policy grant_read on public.tenant_grants for select to authenticated using (
  public.has_grant(company_id,'corporate_admin') or public.support_read(company_id)
  or exists (select from public.memberships m where m.id=membership_id and m.user_id=auth.uid())
  or (property_id is not null and (public.has_grant(company_id,'regional_manager',property_id) or public.has_grant(company_id,'property_manager',property_id))));
create policy staff_read on public.staff_grants for select to authenticated using (user_id=auth.uid() or public.is_staff('super_admin'));
create policy account_read on public.crm_accounts for select to authenticated using (public.crm_access(id));
create policy opportunity_read on public.crm_opportunities for select to authenticated using (public.crm_access(account_id));
create policy activity_read on public.crm_activities for select to authenticated using (
  exists (select from public.crm_opportunities where id=opportunity_id));
create policy invite_read on public.invitations for select to authenticated using (
  public.has_grant(company_id,'corporate_admin') or
  (property_id is not null and public.has_grant(company_id,'property_manager',property_id)));
create policy support_grant_read on public.support_grants for select to authenticated using (public.is_staff('super_admin'));
create policy audit_read on public.audit_events for select to authenticated using (
  (company_id is null and public.is_staff('super_admin')) or public.has_grant(company_id,'corporate_admin') or public.support_read(company_id)
  or (actor_id=auth.uid() and public.is_staff('sales_rep') and action like 'crm.%'));

create function public.create_property(cid uuid, property_code text, property_name text) returns uuid
language plpgsql security definer set search_path='' as $$
declare pid uuid;
begin
  if not public.has_grant(cid,'corporate_admin') then raise insufficient_privilege; end if;
  insert into public.properties(company_id,code,name) values(cid,property_code,property_name) returning id into pid;
  insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'property.created',pid);
  return pid;
end $$;

create function public.issue_invite(cid uuid,pid uuid,recipient text) returns uuid
language plpgsql security definer set search_path='' as $$
declare iid uuid;
begin
  perform 1 from public.companies where id=cid for update;
  if not (public.has_grant(cid,'corporate_admin') or public.has_grant(cid,'property_manager',pid))
      or not exists(select from public.properties where id=pid and company_id=cid and active) then raise insufficient_privilege; end if;
  update public.invitations set status='revoked' where company_id=cid and property_id=pid
    and email=lower(trim(recipient)) and role='employee' and status='pending';
  insert into public.invitations(company_id,property_id,email,role,token_digest,issued_by,expires_at)
    values(cid,pid,lower(trim(recipient)),'employee',sha256(uuid_send(gen_random_uuid())),auth.uid(),now()+interval '7 days') returning id into iid;
  insert into public.invitation_outbox(invitation_id) values(iid);
  insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'invite.issued',iid);
  return iid;
end $$;

create function public.accept_invite(iid uuid, signature text) returns text
language plpgsql security definer set search_path='' as $$
declare invite public.invitations; tenant public.companies; mid uuid; cid uuid;
begin
  select company_id into cid from public.invitations where id=iid;
  select * into tenant from public.companies where id=cid for update;
  select * into invite from public.invitations where id=iid for update;
  if invite.id is null or invite.status<>'pending' or invite.expires_at<=now()
    or invite.token_digest is distinct from sha256(convert_to(signature,'UTF8'))
    or auth.uid() is null or not exists(select from auth.users u where u.id=auth.uid()
      and lower(u.email)=invite.email and u.email_confirmed_at is not null)
    or (tenant.status<>'active' and not (tenant.status='pending' and invite.role='corporate_admin'))
    or (invite.property_id is not null and not exists(select from public.properties p where p.id=invite.property_id and p.active)) then
    return null;
  end if;
  insert into public.memberships(company_id,user_id) values(cid,auth.uid())
    on conflict(company_id,user_id) do nothing;
  select id into mid from public.memberships where company_id=cid and user_id=auth.uid() and active;
  if mid is null then return null; end if;
  insert into public.tenant_grants(company_id,membership_id,property_id,role)
    values(cid,mid,invite.property_id,invite.role) on conflict do nothing;
  if tenant.status='pending' then update public.companies set status='active' where id=cid; end if;
  update public.invitations set status='accepted' where id=iid;
  insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'invite.accepted',iid);
  return tenant.slug;
end $$;

create function public.create_opportunity(account_name text, opportunity_name text, recipient text) returns uuid
language plpgsql security definer set search_path='' as $$
declare aid uuid; oid uuid;
begin
  if not (public.is_staff('sales_rep') or public.is_staff('super_admin')) then raise insufficient_privilege; end if;
  insert into public.crm_accounts(owner_id,name,contact_email) values(auth.uid(),account_name,lower(trim(recipient))) returning id into aid;
  insert into public.crm_opportunities(account_id,name) values(aid,opportunity_name) returning id into oid;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'crm.created',oid);
  return oid;
end $$;

create function public.update_opportunity(oid uuid, new_stage text, activity text) returns void
language plpgsql security definer set search_path='' as $$
declare deal public.crm_opportunities;
begin
  select * into deal from public.crm_opportunities where id=oid for update;
  if deal.id is null or not public.crm_access(deal.account_id) then raise insufficient_privilege; end if;
  if new_stage is not null and deal.company_id is null then
    update public.crm_opportunities set stage=new_stage where id=oid;
  end if;
  if nullif(trim(activity),'') is not null then
    insert into public.crm_activities(opportunity_id,actor_id,note) values(oid,auth.uid(),trim(activity));
  end if;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'crm.updated',oid);
end $$;

create function public.convert_opportunity(oid uuid, company_slug text) returns uuid
language plpgsql security definer set search_path='' as $$
declare deal public.crm_opportunities; account public.crm_accounts; cid uuid; iid uuid;
begin
  select * into deal from public.crm_opportunities where id=oid for update;
  if deal.id is null or not public.crm_access(deal.account_id) then raise insufficient_privilege; end if;
  if deal.company_id is not null then return deal.company_id; end if;
  if deal.stage<>'won' then raise exception 'Opportunity must be won'; end if;
  select * into account from public.crm_accounts where id=deal.account_id;
  insert into public.companies(slug,name) values(company_slug,account.name) returning id into cid;
  insert into public.invitations(company_id,email,role,token_digest,issued_by,expires_at)
    values(cid,account.contact_email,'corporate_admin',sha256(uuid_send(gen_random_uuid())),auth.uid(),now()+interval '7 days') returning id into iid;
  insert into public.invitation_outbox(invitation_id) values(iid);
  update public.crm_opportunities set company_id=cid where id=oid;
  insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'crm.converted',oid);
  return cid;
end $$;

create function public.revoke_invite(cid uuid,iid uuid) returns void
language plpgsql security definer set search_path='' as $$
declare invite public.invitations;
begin
  select * into invite from public.invitations where id=iid and company_id=cid for update;
  if invite.id is null or not (public.has_grant(cid,'corporate_admin')
    or public.has_grant(cid,'property_manager',invite.property_id)) then raise insufficient_privilege; end if;
  update public.invitations set status='revoked' where id=iid and status='pending';
  if found then insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'invite.revoked',iid); end if;
end $$;

create function public.change_member(cid uuid,mid uuid,pid uuid,wanted public.tenant_role,operation text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.companies where id=cid for update;
  if not public.has_grant(cid,'corporate_admin') and not
    (operation='revoke' and wanted='employee' and public.has_grant(cid,'property_manager',pid)) then raise insufficient_privilege; end if;
  if not exists(select from public.memberships where company_id=cid and id=mid) then raise insufficient_privilege; end if;
  if (operation='deactivate' or (operation='revoke' and wanted='corporate_admin' and pid is null))
    and exists(select from public.tenant_grants g join public.memberships m on m.id=g.membership_id
      where g.company_id=cid and m.active and g.role='corporate_admin' and m.id=mid)
    and not exists(select from public.tenant_grants g join public.memberships m on m.id=g.membership_id
      where g.company_id=cid and m.active and g.role='corporate_admin' and m.id<>mid) then
    raise exception 'An active corporate administrator is required';
  end if;
  case operation
    when 'grant' then
      if pid is not null and not exists(select from public.properties where company_id=cid and id=pid and active) then raise insufficient_privilege; end if;
      insert into public.tenant_grants(company_id,membership_id,property_id,role) values(cid,mid,pid,wanted) on conflict do nothing;
    when 'revoke' then
      delete from public.tenant_grants where company_id=cid and membership_id=mid and role=wanted and property_id is not distinct from pid;
    when 'deactivate' then
      update public.memberships set active=false where company_id=cid and id=mid;
    else raise exception 'Invalid membership operation';
  end case;
  insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'membership.'||operation,mid);
end $$;

create function public.manage_company(cid uuid,new_status text,new_name text,new_timezone text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if (new_status is not null and (not public.is_staff('super_admin') or new_name is not null or new_timezone is not null))
    or (new_status is null and not public.has_grant(cid,'corporate_admin')) then raise insufficient_privilege; end if;
  if new_timezone is not null and not exists(select from pg_catalog.pg_timezone_names where name=new_timezone) then
    raise exception 'Unknown timezone';
  end if;
  perform 1 from public.companies where id=cid for update;
  if new_status='pending' and exists(select from public.memberships where company_id=cid) then
    raise exception 'An onboarded company cannot return to pending';
  end if;
  if new_status='active' and exists(select from public.companies where id=cid and status='pending') then
    raise exception 'Initial administrator must accept the invitation';
  end if;
  if new_status='active' and not exists(
    select from public.tenant_grants g join public.memberships m on m.id=g.membership_id
      where g.company_id=cid and g.role='corporate_admin' and m.active) then
    raise exception 'An active corporate administrator is required';
  end if;
  update public.companies set status=coalesce(new_status,status), name=coalesce(new_name,name), timezone=coalesce(new_timezone,timezone) where id=cid;
  insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'company.updated',cid);
end $$;

create function public.staff_change(target uuid,wanted public.staff_role,enabled boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(621843);
  if not public.is_staff('super_admin') then raise insufficient_privilege; end if;
  if wanted='super_admin' and not enabled and not exists
    (select from public.staff_grants where role='super_admin' and active and user_id<>target) then
    raise exception 'An active super administrator is required';
  end if;
  insert into public.staff_grants values(target,wanted,enabled)
    on conflict(user_id,role) do update set active=excluded.active;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'staff.changed',target);
end $$;

create function public.approve_support(cid uuid,target uuid,ticket text) returns uuid
language plpgsql security definer set search_path='' as $$
declare gid uuid;
begin
  if not public.is_staff('super_admin') or target=auth.uid() or not exists (
    select from public.staff_grants where user_id=target and role='super_admin' and active) then raise insufficient_privilege; end if;
  insert into public.support_grants(company_id,staff_id,approver_id,case_reference,expires_at)
    values(cid,target,auth.uid(),ticket,now()+interval '1 hour') returning id into gid;
  insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'support.approved',gid);
  return gid;
end $$;

create function public.open_support(cid uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare allowed boolean;
begin
  if not public.is_staff('super_admin') then return false; end if;
  allowed := public.support_read(cid);
  insert into public.audit_events(company_id,actor_id,action,resource_id)
    values(cid,auth.uid(),case when allowed then 'support.opened' else 'support.denied' end,cid);
  return allowed;
end $$;

create function public.edit_property(cid uuid,pid uuid,property_name text,enabled boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.has_grant(cid,'corporate_admin') then raise insufficient_privilege; end if;
  update public.properties set name=property_name,active=enabled where company_id=cid and id=pid;
  if not found then raise insufficient_privilege; end if;
  insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'property.updated',pid);
end $$;

create function public.revoke_support(gid uuid) returns void
language plpgsql security definer set search_path='' as $$
declare cid uuid;
begin
  if not public.is_staff('super_admin') then raise insufficient_privilege; end if;
  update public.support_grants set revoked_at=now() where id=gid and revoked_at is null returning company_id into cid;
  if found then insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'support.revoked',gid); end if;
end $$;

create function public.list_roster(cid uuid)
returns table(id uuid,user_id uuid,active boolean,email text)
language sql stable security definer set search_path='' as $$
  select m.id,m.user_id,m.active,u.email::text
  from public.memberships m join auth.users u on u.id=m.user_id
  where m.company_id=cid and public.roster_access(cid,m.id)
  order by u.email
$$;

create function public.resend_initial_invite(oid uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare deal public.crm_opportunities; iid uuid;
begin
  select * into deal from public.crm_opportunities where id=oid for update;
  if deal.id is null or deal.company_id is null or not public.crm_access(deal.account_id) then raise insufficient_privilege; end if;
  perform 1 from public.companies where id=deal.company_id and status='pending' for update;
  if not found then raise insufficient_privilege; end if;
  update public.invitations set status='revoked' where company_id=deal.company_id and role='corporate_admin' and status='pending';
  insert into public.invitations(company_id,email,role,token_digest,issued_by,expires_at)
    select deal.company_id,account.contact_email,'corporate_admin',sha256(uuid_send(gen_random_uuid())),auth.uid(),now()+interval '7 days'
    from public.crm_accounts account where account.id=deal.account_id returning id into iid;
  insert into public.invitation_outbox(invitation_id) values(iid);
  insert into public.audit_events(company_id,actor_id,action,resource_id) values(deal.company_id,auth.uid(),'crm.invite_resent',iid);
  return iid;
end $$;

create function public.invitation_job_counts() returns table(status text,total bigint)
language sql stable security definer set search_path='' as $$
  select o.status,count(*) from public.invitation_outbox o where public.is_staff('super_admin') group by o.status
$$;

create function public.claim_invitation_jobs(batch_size integer default 10)
returns table(id uuid,invitation_id uuid,attempts integer)
language sql security definer set search_path='' as $$
  with exhausted as (
    update public.invitation_outbox set status='failed'
    where status='pending' and attempts=8 and lease_until<=now()
  ), candidates as (
    select j.id from public.invitation_outbox j
    where j.status='pending' and j.attempts<8 and j.available_at<=now()
      and (j.lease_until is null or j.lease_until<=now())
    order by j.created_at for update skip locked limit least(greatest(batch_size,1),10)
  )
  update public.invitation_outbox j set attempts=j.attempts+1, lease_until=now()+interval '2 minutes'
  from candidates where j.id=candidates.id returning j.id,j.invitation_id,j.attempts
$$;
revoke all on function public.claim_invitation_jobs(integer) from public, anon, authenticated;
grant execute on function public.claim_invitation_jobs(integer) to service_role;

do $$ declare proc regprocedure; begin
  for proc in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and prosecdef and proname in (
    'is_staff','company_access','has_grant','support_read','property_access','roster_access','crm_access',
    'create_property','edit_property','issue_invite','accept_invite','create_opportunity','update_opportunity',
    'convert_opportunity','revoke_invite','change_member','manage_company','staff_change','approve_support',
    'open_support','revoke_support','list_roster','resend_initial_invite','invitation_job_counts') loop
    execute format('revoke all on function %s from public, anon, authenticated',proc);
    execute format('grant execute on function %s to authenticated',proc);
  end loop;
end $$;

grant select,update on public.invitations,public.invitation_outbox to service_role;
