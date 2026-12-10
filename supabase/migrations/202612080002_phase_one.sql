alter table public.companies drop constraint companies_status_check;
update public.companies set status='pending_activation' where status='pending';
alter table public.companies alter column status set default 'pending_activation';
alter table public.companies add check(status in ('prospect','pending_activation','trial','active','trial_expired','past_due','suspended','cancelled','archived'));
alter table public.companies add column activated_at timestamptz, add column trial_started_at timestamptz,
  add column trial_ends_at timestamptz, add column created_at timestamptz not null default now(),
  add column updated_at timestamptz not null default now(),
  add check(trial_ends_at is not null and trial_ends_at=trial_started_at+interval '336 hours' or
    trial_ends_at is null and trial_started_at is null);

create table public.profiles(
  id uuid primary key references auth.users, display_name text not null check(length(trim(display_name)) between 1 and 150),
  locale text not null default 'en-US', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.company_settings(
  id uuid primary key default gen_random_uuid(), company_id uuid unique not null references public.companies,
  website text, business_address text, primary_contact text, property_count integer check(property_count>=0),
  employee_estimate integer check(employee_estimate>=0), operating_areas text, country_code char(2) not null default 'US',
  currency_code char(3) not null default 'USD', locale text not null default 'en-US',
  seat_policy text not null default 'active_learners' check(seat_policy in ('active_learners','active_non_managers')),
  onboarding_step integer not null default 0 check(onboarding_step between 0 and 3), onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.regions(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies,
  name text not null, active boolean not null default true, unique(company_id,id), unique(company_id,name),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.properties add column region_id uuid, add column address text,
  add foreign key(company_id,region_id) references public.regions(company_id,id);
create table public.departments(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies,
  name text not null, active boolean not null default true, unique(company_id,id), unique(company_id,name),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.job_titles(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies,
  department_id uuid, name text not null, active boolean not null default true, unique(company_id,id), unique(company_id,name),
  foreign key(company_id,department_id) references public.departments(company_id,id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.region_assignments(
  id uuid primary key default gen_random_uuid(), company_id uuid not null, membership_id uuid not null, region_id uuid not null,
  foreign key(company_id,membership_id) references public.memberships(company_id,id),
  foreign key(company_id,region_id) references public.regions(company_id,id),
  unique(company_id,membership_id,region_id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index region_property_scope on public.properties(company_id,region_id);
create table public.employee_profiles(
  id uuid primary key default gen_random_uuid(), company_id uuid not null, membership_id uuid not null,
  job_title_id uuid, status text not null default 'active' check(status in ('invited','active','inactive','terminated','archived')),
  learner boolean not null default true, unique(company_id,membership_id),
  foreign key(company_id,membership_id) references public.memberships(company_id,id),
  foreign key(company_id,job_title_id) references public.job_titles(company_id,id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.employment_history(
  id uuid primary key default gen_random_uuid(), company_id uuid not null, membership_id uuid not null,
  property_id uuid, event text not null, former_value text, current_value text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(company_id,membership_id) references public.memberships(company_id,id),
  foreign key(company_id,property_id) references public.properties(company_id,id)
);
create index employment_history_member on public.employment_history(company_id,membership_id,created_at);
create table public.account_status_history(
  id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies,
  actor_id uuid references auth.users, previous_status text, status text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index account_history_company on public.account_status_history(company_id,created_at);
create table public.sales_attributions(
  id uuid primary key default gen_random_uuid(), company_id uuid unique not null references public.companies,
  sales_user_id uuid not null references auth.users, opportunity_id uuid unique not null references public.crm_opportunities,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.registration_receipts(
  user_id uuid primary key references auth.users, company_id uuid not null unique references public.companies
);
create table public.system_settings(
  id uuid primary key default gen_random_uuid(), key text not null unique, value jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.feature_flags(
  id uuid primary key default gen_random_uuid(), company_id uuid references public.companies, key text not null, enabled boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique nulls not distinct(company_id,key)
);
create table public.notification_preferences(
  id uuid primary key default gen_random_uuid(), company_id uuid not null, membership_id uuid not null,
  channel text not null check(channel in ('email','in_app')), enabled boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key(company_id,membership_id) references public.memberships(company_id,id),
  unique(company_id,membership_id,channel)
);
create table public.platform_roles(id uuid primary key default gen_random_uuid(), code public.staff_role unique not null);
create table public.company_roles(id uuid primary key default gen_random_uuid(), code public.tenant_role unique not null);
create table public.permissions(id uuid primary key default gen_random_uuid(), code text unique not null);
create table public.role_permissions(
  id uuid primary key default gen_random_uuid(), platform_role_id uuid references public.platform_roles,
  company_role_id uuid references public.company_roles, permission_id uuid not null references public.permissions,
  check(num_nonnulls(platform_role_id,company_role_id)=1),
  unique nulls not distinct(platform_role_id,company_role_id,permission_id)
);
insert into public.platform_roles(code) select unnest(enum_range(null::public.staff_role));
insert into public.company_roles(code) select unnest(enum_range(null::public.tenant_role));
insert into public.permissions(code) values ('platform.manage'),('content.manage'),('sales.onboard'),('company.onboard'),('property.manage'),('learn.self');
insert into public.role_permissions(platform_role_id,permission_id)
select r.id,p.id from public.platform_roles r cross join public.permissions p where
  r.code='super_admin' and p.code in ('platform.manage','content.manage','sales.onboard')
  or r.code='content_admin' and p.code='content.manage'
  or r.code='sales_rep' and p.code='sales.onboard';
insert into public.role_permissions(company_role_id,permission_id)
select r.id,p.id from public.company_roles r cross join public.permissions p where
  p.code='learn.self' or r.code='corporate_admin' and p.code in ('company.onboard','property.manage')
  or r.code in ('regional_manager','property_manager') and p.code='property.manage';

do $$ declare item text; begin
 foreach item in array array['profiles','company_settings','regions','departments','job_titles','region_assignments',
 'employee_profiles','employment_history','account_status_history','sales_attributions','registration_receipts',
 'system_settings','feature_flags','notification_preferences','platform_roles','company_roles','permissions','role_permissions'] loop
 execute format('alter table public.%I enable row level security',item);
 execute format('revoke all on public.%I from anon,authenticated',item);
 end loop;
end $$;

create or replace function public.company_access(cid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.memberships m join public.companies c on c.id=m.company_id
 where c.id=cid and c.status in ('trial','active','trial_expired','past_due','cancelled') and m.user_id=auth.uid() and m.active)
$$;

create or replace function public.has_grant(cid uuid,wanted public.tenant_role,pid uuid default null) returns boolean
language sql stable security definer set search_path='' as $$
 select public.company_access(cid) and (
   exists(select from public.tenant_grants g join public.memberships m on m.id=g.membership_id
   where g.company_id=cid and m.user_id=auth.uid() and g.role=wanted and g.property_id is not distinct from pid)
   or (wanted='regional_manager' and exists(select from public.region_assignments r join public.memberships m
   on m.id=r.membership_id join public.properties p on p.company_id=r.company_id and p.region_id=r.region_id
   join public.regions rg on rg.id=r.region_id
   where r.company_id=cid and m.user_id=auth.uid() and rg.active and p.id=pid))
 )
$$;

create function public.account_open(cid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.companies c where id=cid and
   (status='active' or (status='trial' and trial_ends_at>now())))
$$;
revoke all on function public.account_open(uuid) from public,anon,authenticated;

create function public.capture_company_status() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' or old.status is distinct from new.status then
   insert into public.account_status_history(company_id,actor_id,previous_status,status)
   values(new.id,auth.uid(),case when tg_op='UPDATE' then old.status end,new.status);
 end if;
 return new;
end $$;
-- The company must exist when its history is written.
create function public.prepare_company_status() returns trigger language plpgsql set search_path='' as $$
begin
 if old.status='pending_activation' and new.status='trial' then
   if old.trial_started_at is not null then raise exception 'Trial already used'; end if;
   new.activated_at:=now(); new.trial_started_at:=now(); new.trial_ends_at:=now()+interval '336 hours';
 end if;
 new.updated_at:=now();
 return new;
end $$;
create trigger company_status_prepare before update on public.companies for each row execute function public.prepare_company_status();
create trigger company_status_history after insert or update on public.companies for each row execute function public.capture_company_status();

create function public.capture_employment() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' or old.active is distinct from new.active then
   insert into public.employee_profiles(company_id,membership_id,status)
     values(new.company_id,new.id,case when new.active then 'active' else 'inactive' end)
     on conflict(company_id,membership_id) do update set status=excluded.status,updated_at=now();
   insert into public.employment_history(company_id,membership_id,event,former_value,current_value)
     values(new.company_id,new.id,'membership',case when tg_op='UPDATE' then old.active::text end,new.active::text);
 end if;
 return new;
end $$;
create trigger employment_state after insert or update on public.memberships for each row execute function public.capture_employment();
insert into public.employee_profiles(company_id,membership_id,status)
select company_id,id,case when active then 'active' else 'inactive' end from public.memberships;

create function public.capture_affiliation() returns trigger language plpgsql security definer set search_path='' as $$
declare g public.tenant_grants;
begin
 g:=case when tg_op='DELETE' then old else new end;
 insert into public.employment_history(company_id,membership_id,property_id,event,former_value,current_value)
 values(g.company_id,g.membership_id,g.property_id,'affiliation',
   case when tg_op='DELETE' then g.role::text end,case when tg_op='INSERT' then g.role::text end);
 return null;
end $$;
create trigger employment_affiliation after insert or delete on public.tenant_grants for each row execute function public.capture_affiliation();

create function public.capture_attribution() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.company_id is not null and old.company_id is null then
   insert into public.sales_attributions(company_id,sales_user_id,opportunity_id)
     select new.company_id,a.owner_id,new.id from public.crm_accounts a where a.id=new.account_id;
 end if;
 return new;
end $$;
create trigger sales_attributed after update of company_id on public.crm_opportunities for each row execute function public.capture_attribution();
insert into public.sales_attributions(company_id,sales_user_id,opportunity_id)
select o.company_id,a.owner_id,o.id from public.crm_opportunities o join public.crm_accounts a on a.id=o.account_id
where o.company_id is not null;

create function public.register_company(company_name text,company_slug text) returns text
language plpgsql security definer set search_path='' as $$
declare cid uuid; mid uuid; prior text;
begin
 if auth.uid() is null or not exists(select from auth.users where id=auth.uid() and email_confirmed_at is not null) then raise insufficient_privilege; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text,0));
 select c.slug into prior from public.registration_receipts r join public.companies c on c.id=r.company_id where r.user_id=auth.uid();
 if prior is not null then return prior; end if;
 if length(company_slug)>64 then raise exception 'Invalid slug'; end if;
 insert into public.companies(name,slug) values(company_name,company_slug) returning id into cid;
 insert into public.memberships(company_id,user_id) values(cid,auth.uid()) returning id into mid;
 insert into public.tenant_grants(company_id,membership_id,role) values(cid,mid,'corporate_admin');
 insert into public.registration_receipts values(auth.uid(),cid);
 insert into public.company_settings(company_id) values(cid);
 update public.companies set status='trial' where id=cid;
 insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'company.self_registered',cid);
 return company_slug;
end $$;

create function public.expire_trials() returns integer language plpgsql security definer set search_path='' as $$
declare affected integer;
begin
 update public.companies set status='trial_expired' where status='trial' and trial_ends_at<=now();
 get diagnostics affected=row_count;
 return affected;
end $$;
revoke all on function public.expire_trials() from public,anon,authenticated;
grant execute on function public.expire_trials() to service_role;

create function public.save_onboarding(cid uuid,legal_name text,web text,address text,contact text,
  property_total integer,employee_total integer,areas text,tz text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.has_grant(cid,'corporate_admin') then raise insufficient_privilege; end if;
 if not exists(select from pg_catalog.pg_timezone_names where name=tz) or
    length(web)>250 or length(address)>500 or length(contact)>200 or length(areas)>250
    or property_total not between 0 and 100000 or employee_total not between 0 and 1000000 then raise exception 'Invalid onboarding data'; end if;
 update public.companies set name=legal_name,timezone=tz where id=cid;
 insert into public.company_settings(company_id,website,business_address,primary_contact,property_count,employee_estimate,operating_areas,onboarding_step)
 values(cid,web,address,contact,property_total,employee_total,areas,1)
 on conflict(company_id) do update set website=excluded.website,business_address=excluded.business_address,
 primary_contact=excluded.primary_contact,property_count=excluded.property_count,employee_estimate=excluded.employee_estimate,
 operating_areas=excluded.operating_areas,onboarding_step=greatest(public.company_settings.onboarding_step,1),updated_at=now();
 insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'onboarding.company_saved',cid);
end $$;

create function public.onboarding_property(cid uuid,code text,property_name text,property_address text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.has_grant(cid,'corporate_admin') or not public.account_open(cid) then raise insufficient_privilege; end if;
 if length(property_address)>500 or not exists(select from public.company_settings where company_id=cid and onboarding_step>=1) then raise exception 'Complete company details first'; end if;
 insert into public.properties(company_id,code,name,address) values(cid,code,property_name,property_address)
 on conflict on constraint properties_company_id_code_key do nothing;
 update public.company_settings set onboarding_step=greatest(onboarding_step,2),updated_at=now() where company_id=cid;
 insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'onboarding.property_saved',cid);
end $$;

create function public.complete_onboarding(cid uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not public.has_grant(cid,'corporate_admin') then raise insufficient_privilege; end if;
 update public.company_settings set onboarding_step=3,onboarding_completed_at=coalesce(onboarding_completed_at,now()),updated_at=now()
 where company_id=cid and onboarding_step>=2;
 if not found then raise exception 'Complete company and property details first'; end if;
 insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'onboarding.completed',cid);
end $$;

create function public.save_profile(profile_name text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise insufficient_privilege; end if;
 insert into public.profiles(id,display_name) values(auth.uid(),profile_name)
 on conflict(id) do update set display_name=excluded.display_name,updated_at=now();
end $$;

grant select on public.profiles,public.company_settings,public.regions,public.departments,public.job_titles,
public.region_assignments,public.employee_profiles,public.employment_history,public.account_status_history,public.sales_attributions,
public.notification_preferences to authenticated;
create policy own_profile on public.profiles for select to authenticated using(id=auth.uid());
create policy company_settings_read on public.company_settings for select to authenticated using(public.has_grant(company_id,'corporate_admin'));
create policy region_read on public.regions for select to authenticated using(public.has_grant(company_id,'corporate_admin') or
 exists(select from public.properties p where p.region_id=regions.id and public.property_access(p.company_id,p.id)));
create policy department_read on public.departments for select to authenticated using(public.company_access(company_id));
create policy job_title_read on public.job_titles for select to authenticated using(public.company_access(company_id));
create policy region_assignment_read on public.region_assignments for select to authenticated using(public.has_grant(company_id,'corporate_admin') or
 exists(select from public.memberships m where m.id=membership_id and m.user_id=auth.uid()));
create policy employee_read on public.employee_profiles for select to authenticated using(public.roster_access(company_id,membership_id));
create policy employment_history_read on public.employment_history for select to authenticated using(public.has_grant(company_id,'corporate_admin'));
create policy status_history_read on public.account_status_history for select to authenticated using(public.has_grant(company_id,'corporate_admin') or public.is_staff('super_admin'));
create policy sales_attribution_read on public.sales_attributions for select to authenticated using(public.is_staff('super_admin') or
 (public.is_staff('sales_rep') and sales_user_id=auth.uid()));
create policy own_notification_settings on public.notification_preferences for select to authenticated using(
 public.company_access(company_id) and exists(select from public.memberships m where m.id=membership_id and m.user_id=auth.uid()));

do $$ declare proc regprocedure; begin
 for proc in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in
 ('register_company','save_onboarding','onboarding_property','complete_onboarding','save_profile','capture_company_status',
 'prepare_company_status','capture_employment','capture_affiliation','capture_attribution') loop
   execute format('revoke all on function %s from public,anon,authenticated',proc);
 end loop;
end $$;
grant execute on function public.register_company(text,text),public.save_onboarding(uuid,text,text,text,text,integer,integer,text,text),
public.onboarding_property(uuid,text,text,text),public.complete_onboarding(uuid),public.save_profile(text) to authenticated;

create view public.company_memberships with (security_invoker=true) as select * from public.memberships;
create view public.platform_role_assignments with (security_invoker=true) as select * from public.staff_grants;
create view public.property_assignments with (security_invoker=true) as select * from public.tenant_grants where property_id is not null;
create view public.audit_logs with (security_invoker=true) as select * from public.audit_events;
grant select on public.company_memberships,public.platform_role_assignments,public.property_assignments,public.audit_logs to authenticated;
revoke all on public.company_memberships,public.platform_role_assignments,public.property_assignments,public.audit_logs from anon;

create or replace function public.accept_invite(iid uuid, signature text) returns text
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
    or (not public.account_open(cid) and not (tenant.status='pending_activation' and invite.role='corporate_admin'))
    or (invite.property_id is not null and not exists(select from public.properties p where p.id=invite.property_id and p.active)) then
    return null;
  end if;
  insert into public.memberships(company_id,user_id) values(cid,auth.uid())
    on conflict(company_id,user_id) do nothing;
  select id into mid from public.memberships where company_id=cid and user_id=auth.uid() and active;
  if mid is null then return null; end if;
  insert into public.tenant_grants(company_id,membership_id,property_id,role)
    values(cid,mid,invite.property_id,invite.role) on conflict do nothing;
  if tenant.status='pending_activation' then update public.companies set status='trial' where id=cid; end if;
  update public.invitations set status='accepted' where id=iid;
  insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'invite.accepted',iid);
  return tenant.slug;
end $$;

create or replace function public.resend_initial_invite(oid uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare deal public.crm_opportunities; iid uuid;
begin
  select * into deal from public.crm_opportunities where id=oid for update;
  if deal.id is null or deal.company_id is null or not public.crm_access(deal.account_id) then raise insufficient_privilege; end if;
  perform 1 from public.companies where id=deal.company_id and status='pending_activation' for update;
  if not found then raise insufficient_privilege; end if;
  update public.invitations set status='revoked' where company_id=deal.company_id and role='corporate_admin' and status='pending';
  insert into public.invitations(company_id,email,role,token_digest,issued_by,expires_at)
    select deal.company_id,account.contact_email,'corporate_admin',sha256(uuid_send(gen_random_uuid())),auth.uid(),now()+interval '7 days'
    from public.crm_accounts account where account.id=deal.account_id returning id into iid;
  insert into public.invitation_outbox(invitation_id) values(iid);
  insert into public.audit_events(company_id,actor_id,action,resource_id) values(deal.company_id,auth.uid(),'crm.invite_resent',iid);
  return iid;
end $$;

create or replace function public.manage_company(cid uuid,new_status text,new_name text,new_timezone text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if (new_status is not null and (not public.is_staff('super_admin') or new_name is not null or new_timezone is not null))
    or (new_status is null and not public.has_grant(cid,'corporate_admin')) then raise insufficient_privilege; end if;
  if new_timezone is not null and not exists(select from pg_catalog.pg_timezone_names where name=new_timezone) then
    raise exception 'Unknown timezone';
  end if;
  if new_status='trial' then raise insufficient_privilege; end if;
  perform 1 from public.companies where id=cid for update;
  if new_status='pending_activation' and exists(select from public.memberships where company_id=cid) then
    raise exception 'An onboarded company cannot return to pending';
  end if;
  if new_status='active' and exists(select from public.companies where id=cid and status='pending_activation') then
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

create or replace function public.issue_invite(cid uuid,pid uuid,recipient text) returns uuid
language plpgsql security definer set search_path='' as $$
declare iid uuid;
begin
  perform 1 from public.companies where id=cid for update;
  if not public.account_open(cid) or not (public.has_grant(cid,'corporate_admin') or public.has_grant(cid,'property_manager',pid))
      or not exists(select from public.properties where id=pid and company_id=cid and active) then raise insufficient_privilege; end if;
  update public.invitations set status='revoked' where company_id=cid and property_id=pid
    and email=lower(trim(recipient)) and role='employee' and status='pending';
  insert into public.invitations(company_id,property_id,email,role,token_digest,issued_by,expires_at)
    values(cid,pid,lower(trim(recipient)),'employee',sha256(uuid_send(gen_random_uuid())),auth.uid(),now()+interval '7 days') returning id into iid;
  insert into public.invitation_outbox(invitation_id) values(iid);
  insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'invite.issued',iid);
  return iid;
end $$;

create table public.auth_rate_windows(
  bucket text primary key, expires_at timestamptz not null, hits integer not null
);
alter table public.auth_rate_windows enable row level security;
revoke all on public.auth_rate_windows from anon,authenticated;
create function public.consume_auth_rate(bucket_key text) returns boolean
language plpgsql security definer set search_path='' as $$
declare count_used integer;
begin
 delete from public.auth_rate_windows where expires_at<=now();
 insert into public.auth_rate_windows as w values(bucket_key,now()+interval '10 minutes',1)
 on conflict(bucket) do update set hits=w.hits+1
 returning hits into count_used;
 return count_used<=10;
end $$;
revoke all on function public.consume_auth_rate(text) from public,anon,authenticated;
grant execute on function public.consume_auth_rate(text) to service_role;

create function public.current_account_state(cid uuid)
returns text language sql stable security definer set search_path='' as $$
 select case when status='trial' and trial_ends_at<=now() then 'trial_expired' else status end
 from public.companies where id=cid and public.company_access(cid)
$$;
create function public.has_region_scope(cid uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select public.company_access(cid) and exists(select from public.region_assignments a
  join public.memberships m on m.id=a.membership_id join public.regions r on r.id=a.region_id
  where a.company_id=cid and m.user_id=auth.uid() and r.active)
$$;
revoke all on function public.current_account_state(uuid),public.has_region_scope(uuid) from public,anon,authenticated;
grant execute on function public.current_account_state(uuid),public.has_region_scope(uuid) to authenticated;

alter table public.invitations drop constraint invitations_check;
alter table public.invitations add check(
  (role='corporate_admin' and property_id is null) or
  (role in ('employee','regional_manager','property_manager') and property_id is not null)
);
create function public.invite_onboarding_manager(cid uuid,pid uuid,recipient text,wanted public.tenant_role)
returns uuid language plpgsql security definer set search_path='' as $$
declare iid uuid;
begin
 perform 1 from public.companies where id=cid for update;
 if not public.has_grant(cid,'corporate_admin') or not public.account_open(cid)
   or wanted not in ('regional_manager','property_manager')
   or not exists(select from public.properties where id=pid and company_id=cid and active) then raise insufficient_privilege; end if;
 update public.invitations set status='revoked' where company_id=cid and property_id=pid
   and email=lower(trim(recipient)) and role=wanted and status='pending';
 insert into public.invitations(company_id,property_id,email,role,token_digest,issued_by,expires_at)
   values(cid,pid,lower(trim(recipient)),wanted,sha256(uuid_send(gen_random_uuid())),auth.uid(),now()+interval '7 days')
   returning id into iid;
 insert into public.invitation_outbox(invitation_id) values(iid);
 insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'invite.manager_issued',iid);
 return iid;
end $$;
revoke all on function public.invite_onboarding_manager(uuid,uuid,text,public.tenant_role) from public,anon,authenticated;
grant execute on function public.invite_onboarding_manager(uuid,uuid,text,public.tenant_role) to authenticated;

drop policy invite_read on public.invitations;
create policy invite_read on public.invitations for select to authenticated using (
 public.has_grant(company_id,'corporate_admin') or
 (role='employee' and property_id is not null and public.has_grant(company_id,'property_manager',property_id)));
create or replace function public.revoke_invite(cid uuid,iid uuid) returns void
language plpgsql security definer set search_path='' as $$
declare invite public.invitations;
begin
  select * into invite from public.invitations where id=iid and company_id=cid for update;
  if invite.id is null or not (public.has_grant(cid,'corporate_admin')
    or (invite.role='employee' and public.has_grant(cid,'property_manager',invite.property_id))) then raise insufficient_privilege; end if;
  update public.invitations set status='revoked' where id=iid and status='pending';
  if found then insert into public.audit_events(company_id,actor_id,action,resource_id) values(cid,auth.uid(),'invite.revoked',iid); end if;
end $$;

insert into public.account_status_history(company_id,status)
select id,status from public.companies;

create function public.capture_seat_state() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.learner is distinct from new.learner or old.status is distinct from new.status then
   insert into public.employment_history(company_id,membership_id,event,former_value,current_value)
   values(new.company_id,new.membership_id,'seat_state',old.status||':'||old.learner::text,new.status||':'||new.learner::text);
 end if;
 return new;
end $$;
create trigger seat_state after update on public.employee_profiles for each row execute function public.capture_seat_state();
revoke all on function public.capture_seat_state() from public,anon,authenticated;
