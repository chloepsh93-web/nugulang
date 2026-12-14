-- 권한 시나리오 검사. 기대와 다르면 예외로 멈춘다.
\set ON_ERROR_STOP on
insert into auth.users(id,email) values
 ('11111111-1111-1111-1111-111111111111','a@test'),
 ('22222222-2222-2222-2222-222222222222','b@test'),
 ('33333333-3333-3333-3333-333333333333','c@test'),
 ('44444444-4444-4444-4444-444444444444','d@test');
-- 끝난 항목·비공개 항목 준비
insert into public.nugu_events(id,venue_id,title,category,start_date,end_date,source_url)
  select 'e-test-ended', id, '끝난 전시', '전시', '2020-01-01', '2020-02-01', 'https://example.org' from public.nugu_venues limit 1;
insert into public.nugu_events(id,venue_id,title,category,start_date,end_date,source_url,published)
  select 'e-test-draft', id, '비공개', '전시', '2026-01-01', '2099-01-01', 'https://example.org', false from public.nugu_venues limit 1;

create or replace function pg_temp.expect(ok boolean, msg text) returns void language plpgsql as $$
begin if not ok then raise exception '실패: %', msg; end if; raise notice '통과: %', msg; end $$;
create or replace function pg_temp.fails(q text) returns boolean language plpgsql as $$
begin execute q; return false; exception when others then return true; end $$;

-- 1. 첫 로그인: 가명 닉네임 생성(auth.users 트리거 없이)
select pg_temp.expect(not exists (select 1 from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal), 'auth.users 에 트리거 없음');
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111'; select public.nugu_ensure_profile();
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222'; select public.nugu_ensure_profile();
set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333'; select public.nugu_ensure_profile();
set request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444'; select public.nugu_ensure_profile(); select public.nugu_ensure_profile();
reset request.jwt.claim.sub;
reset role;
select pg_temp.expect((select count(*) from public.nugu_profiles where nickname like '관람객%') = 4, '첫 로그인 시 가명 닉네임 생성(중복 없음)');
set role anon;
select pg_temp.expect(pg_temp.fails('select public.nugu_ensure_profile()'), '비회원은 프로필 생성 불가');
reset role;

-- 2. 비회원(anon)
set role anon;
select pg_temp.expect((select count(*) from public.nugu_events_live) = (select count(*) from public.nugu_events_live where id not in ('e-test-ended','e-test-draft')), 'live 뷰에 끝난·비공개 항목 없음');
select pg_temp.expect((select count(*) from public.nugu_events where id='e-test-draft') = 0, '비회원은 비공개 항목 못 봄');
select pg_temp.expect((select count(*) from public.nugu_events_live) >= 40, '공개 항목 열람 가능');
select pg_temp.expect(pg_temp.fails($q$insert into public.nugu_reviews(event_id,user_id,companion,rating,body) values ('e-test-ended','11111111-1111-1111-1111-111111111111','solo',5,'좋아요 좋아요')$q$), '비회원 후기 작성 불가');
select pg_temp.expect(pg_temp.fails($q$update public.nugu_events set title='x'$q$), '비회원 항목 수정 불가');
reset role;

-- 3. 회원 A 후기
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into public.nugu_reviews(event_id,companion,rating,crowd,tags,body)
  select id,'kids',5,2,array['아이가 좋아해요'],'아이랑 가기 좋았어요' from public.nugu_events_live order by id limit 1;
select pg_temp.expect(pg_temp.fails($q$insert into public.nugu_reviews(event_id,companion,rating,body) select id,'solo',4,'두 번째 후기' from public.nugu_events_live order by id limit 1$q$), '같은 항목 중복 후기 불가');
select pg_temp.expect(pg_temp.fails($q$insert into public.nugu_reviews(event_id,companion,rating,body) values ('e-test-draft','solo',4,'비공개 항목 후기')$q$), '비공개 항목 후기 불가');
select pg_temp.expect(pg_temp.fails($q$insert into public.nugu_reviews(event_id,user_id,companion,rating,body) select id,'22222222-2222-2222-2222-222222222222','solo',4,'남의 이름으로' from public.nugu_events_live order by id offset 1 limit 1$q$), '다른 사람 이름으로 후기 불가');
select pg_temp.expect(pg_temp.fails($q$insert into public.nugu_reviews(event_id,companion,rating,body) select id,'solo',9,'별점 범위 밖' from public.nugu_events_live order by id offset 1 limit 1$q$), '별점 범위 검사');
select pg_temp.expect(pg_temp.fails($q$update public.nugu_reviews set hidden=true$q$), '사용자가 숨김 여부 변경 불가');
select pg_temp.expect(pg_temp.fails($q$update public.nugu_events set published=false$q$), '회원 항목 수정 불가');
select pg_temp.expect((select is_mine from public.nugu_reviews_public limit 1), '내 후기 표시');
reset role;

-- 4. 회원 B: 남의 후기 수정·삭제 불가
set role authenticated;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
update public.nugu_reviews set body='바꿔치기 시도' where true;
delete from public.nugu_reviews where true;
reset role;
select pg_temp.expect((select body from public.nugu_reviews limit 1) = '아이랑 가기 좋았어요', '남의 후기 수정·삭제 불가');

-- 5. 신고 3건 → 자동 숨김
do $$ declare rid uuid := (select id from public.nugu_reviews limit 1); u text; begin
  foreach u in array array['22222222-2222-2222-2222-222222222222','33333333-3333-3333-3333-333333333333','44444444-4444-4444-4444-444444444444'] loop
    perform set_config('request.jwt.claim.sub', u, true);
    execute 'set local role authenticated';
    insert into public.nugu_review_reports(review_id, reason) values (rid, '광고');
    execute 'reset role';
  end loop; end $$;
select pg_temp.expect((select hidden from public.nugu_reviews limit 1), '신고 3건이면 자동 숨김');
set role anon; reset request.jwt.claim.sub;
select pg_temp.expect((select count(*) from public.nugu_reviews_public) = 0, '숨긴 후기는 공개 목록에서 빠짐');
reset role;
update public.nugu_reviews set hidden=false;

-- 6. 통계 뷰
set role anon;
select pg_temp.expect((select total from public.nugu_review_stats limit 1) = 1 and (select by_companion->>'kids' from public.nugu_review_stats limit 1) = '1', '동행 통계 집계');
reset role;

-- 7. 기관: 승인 전 일정 제보 불가 → 승인 후 가능
set role authenticated; set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
insert into public.nugu_org_requests(org_name,org_type,contact_name,contact_email) values ('인천문화재단','지자체','홍길동','org@example.org');
select pg_temp.expect(pg_temp.fails($q$insert into public.nugu_submissions(payload) values ('{"title":"x"}')$q$), '승인 전 기관 제보 불가');
select pg_temp.expect(pg_temp.fails($q$update public.nugu_org_requests set status='approved'$q$) or (select status from public.nugu_org_requests limit 1)='pending', '기관 스스로 승인 불가');
reset role;
insert into public.nugu_org_members(user_id, org_name) values ('33333333-3333-3333-3333-333333333333','인천문화재단');
set role authenticated; set request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
insert into public.nugu_submissions(payload) values ('{"title":"겨울 축제"}');
select pg_temp.expect((select count(*) from public.nugu_submissions) = 1, '승인 기관 제보 가능(검수 대기)');
reset role;
set role authenticated; set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select pg_temp.expect((select count(*) from public.nugu_submissions) = 0 and (select count(*) from public.nugu_org_requests) = 0, '다른 기관 신청·제보 열람 불가');

-- 8. 탈퇴: 계정·후기 함께 삭제
select public.nugu_delete_me();
reset role;
select pg_temp.expect((select count(*) from auth.users where id='11111111-1111-1111-1111-111111111111') = 0
  and (select count(*) from public.nugu_reviews) = 0, '탈퇴 시 계정·후기 삭제');

-- 9. keep-alive
set role anon;
select pg_temp.expect(public.nugu_ping() = 1, 'keep-alive 함수');
reset role;
