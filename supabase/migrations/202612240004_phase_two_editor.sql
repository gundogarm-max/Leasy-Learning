-- Draft editing and course-end quiz authoring. No learner delivery or seed data.
alter table public.course_modules drop constraint course_modules_version_id_position_key,
  add constraint course_modules_version_id_position_key unique(version_id,position) deferrable initially immediate;
alter table public.lessons drop constraint lessons_module_id_position_key,
  add constraint lessons_module_id_position_key unique(module_id,position) deferrable initially immediate;

create table public.catalog_questions (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.course_versions,
  lesson_id uuid references public.lessons,
  cue_seconds integer check(cue_seconds between 1 and 86400),
  check (lesson_id is not null or cue_seconds is null),
  position integer not null check(position between 1 and 1000),
  prompt text not null check(length(trim(prompt)) between 1 and 2000),
  options text[] not null check(cardinality(options) between 2 and 6 and array_position(options,null) is null),
  correct_index integer not null check(correct_index>=1 and correct_index<=cardinality(options)),
  explanation text not null default '' check(length(explanation)<=4000),
  unique(version_id,position) deferrable initially immediate
);
alter table public.catalog_questions enable row level security;
revoke all on public.catalog_questions from public,anon,authenticated,service_role;
grant select on public.catalog_questions to authenticated;
create policy catalog_staff_read on public.catalog_questions for select to authenticated using ((select public.catalog_staff()));

create function public.catalog_update_draft(vid uuid, version_title text, version_description text, is_regulated boolean, version_jurisdictions text[]) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform catalog_private.catalog_lock_draft(vid);
  update public.course_versions set title=trim(version_title),description=version_description,regulated=is_regulated,jurisdictions=version_jurisdictions where id=vid;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'catalog.draft_edited',vid);
end $$;

create function public.catalog_edit_module(mid uuid,module_title text) returns void
language plpgsql security definer set search_path='' as $$
declare vid uuid;
begin
  if not public.catalog_staff() then raise exception 'insufficient_privilege' using errcode='42501'; end if;
  select version_id into vid from public.course_modules where id=mid;
  perform catalog_private.catalog_lock_draft(vid);
  update public.course_modules set title=trim(module_title) where id=mid;
  if not found then raise exception 'catalog_item_missing' using errcode='23514'; end if;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'catalog.module_edited',mid);
end $$;

create function public.catalog_edit_lesson(lid uuid,lesson_title text,is_microlearning boolean,duration_seconds integer,trainer_interaction boolean) returns void
language plpgsql security definer set search_path='' as $$
declare vid uuid;
begin
  if not public.catalog_staff() then raise exception 'insufficient_privilege' using errcode='42501'; end if;
  select m.version_id into vid from public.lessons l join public.course_modules m on m.id=l.module_id where l.id=lid;
  perform catalog_private.catalog_lock_draft(vid);
  update public.lessons set title=trim(lesson_title),microlearning=is_microlearning,minimum_duration_seconds=duration_seconds,requires_trainer_interaction=trainer_interaction where id=lid;
  if not found then raise exception 'catalog_item_missing' using errcode='23514'; end if;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'catalog.lesson_edited',lid);
end $$;

create function public.catalog_save_question(vid uuid,qid uuid,question_position integer,question_prompt text,question_options text[],answer_index integer,answer_explanation text,question_lesson uuid,question_cue integer) returns uuid
language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  perform catalog_private.catalog_lock_draft(vid);
  if question_lesson is not null and not exists(select 1 from public.lessons l join public.course_modules m on m.id=l.module_id where l.id=question_lesson and m.version_id=vid) then
    raise exception 'catalog_invalid_question_lesson' using errcode='23514';
  end if;
  if exists(select 1 from unnest(question_options) o where length(trim(o)) not between 1 and 1000)
    or (select count(distinct lower(trim(o))) from unnest(question_options) o) <> cardinality(question_options)
    then raise exception 'catalog_invalid_options' using errcode='23514'; end if;
  if qid is null then
    insert into public.catalog_questions(version_id,position,prompt,options,correct_index,explanation,lesson_id,cue_seconds)
      values(vid,question_position,trim(question_prompt),question_options,answer_index,answer_explanation,question_lesson,question_cue) returning id into result;
  else
    update public.catalog_questions set prompt=trim(question_prompt),options=question_options,correct_index=answer_index,explanation=answer_explanation,lesson_id=question_lesson,cue_seconds=question_cue
      where id=qid and version_id=vid returning id into result;
    if not found then raise exception 'catalog_item_missing' using errcode='23514'; end if;
  end if;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'catalog.question_saved',result);
  return result;
end $$;

-- The item belongs to the supplied version; locks precede all reads of mutable positions.
create function public.catalog_change_item(vid uuid,item_kind text,item_id uuid,operation text) returns void
language plpgsql security definer set search_path='' as $$
declare rel text; scope_col text; scope_id uuid; pos integer; adjacent integer; other_id uuid;
begin
  perform catalog_private.catalog_lock_draft(vid);
  if item_kind='module' then
    rel='course_modules'; scope_col='version_id'; scope_id=vid;
  elsif item_kind='question' then
    rel='catalog_questions'; scope_col='version_id'; scope_id=vid;
  elsif item_kind='lesson' then
    rel='lessons'; scope_col='module_id';
    select l.module_id into scope_id from public.lessons l join public.course_modules m on m.id=l.module_id where l.id=item_id and m.version_id=vid;
  else raise exception 'catalog_invalid_item' using errcode='23514';
  end if;
  execute format('select position from public.%I where id=$1 and %I=$2',rel,scope_col) into pos using item_id,scope_id;
  if pos is null then raise exception 'catalog_item_missing' using errcode='23514'; end if;
  if operation='remove' then
    if item_kind='lesson' then
      delete from public.catalog_questions where lesson_id=item_id;
      delete from public.course_scripts where lesson_id=item_id;
      delete from public.video_assets where lesson_id=item_id;
    elsif item_kind='module' then
      delete from public.catalog_questions where lesson_id in (select id from public.lessons where module_id=item_id);
      delete from public.course_scripts where lesson_id in (select id from public.lessons where module_id=item_id);
      delete from public.video_assets where lesson_id in (select id from public.lessons where module_id=item_id);
      delete from public.lessons where module_id=item_id;
    end if;
    execute format('delete from public.%I where id=$1 and %I=$2',rel,scope_col) using item_id,scope_id;
  elsif operation in ('up','down') then
    execute format('select id,position from public.%I where %I=$1 and position %s $2 order by position %s limit 1',
      rel,scope_col,case when operation='up' then '<' else '>' end,case when operation='up' then 'desc' else 'asc' end)
      into other_id,adjacent using scope_id,pos;
    if other_id is null then raise exception 'catalog_no_adjacent_item' using errcode='23514'; end if;
    execute format('update public.%I set position=case when id=$1 then $2 else $3 end where id in ($1,$4)',rel)
      using item_id,adjacent,pos,other_id;
  else raise exception 'catalog_invalid_operation' using errcode='23514';
  end if;
  insert into public.audit_events(actor_id,action,resource_id) values(auth.uid(),'catalog.'||item_kind||'_'||operation,item_id);
end $$;

-- Questions are optional. If a video has timed questions, a verified duration
-- must place each question before the end of that video at approval/publication.
create function catalog_private.validate_question_cues() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.state in ('approved','published') and new.state is distinct from old.state
    and exists(select 1 from public.catalog_questions q left join public.video_assets a on a.lesson_id=q.lesson_id
      where q.version_id=new.id and q.cue_seconds is not null
      and (a.measured_duration_seconds is null or q.cue_seconds>=a.measured_duration_seconds))
    then raise exception 'catalog_invalid_question_cue' using errcode='23514'; end if;
  return new;
end $$;
revoke all on function catalog_private.validate_question_cues() from public,anon,authenticated,service_role;
create trigger catalog_validate_question_cues before update of state on public.course_versions
  for each row execute function catalog_private.validate_question_cues();

do $$ declare proc regprocedure; begin
  foreach proc in array array[
    'public.catalog_update_draft(uuid,text,text,boolean,text[])'::regprocedure,
    'public.catalog_edit_module(uuid,text)'::regprocedure,
    'public.catalog_edit_lesson(uuid,text,boolean,integer,boolean)'::regprocedure,
    'public.catalog_save_question(uuid,uuid,integer,text,text[],integer,text,uuid,integer)'::regprocedure,
    'public.catalog_change_item(uuid,text,uuid,text)'::regprocedure
  ] loop
    execute format('revoke all on function %s from public,anon,authenticated,service_role',proc);
    execute format('grant execute on function %s to authenticated',proc);
  end loop;
end $$;
