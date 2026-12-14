# 운영 안내

모든 작업은 Supabase 대시보드(Table Editor / SQL Editor)에서 한다. 운영자는 `nugu_admins`에 등록된 계정.

## 매주 (금요일 반영 뒤 10분)

```sql
-- 이번 반영 결과
select * from nugu_import_log order by ran_at desc limit 3;
-- 이번 수집에 빠진 항목: 공식 페이지 확인 후 내리거나(published=false) 표시만 해제
select id, title, end_date, source_url from nugu_events where needs_check order by end_date;
update nugu_events set published = false where id = '<id>';
update nugu_events set needs_check = false where id = '<id>';
```

## 후기 신고

신고 3건이 쌓이면 자동으로 숨겨진다. 확인 후 되살리거나 둔다.

```sql
select r.id, r.body, count(p.*) reports from nugu_reviews r join nugu_review_reports p on p.review_id = r.id
group by r.id order by reports desc;
update nugu_reviews set hidden = false where id = '<id>';   -- 문제없으면 되살리기
```

## 기관 계정

```sql
select * from nugu_org_requests where status = 'pending';
-- 승인: 기관 홈페이지·업무 메일 도메인을 확인한 뒤
insert into nugu_org_members(user_id, org_name, venue_ids) values ('<user_id>', '<기관명>', '{v-...}');
update nugu_org_requests set status = 'approved' where id = '<id>';
-- 기관이 보낸 일정
select * from nugu_submissions where status = 'pending';
```

제보는 공식 페이지와 대조한 뒤 다음 금요일 수집 JSON에 넣어 반영한다(데이터 경로를 하나로 유지).

## 이미지 삭제 요청

`nugu_events.poster_url` 또는 `featured_works`의 해당 이미지를 null로 바꾸고, 다음 수집 JSON에서도 빼 둔다.

## 개인정보 요청

열람·삭제 요청은 `CONTACT_EMAIL`로 받는다. 탈퇴는 이용자가 직접 할 수 있고, 운영자 대응이 필요하면 Authentication > Users에서 해당 사용자를 지우면 후기까지 함께 삭제된다.
