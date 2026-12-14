-- 누구랑 볼까 — Supabase 스키마 v2 (2026-12-14)
-- 기존 프로젝트의 옛 표(venues, exhibitions …)와 겹치지 않도록 모든 표에 nugu_ 접두를 붙였다.
-- SQL Editor에서 그대로 실행. 여러 번 실행해도 안전하다(if not exists / or replace).

create extension if not exists pgcrypto;

-- ─────────────────────────── 콘텐츠 ───────────────────────────
create table if not exists public.nugu_venues (
  id text primary key check (id ~ '^v-[a-z0-9-]+$'),
  name text not null,
  type text not null check (type in ('museum','art_museum','gallery','theater','culture_center')),
  region text not null check (region in ('서울','인천','경기')),
  district text,
  address text,
  lat double precision,
  lng double precision,
  homepage text,
  hours text,
  closed text,
  amenities jsonb not null default '{}'::jsonb,
  source_url text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.nugu_events (
  id text primary key check (id ~ '^e-[a-z0-9-]+$'),
  venue_id text not null references public.nugu_venues(id) on update cascade,
  title text not null,
  category text not null check (category in ('전시','상설전시','뮤지컬','연극','공연','축제·행사')),
  start_date date,
  end_date date,
  price jsonb not null default '{}'::jsonb,
  discounts jsonb not null default '[]'::jsonb check (jsonb_typeof(discounts) = 'array'),
  docent jsonb,
  origin jsonb,
  companions text[] not null default '{}' check (companions <@ array['solo','parent','friend','date','kids']),
  age_limit text,
  summary text check (char_length(summary) <= 300),
  poster_url text check (poster_url is null or poster_url ~ '^https?://'),
  featured_works jsonb not null default '[]'::jsonb,
  organizer text,
  organizer_type text check (organizer_type is null or organizer_type in ('국공립','지자체','사립','민간기획')),
  source_url text not null,
  booking_url text,
  published boolean not null default true,
  needs_check boolean not null default false,   -- 주간 수집에서 사라졌지만 아직 끝나지 않은 항목
  updated_at timestamptz not null default now(),
  constraint nugu_events_period check (start_date is null or end_date is null or start_date <= end_date)
);
create index if not exists nugu_events_venue_idx on public.nugu_events (venue_id);
create index if not exists nugu_events_end_idx on public.nugu_events (end_date);

-- 끝난 전시는 자동으로 빠진다(Asia/Seoul 기준). 상설(end_date null)은 계속 보인다.
create or replace view public.nugu_events_live with (security_invoker = true) as
  select e.* from public.nugu_events e
  where e.published
    and (e.end_date is null or e.end_date >= (now() at time zone 'Asia/Seoul')::date);

-- ─────────────────────────── 사용자 ───────────────────────────
create table if not exists public.nugu_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 2 and 20),
  created_at timestamptz not null default now()
);

create table if not exists public.nugu_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create or replace function public.nugu_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.nugu_admins where user_id = auth.uid());
$$;

-- 첫 로그인 때 앱이 호출해 가명 닉네임을 만든다(개인정보 최소 수집).
-- 같은 Supabase 프로젝트를 다른 서비스와 함께 쓰므로 auth.users 에 트리거를 달지 않는다.
create or replace function public.nugu_ensure_profile() returns text
language plpgsql security definer set search_path = public as $$
declare nick text;
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  insert into public.nugu_profiles (id, nickname)
  values (auth.uid(), '관람객' || lpad((floor(random() * 10000))::int::text, 4, '0'))
  on conflict (id) do nothing;
  select nickname into nick from public.nugu_profiles where id = auth.uid();
  return nick;
end $$;

-- 탈퇴: 본인 계정과 후기·신청 내역을 함께 지운다.
create or replace function public.nugu_delete_me() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception '로그인이 필요해요'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ─────────────────────────── 후기 ───────────────────────────
create table if not exists public.nugu_reviews (
  id uuid primary key default gen_random_uuid(),
  event_id text not null references public.nugu_events(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  companion text not null check (companion in ('solo','parent','friend','date','kids')),
  rating smallint not null check (rating between 1 and 5),
  crowd smallint check (crowd between 1 and 3),
  stay_minutes smallint check (stay_minutes between 10 and 600),
  tags text[] not null default '{}' check (cardinality(tags) <= 5),
  body text not null check (char_length(btrim(body)) between 5 and 300),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);
create index if not exists nugu_reviews_event_idx on public.nugu_reviews (event_id) where not hidden;

-- 하루 20건 제한(도배 방지)
create or replace function public.nugu_review_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.nugu_reviews
      where user_id = new.user_id and created_at > now() - interval '1 day') >= 20 then
    raise exception '하루에 남길 수 있는 후기 수를 넘었어요';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists nugu_review_guard on public.nugu_reviews;
create trigger nugu_review_guard before insert or update on public.nugu_reviews
  for each row execute function public.nugu_review_guard();

create table if not exists public.nugu_review_reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.nugu_reviews(id) on delete cascade,
  reporter uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (review_id, reporter)
);
-- 신고 3건이 쌓이면 관리자가 볼 때까지 자동으로 숨긴다.
create or replace function public.nugu_report_autohide() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.nugu_review_reports where review_id = new.review_id) >= 3 then
    update public.nugu_reviews set hidden = true where id = new.review_id;
  end if;
  return new;
end $$;
drop trigger if exists nugu_report_autohide on public.nugu_review_reports;
create trigger nugu_report_autohide after insert on public.nugu_review_reports
  for each row execute function public.nugu_report_autohide();

-- 공개 후기 목록(닉네임 포함, 작성자 id는 내보내지 않음)
create or replace view public.nugu_reviews_public with (security_invoker = true) as
  select r.id, r.event_id, r.companion, r.rating, r.crowd, r.stay_minutes, r.tags, r.body,
         r.created_at, p.nickname, (r.user_id = auth.uid()) as is_mine
  from public.nugu_reviews r
  left join public.nugu_profiles p on p.id = r.user_id
  where not r.hidden;

-- 이벤트별 동행 통계(추천 정렬에 사용)
create or replace view public.nugu_review_stats with (security_invoker = true) as
  with c as (
    select event_id, companion, count(*) as n, round(avg(rating)::numeric, 2) as a, sum(rating) as s
    from public.nugu_reviews where not hidden group by event_id, companion
  )
  select event_id,
         sum(n)::int as total,
         round(sum(s)::numeric / sum(n), 1) as rating,
         jsonb_object_agg(companion, n) as by_companion,
         jsonb_object_agg(companion, a) as avg_by_companion
  from c group by event_id;

-- ─────────────────────────── 기관 계정 ───────────────────────────
create table if not exists public.nugu_org_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  org_name text not null check (char_length(org_name) between 2 and 60),
  org_type text not null check (org_type in ('국공립','지자체','사립','민간기획')),
  contact_name text not null check (char_length(contact_name) between 2 and 30),
  contact_email text not null check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  homepage text check (homepage is null or homepage ~ '^https?://'),
  message text check (char_length(message) <= 500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.nugu_org_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  org_name text not null,
  venue_ids text[] not null default '{}',
  approved_at timestamptz not null default now()
);

-- 기관이 올린 일정은 바로 공개하지 않고 검수 대기열에 쌓는다.
create table if not exists public.nugu_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text,
  created_at timestamptz not null default now()
);

create table if not exists public.nugu_import_log (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  source text not null,
  venues int, events int, added int, changed int, missing int,
  note text
);

-- keep-alive 용 가벼운 조회(무료 요금제 7일 정지 방지)
create or replace function public.nugu_ping() returns int language sql stable as $$ select 1 $$;

-- ─────────────────────────── 권한(RLS) ───────────────────────────
alter table public.nugu_venues enable row level security;
alter table public.nugu_events enable row level security;
alter table public.nugu_profiles enable row level security;
alter table public.nugu_admins enable row level security;
alter table public.nugu_reviews enable row level security;
alter table public.nugu_review_reports enable row level security;
alter table public.nugu_org_requests enable row level security;
alter table public.nugu_org_members enable row level security;
alter table public.nugu_submissions enable row level security;
alter table public.nugu_import_log enable row level security;

drop policy if exists "누구나 시설 열람" on public.nugu_venues;
create policy "누구나 시설 열람" on public.nugu_venues for select using (true);

drop policy if exists "누구나 공개 항목 열람" on public.nugu_events;
create policy "누구나 공개 항목 열람" on public.nugu_events for select using (published or public.nugu_is_admin());

drop policy if exists "닉네임 열람" on public.nugu_profiles;
create policy "닉네임 열람" on public.nugu_profiles for select using (true);
drop policy if exists "본인 닉네임 수정" on public.nugu_profiles;
create policy "본인 닉네임 수정" on public.nugu_profiles for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "관리자 본인 확인" on public.nugu_admins;
create policy "관리자 본인 확인" on public.nugu_admins for select using (user_id = auth.uid());

drop policy if exists "공개 후기 열람" on public.nugu_reviews;
create policy "공개 후기 열람" on public.nugu_reviews for select
  using (not hidden or user_id = auth.uid() or public.nugu_is_admin());
drop policy if exists "본인 후기 작성" on public.nugu_reviews;
create policy "본인 후기 작성" on public.nugu_reviews for insert to authenticated
  with check (user_id = auth.uid() and hidden = false
              and exists (select 1 from public.nugu_events e where e.id = event_id and e.published));
drop policy if exists "본인 후기 수정" on public.nugu_reviews;
create policy "본인 후기 수정" on public.nugu_reviews for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "본인 후기 삭제" on public.nugu_reviews;
create policy "본인 후기 삭제" on public.nugu_reviews for delete to authenticated
  using (user_id = auth.uid() or public.nugu_is_admin());
drop policy if exists "신고 작성" on public.nugu_review_reports;
create policy "신고 작성" on public.nugu_review_reports for insert to authenticated with check (reporter = auth.uid());
drop policy if exists "신고 열람" on public.nugu_review_reports;
create policy "신고 열람" on public.nugu_review_reports for select using (reporter = auth.uid() or public.nugu_is_admin());

drop policy if exists "기관 신청" on public.nugu_org_requests;
create policy "기관 신청" on public.nugu_org_requests for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');
drop policy if exists "기관 신청 열람" on public.nugu_org_requests;
create policy "기관 신청 열람" on public.nugu_org_requests for select using (user_id = auth.uid() or public.nugu_is_admin());
drop policy if exists "기관 신청 처리" on public.nugu_org_requests;
create policy "기관 신청 처리" on public.nugu_org_requests for update using (public.nugu_is_admin()) with check (true);

drop policy if exists "기관 회원 열람" on public.nugu_org_members;
create policy "기관 회원 열람" on public.nugu_org_members for select using (user_id = auth.uid() or public.nugu_is_admin());
drop policy if exists "기관 회원 관리" on public.nugu_org_members;
create policy "기관 회원 관리" on public.nugu_org_members for all using (public.nugu_is_admin()) with check (public.nugu_is_admin());

drop policy if exists "기관 일정 제보" on public.nugu_submissions;
create policy "기관 일정 제보" on public.nugu_submissions for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending'
              and exists (select 1 from public.nugu_org_members m where m.user_id = auth.uid()));
drop policy if exists "제보 열람" on public.nugu_submissions;
create policy "제보 열람" on public.nugu_submissions for select using (user_id = auth.uid() or public.nugu_is_admin());
drop policy if exists "제보 처리" on public.nugu_submissions;
create policy "제보 처리" on public.nugu_submissions for update using (public.nugu_is_admin()) with check (true);

drop policy if exists "수집 기록 관리자 열람" on public.nugu_import_log;
create policy "수집 기록 관리자 열람" on public.nugu_import_log for select using (public.nugu_is_admin());

-- 컬럼 단위 권한: 사용자가 hidden·user_id 를 바꾸지 못하게 한다.
revoke update on public.nugu_reviews from anon, authenticated;
grant update (companion, rating, crowd, stay_minutes, tags, body) on public.nugu_reviews to authenticated;
revoke update on public.nugu_profiles from anon, authenticated;
grant update (nickname) on public.nugu_profiles to authenticated;
revoke insert, update, delete on public.nugu_venues, public.nugu_events, public.nugu_import_log from anon, authenticated;
revoke execute on function public.nugu_delete_me() from anon;
grant execute on function public.nugu_delete_me() to authenticated;
revoke execute on function public.nugu_ensure_profile() from public, anon;
grant execute on function public.nugu_ensure_profile() to authenticated;
grant select on public.nugu_events_live, public.nugu_reviews_public, public.nugu_review_stats to anon, authenticated;
