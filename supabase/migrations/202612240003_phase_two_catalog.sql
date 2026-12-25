-- Phase 2 foundation: no tenant or production course data is seeded.
-- All catalog mutations are transactional, MFA-gated RPCs; tenant delivery belongs to Phase 4.

create table public.course_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=80),
  name text not null check (length(trim(name)) between 1 and 150),
  created_at timestamptz not null default now()
);
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.course_categories,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug)<=100),
  created_at timestamptz not null default now()
);
create table public.course_versions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses,
  locale text not null check (locale ~ '^[a-z]{2,3}(-[A-Z]{2})?$'),
  version_number integer not null check (version_number>0),
  title text not null check (length(trim(title)) between 1 and 200),
  description text not null default '' check (length(description)<=4000),
  regulated boolean not null,
  jurisdictions text[] not null default '{}' check (cardinality(jurisdictions)<=50 and array_position(jurisdictions,null) is null),
  state text not null default 'draft' check (state in ('draft','review','approved','published','archived')),
  created_by uuid not null references auth.users,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique(course_id,locale,version_number),
  check (not regulated or cardinality(jurisdictions)>0),
  check (state <> 'published' or published_at is not null)
);
create unique index catalog_current_publication on public.course_versions(course_id,locale) where state='published';
create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.course_versions,
  position integer not null check(position between 1 and 1000),
  title text not null check(length(trim(title)) between 1 and 200),
  unique(version_id,position)
);
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.course_modules,
  position integer not null check(position between 1 and 1000),
  title text not null check(length(trim(title)) between 1 and 200),
  microlearning boolean not null default true,
  minimum_duration_seconds integer not null default 0 check(minimum_duration_seconds between 0 and 86400),
  requires_trainer_interaction boolean not null default false,
  unique(module_id,position)
);
create table public.course_scripts (
  lesson_id uuid primary key references public.lessons,
  script_text text not null check(length(trim(script_text)) between 1 and 100000),
  source_reference text check(length(source_reference)<=1000)
);
create table public.video_assets (
  lesson_id uuid primary key references public.lessons,
  provider_reference text not null check(length(trim(provider_reference)) between 1 and 1000),
  transcript text check(length(transcript)<=100000),
  captions_reference text check(length(captions_reference)<=1000),
  download_reference text check(length(download_reference)<=1000),
  measured_duration_seconds integer check(measured_duration_seconds between 1 and 86400),
  rights_confirmed boolean not null default false,
  captions_verified boolean not null default false,
  transcript_verified boolean not null default false,
  ready boolean not null default false,
  check (not ready or (measured_duration_seconds is not null and rights_confirmed
    and captions_verified and transcript_verified
    and coalesce(length(trim(transcript)),0)>0
    and coalesce(length(trim(captions_reference)),0)>0))
);
-- Editor identities and lifecycle decisions are historical evidence, not editable role claims.
create table public.catalog_version_editors (
  version_id uuid not null references public.course_versions,
  user_id uuid not null references auth.users,
  primary key(version_id,user_id)
);
create table public.catalog_review_events (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.course_versions,
  actor_id uuid not null references auth.users,
  from_state text not null check(from_state in ('draft','review','approved','published','archived')),
  to_state text not null check(to_state in ('draft','review','approved','published','archived')),
  note text not null check(length(trim(note)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index catalog_review_version_time on public.catalog_review_events(version_id,created_at);

create function public.catalog_staff() returns boolean
language sql stable security definer set search_path='' as $$
  select (public.is_staff('super_admin') or public.is_staff('content_admin'))
    and exists (select from auth.users where id=auth.uid() and email_confirmed_at is not null)
$$;
revoke all on function public.catalog_staff() from public,anon,authenticated,service_role;
grant execute on function public.catalog_staff() to authenticated;

do $$ declare rel text; begin
  foreach rel in array array['course_categories','courses','course_versions','course_modules','lessons','course_scripts','video_assets','catalog_version_editors','catalog_review_events'] loop
    execute format('alter table public.%I enable row level security',rel);
    execute format('revoke all on public.%I from public,anon,authenticated,service_role',rel);
    execute format('grant select on public.%I to authenticated',rel);
    execute format('create policy catalog_staff_read on public.%I for select to authenticated using ((select public.catalog_staff()))',rel);
  end loop;
end $$;

-- Every child writer takes the same version row lock as lifecycle transitions,
-- so edits cannot race with submission, approval or publication.
create schema catalog_private;
revoke all on schema catalog_private from public,anon,authenticated,service_role;
create function catalog_private.catalog_lock_draft(vid uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.catalog_staff() then raise exception 'insufficient_privilege' using errcode='42501'; end if;
  perform 1 from public.course_versions where id=vid and state='draft' for update;
  if not found then raise exception 'catalog_version_not_draft' using errcode='23514'; end if;
  insert into public.catalog_version_editors(version_id,user_id) values(vid,auth.uid()) on conflict do nothing;
end $$;
revoke all on function catalog_private.catalog_lock_draft(uuid) from public,anon,authenticated,service_role;

create function public.catalog_create_category(category_slug text,category_name text) returns uuid
language plpgsql security definer set search_path='' as $$
declare cid uuid;
begin
  if not public.catalog_staff() then raise exception 'insufficient_privilege' using errcode='42501'; end if;
  insert into public.course_categories(slug,name) values(category_slug,trim(category_name)) returning id into cid;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'catalog.category_created',cid);
  return cid;
end $$;

create function public.catalog_create_draft(category uuid,course_slug text,version_locale text,version_title text,
  version_description text,is_regulated boolean,version_jurisdictions text[]) returns uuid
language plpgsql security definer set search_path='' as $$
declare cid uuid; vid uuid; existing_category uuid; next_version integer;
begin
  if not public.catalog_staff() then raise exception 'insufficient_privilege' using errcode='42501'; end if;
  insert into public.courses(category_id,slug) values(category,course_slug) on conflict(slug) do nothing;
  select id,category_id into cid,existing_category from public.courses where slug=course_slug for update;
  if existing_category is distinct from category then raise exception 'catalog_category_mismatch' using errcode='23514'; end if;
  select coalesce(max(version_number),0)+1 into next_version from public.course_versions where course_id=cid and locale=version_locale;
  insert into public.course_versions(course_id,locale,version_number,title,description,regulated,jurisdictions,created_by)
    values(cid,version_locale,next_version,trim(version_title),coalesce(version_description,''),is_regulated,coalesce(version_jurisdictions,'{}'),auth.uid())
    returning id into vid;
  insert into public.catalog_version_editors(version_id,user_id) values(vid,auth.uid());
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'catalog.draft_created',vid);
  return vid;
end $$;

create function public.catalog_add_module(vid uuid,module_position integer,module_title text) returns uuid
language plpgsql security definer set search_path='' as $$
declare mid uuid;
begin
  perform catalog_private.catalog_lock_draft(vid);
  insert into public.course_modules(version_id,position,title) values(vid,module_position,trim(module_title)) returning id into mid;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'catalog.module_added',mid);
  return mid;
end $$;

create function public.catalog_add_lesson(mid uuid,lesson_position integer,lesson_title text,is_microlearning boolean,
  duration_seconds integer,trainer_interaction boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare vid uuid; lid uuid;
begin
  if not public.catalog_staff() then raise exception 'insufficient_privilege' using errcode='42501'; end if;
  select version_id into vid from public.course_modules where id=mid;
  perform catalog_private.catalog_lock_draft(vid);
  insert into public.lessons(module_id,position,title,microlearning,minimum_duration_seconds,requires_trainer_interaction)
    values(mid,lesson_position,trim(lesson_title),is_microlearning,duration_seconds,trainer_interaction) returning id into lid;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'catalog.lesson_added',lid);
  return lid;
end $$;

create function public.catalog_save_script(lid uuid,body text,source_ref text) returns void
language plpgsql security definer set search_path='' as $$
declare vid uuid;
begin
  if not public.catalog_staff() then raise exception 'insufficient_privilege' using errcode='42501'; end if;
  select m.version_id into vid from public.lessons l join public.course_modules m on m.id=l.module_id where l.id=lid;
  perform catalog_private.catalog_lock_draft(vid);
  insert into public.course_scripts(lesson_id,script_text,source_reference) values(lid,body,source_ref)
    on conflict(lesson_id) do update set script_text=excluded.script_text,source_reference=excluded.source_reference;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'catalog.script_saved',lid);
end $$;

-- Draft attachment metadata only. Do not store credentials, signed URLs or production media here.
create function public.catalog_save_video(lid uuid,provider_ref text,transcript_text text,caption_ref text,download_ref text,
  measured_duration integer,rights_ok boolean,captions_ok boolean,transcript_ok boolean,asset_ready boolean) returns void
language plpgsql security definer set search_path='' as $$
declare vid uuid;
begin
  if not public.catalog_staff() then raise exception 'insufficient_privilege' using errcode='42501'; end if;
  select m.version_id into vid from public.lessons l join public.course_modules m on m.id=l.module_id where l.id=lid;
  perform catalog_private.catalog_lock_draft(vid);
  insert into public.video_assets(lesson_id,provider_reference,transcript,captions_reference,download_reference,
    measured_duration_seconds,rights_confirmed,captions_verified,transcript_verified,ready)
    values(lid,provider_ref,transcript_text,caption_ref,download_ref,measured_duration,rights_ok,captions_ok,transcript_ok,asset_ready)
    on conflict(lesson_id) do update set provider_reference=excluded.provider_reference,transcript=excluded.transcript,
      captions_reference=excluded.captions_reference,download_reference=excluded.download_reference,
      measured_duration_seconds=excluded.measured_duration_seconds,rights_confirmed=excluded.rights_confirmed,
      captions_verified=excluded.captions_verified,transcript_verified=excluded.transcript_verified,ready=excluded.ready;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'catalog.video_saved',lid);
end $$;

create function public.catalog_transition(vid uuid,new_state text,decision_note text) returns void
language plpgsql security definer set search_path='' as $$
declare v public.course_versions%rowtype;
begin
  if not public.catalog_staff() then raise exception 'insufficient_privilege' using errcode='42501'; end if;
  select * into v from public.course_versions where id=vid for update;
  if not found then raise exception 'catalog_version_missing' using errcode='23514'; end if;
  if v.state='draft' and new_state='review' then
    -- Every module needs a lesson; every lesson requires a script for content review.
    if not exists(select from public.course_modules where version_id=vid)
      or exists(select from public.course_modules m where m.version_id=vid and not exists(select from public.lessons l where l.module_id=m.id))
      or exists(select from public.course_modules m join public.lessons l on l.module_id=m.id
        where m.version_id=vid and not exists(select from public.course_scripts s where s.lesson_id=l.id))
      then raise exception 'catalog_content_incomplete' using errcode='23514'; end if;
  elsif v.state='review' and new_state='draft' then
    null; -- Rework retains the review event and all historical editor identities.
  elsif v.state='review' and new_state='approved' then
    if v.regulated then raise exception 'catalog_expert_review_required' using errcode='23514'; end if;
    if exists(select from public.catalog_version_editors where version_id=vid and user_id=auth.uid())
      then raise exception 'catalog_independent_review_required' using errcode='42501'; end if;
    if exists(select from public.course_modules m join public.lessons l on l.module_id=m.id
      where m.version_id=vid and not exists(select from public.video_assets a where a.lesson_id=l.id and a.ready
        and a.measured_duration_seconds>=l.minimum_duration_seconds))
      then raise exception 'catalog_media_not_ready' using errcode='23514'; end if;
  elsif v.state='approved' and new_state='published' then
    if v.regulated then raise exception 'catalog_expert_review_required' using errcode='23514'; end if;
    if exists(select from public.course_modules m join public.lessons l on l.module_id=m.id
      where m.version_id=vid and not exists(select from public.video_assets a where a.lesson_id=l.id and a.ready
        and a.measured_duration_seconds>=l.minimum_duration_seconds))
      then raise exception 'catalog_media_not_ready' using errcode='23514'; end if;
  elsif v.state='published' and new_state='archived' then
    null;
  else
    raise exception 'catalog_invalid_transition' using errcode='23514';
  end if;
  insert into public.catalog_review_events(version_id,actor_id,from_state,to_state,note)
    values(vid,auth.uid(),v.state,new_state,trim(decision_note));
  update public.course_versions set state=new_state,published_at=case when new_state='published' then now() else published_at end where id=vid;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'catalog.'||new_state,vid);
end $$;

do $$ declare proc regprocedure; begin
  foreach proc in array array[
    'public.catalog_create_category(text,text)'::regprocedure,
    'public.catalog_create_draft(uuid,text,text,text,text,boolean,text[])'::regprocedure,
    'public.catalog_add_module(uuid,integer,text)'::regprocedure,
    'public.catalog_add_lesson(uuid,integer,text,boolean,integer,boolean)'::regprocedure,
    'public.catalog_save_script(uuid,text,text)'::regprocedure,
    'public.catalog_save_video(uuid,text,text,text,text,integer,boolean,boolean,boolean,boolean)'::regprocedure,
    'public.catalog_transition(uuid,text,text)'::regprocedure
  ] loop
    execute format('revoke all on function %s from public,anon,authenticated,service_role',proc);
    execute format('grant execute on function %s to authenticated',proc);
  end loop;
end $$;
