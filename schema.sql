-- Run once in a new Supabase project. Create accounts and links via authorized admin only.
begin;
create schema if not exists mathquest_private;
revoke all on schema mathquest_private from public;
grant usage on schema mathquest_private to authenticated;

create table public.mq_profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 nickname text not null check (char_length(nickname) between 1 and 50),
 role text not null check (role in ('student','parent')),
 created_at timestamptz not null default now()
);
create table public.mq_parent_links (
 parent_id uuid not null references public.mq_profiles(id) on delete cascade,
 student_id uuid not null references public.mq_profiles(id) on delete cascade,
 primary key(parent_id,student_id), check(parent_id<>student_id)
);
create table public.mq_sessions (
 id uuid primary key,
 student_id uuid not null references public.mq_profiles(id) on delete cascade,
 opened_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now(),
 closed_at timestamptz,
 entry_kind text not null check(entry_kind in ('login','resume')),
 device text not null check(device in ('phone/tablet','computer')),
 active_seconds integer not null default 0 check(active_seconds>=0)
);
create index mq_sessions_student_idx on public.mq_sessions(student_id, opened_at desc);
create table public.mq_attempts (
 id uuid primary key,
 student_id uuid not null references public.mq_profiles(id) on delete cascade,
 session_id uuid not null references public.mq_sessions(id) on delete cascade,
 mode text not null check(mode in ('practice','exam','targeted')),
 question_count smallint not null check(question_count between 1 and 30),
 skill_id text,
 started_at timestamptz not null default now(),
 completed_at timestamptz,
 status text not null default 'in_progress' check(status in ('in_progress','completed','ended_early')),
 check(skill_id is null or char_length(skill_id)<=40)
);
create index mq_parent_links_student_idx on public.mq_parent_links(student_id);
create index mq_attempts_session_idx on public.mq_attempts(session_id);
create index mq_attempts_student_idx on public.mq_attempts(student_id,started_at desc);
create table public.mq_answers (
 attempt_id uuid not null references public.mq_attempts(id) on delete cascade,
 question_number smallint not null check(question_number between 1 and 30),
 skill_id text not null check(char_length(skill_id) between 1 and 40),
 topic text not null check(char_length(topic) between 1 and 100),
 prompt text not null check(char_length(prompt) between 1 and 500),
 selected_answer text not null check(char_length(selected_answer)<=300),
 correct_answer text not null check(char_length(correct_answer)<=300),
 is_correct boolean not null,
 hint_used boolean not null default false,
 response_seconds integer not null check(response_seconds between 0 and 86400),
 answered_at timestamptz not null default now(),
 primary key(attempt_id,question_number),
 check(is_correct = (selected_answer=correct_answer))
);
create index mq_answers_skill_idx on public.mq_answers(skill_id);

-- SECURITY DEFINER helpers read only the role/link tables, avoiding RLS recursion.
create function mathquest_private.is_student() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.mq_profiles p where p.id=(select auth.uid()) and p.role='student')
$$;
create function mathquest_private.can_read_student(s uuid) returns boolean language sql stable security definer set search_path='' as $$
 select (s=(select auth.uid()) and mathquest_private.is_student())
 or exists(select 1 from public.mq_parent_links l join public.mq_profiles p on p.id=l.parent_id and p.role='parent' join public.mq_profiles c on c.id=l.student_id and c.role='student' where l.parent_id=(select auth.uid()) and l.student_id=s)
$$;
revoke all on function mathquest_private.is_student() from public;
revoke all on function mathquest_private.can_read_student(uuid) from public;
grant execute on function mathquest_private.is_student() to authenticated;
grant execute on function mathquest_private.can_read_student(uuid) to authenticated;

alter table public.mq_profiles enable row level security;
alter table public.mq_parent_links enable row level security;
alter table public.mq_sessions enable row level security;
alter table public.mq_attempts enable row level security;
alter table public.mq_answers enable row level security;
revoke all on public.mq_profiles,public.mq_parent_links,public.mq_sessions,public.mq_attempts,public.mq_answers from public,anon,authenticated;
grant select on public.mq_profiles,public.mq_parent_links,public.mq_sessions,public.mq_attempts,public.mq_answers to authenticated;
grant insert(id,student_id,entry_kind,device) on public.mq_sessions to authenticated;
grant insert(id,student_id,session_id,mode,question_count,skill_id) on public.mq_attempts to authenticated;
grant insert(attempt_id,question_number,skill_id,topic,prompt,selected_answer,correct_answer,is_correct,hint_used,response_seconds) on public.mq_answers to authenticated;

create policy profile_read on public.mq_profiles for select to authenticated using (id=(select auth.uid()) or mathquest_private.can_read_student(id));
create policy link_read on public.mq_parent_links for select to authenticated using(parent_id=(select auth.uid()) or student_id=(select auth.uid()));
create policy session_read on public.mq_sessions for select to authenticated using(mathquest_private.can_read_student(student_id));
create policy session_create on public.mq_sessions for insert to authenticated with check(student_id=(select auth.uid()) and mathquest_private.is_student());
create policy attempt_read on public.mq_attempts for select to authenticated using(mathquest_private.can_read_student(student_id));
create policy attempt_create on public.mq_attempts for insert to authenticated with check(student_id=(select auth.uid()) and mathquest_private.is_student() and exists(select 1 from public.mq_sessions s where s.id=session_id and s.student_id=(select auth.uid())));
create policy answer_read on public.mq_answers for select to authenticated using(exists(select 1 from public.mq_attempts a where a.id=attempt_id and mathquest_private.can_read_student(a.student_id)));
create policy answer_create on public.mq_answers for insert to authenticated with check(exists(select 1 from public.mq_attempts a where a.id=attempt_id and a.student_id=(select auth.uid()) and mathquest_private.is_student() and a.status='in_progress' and question_number<=a.question_count));

-- Server timestamps and capped client-reported active time. Retry-safe heartbeat sequence.
alter table public.mq_sessions add column heartbeat_seq integer not null default 0 check(heartbeat_seq>=0);
create function mathquest_private.mq_heartbeat(sid uuid, seq integer, seconds integer, closing boolean default false) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.mq_sessions s
 set active_seconds=s.active_seconds+least(greatest(seconds,0),30,greatest(0, floor(extract(epoch from (now()-s.last_seen_at)))::integer+2)),
 last_seen_at=now(), heartbeat_seq=seq, closed_at=case when closing then now() else null end
 where s.id=sid and s.student_id=(select auth.uid()) and mathquest_private.is_student() and seq>s.heartbeat_seq and s.closed_at is null;
end;
$$;
create function mathquest_private.mq_finish_attempt(aid uuid, final_status text) returns void language plpgsql security definer set search_path='' as $$
begin
 if final_status not in ('completed','ended_early') then raise exception 'Invalid status'; end if;
 update public.mq_attempts a set status=final_status, completed_at=now()
 where a.id=aid and a.student_id=(select auth.uid()) and mathquest_private.is_student() and a.status='in_progress'
 and (final_status='ended_early' or a.question_count=(select count(*) from public.mq_answers r where r.attempt_id=a.id));
end;
$$;
revoke all on function mathquest_private.mq_heartbeat(uuid,integer,integer,boolean) from public,anon;
revoke all on function mathquest_private.mq_finish_attempt(uuid,text) from public,anon;
grant execute on function mathquest_private.mq_heartbeat(uuid,integer,integer,boolean) to authenticated;
grant execute on function mathquest_private.mq_finish_attempt(uuid,text) to authenticated;
create function public.mq_heartbeat(sid uuid, seq integer, seconds integer, closing boolean default false) returns void language sql security invoker set search_path='' as $$
 select mathquest_private.mq_heartbeat(sid,seq,seconds,closing)
$$;
create function public.mq_finish_attempt(aid uuid, final_status text) returns void language sql security invoker set search_path='' as $$
 select mathquest_private.mq_finish_attempt(aid,final_status)
$$;
revoke all on function public.mq_heartbeat(uuid,integer,integer,boolean) from public,anon;
revoke all on function public.mq_finish_attempt(uuid,text) from public,anon;
grant execute on function public.mq_heartbeat(uuid,integer,integer,boolean) to authenticated;
grant execute on function public.mq_finish_attempt(uuid,text) to authenticated;
commit;
