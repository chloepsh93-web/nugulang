# 누구랑 볼까

같이 가는 사람(혼자·부모님·친구·연인·아이)을 기준으로 서울·인천·경기 전시와 공연을 추천하고, 내 조건에 맞는 실제 혜택가를 계산해 주는 문화예술 정보 서비스.

- 데이터: 시설 32곳, 전시·공연 49건 (2026-12-14 기준, 각 기관 공식 페이지 근거)
- 구조: 정적 웹(GitHub Pages) + Supabase(Postgres·로그인) · 빌드 도구 없음
- 설정값이 비어 있으면 **체험판 모드**(내장 데이터 + 이 기기 저장)로 그대로 동작

## 폴더

| 경로 | 내용 |
|---|---|
| `web/` | 배포되는 사이트 전체 (`index.html`, `js/`, `css/`, `data/`) |
| `web/js/core.js` | 순수 로직: 동행 적합도, 혜택가, 필터·정렬, 날짜, 출신 권역 |
| `web/js/store.js` | 데이터 접근: 체험판(localStorage) ↔ 실서비스(Supabase) |
| `web/js/views.js`, `app.js` | 화면 13종(첫 화면 동행 선택 포함)과 라우터 |
| `data/raw/` | 금요일 수집 JSON 원본 |
| `scripts/` | 데이터 검사·빌드, 주간 반영, keep-alive, 배포 설정 주입 |
| `supabase/01_schema.sql` | 표·뷰·권한(RLS) — 기존 표와 겹치지 않게 `nugu_` 접두사 |
| `supabase/02_seed.sql` | 첫 데이터 (빌드 때 자동 생성) |
| `supabase/functions/naver-auth/` | 네이버 로그인 다리 |
| `.github/workflows/` | 배포(Pages), 금요일 반영, 화요일 깨우기 |
| `tests/` | 로직·검사기·화면 28개, DB 권한 25개 |
| `docs/data-spec.md` | 수집 JSON 형식 |

## 로컬에서

```bash
npm install
npm run build        # data/raw → web/data, 공개 CSV, 02_seed.sql
npm test             # 로직·화면 테스트
npm run test:db      # 로컬 PostgreSQL 16 필요
npm run serve        # http://localhost:8080
```

## 배포 순서 (계정 작업 포함)

변수를 넣기 전에는 체험판으로 공개되고, Supabase 변수를 넣는 순간 실서비스로 바뀐다. 그래서 1 → 2 순서로 열어 두고 3~5를 마친 뒤 6에서 전환한다.

1. **GitHub 저장소**: 빈 공개 저장소 `nugulang` 생성(README·.gitignore 없이) 후 이 폴더를 push
2. **Pages**: Settings > Pages > Source를 GitHub Actions로 → `https://<계정>.github.io/nugulang/`에 체험판 공개
3. **Supabase** (기존 프로젝트 `ljjggzyytrqmcejgxcwm`, 서울)
   - 일시 정지 상태면 Restore
   - SQL Editor에서 `01_schema.sql` → `02_seed.sql` 실행(여러 번 실행해도 안전). 새로 만드는 것은 `nugu_` 표·뷰·함수뿐이고 기존 표와 `auth.users`에는 트리거를 달지 않는다(닉네임은 첫 로그인 때 `nugu_ensure_profile()`로 생성).
   - Authentication > URL Configuration: Redirect URLs에 배포 주소 추가(Site URL은 다른 서비스가 쓰고 있으면 그대로 둔다)
4. **카카오 로그인**
   - developers.kakao.com 앱 생성 → 카카오 로그인 켜기 → Redirect URI `https://ljjggzyytrqmcejgxcwm.supabase.co/auth/v1/callback`
   - 동의 항목은 닉네임만 — 이메일 받지 않음
   - Supabase Authentication > Sign In / Providers > Kakao에 REST API 키·Client Secret 입력, 'Allow users without an email' 켜기
5. **네이버 로그인**
   - developers.naver.com 애플리케이션 등록(네이버 로그인, 제공 정보 최소) → Callback URL `https://ljjggzyytrqmcejgxcwm.supabase.co/functions/v1/naver-auth/callback`
   - `supabase secrets set NAVER_CLIENT_ID=… NAVER_CLIENT_SECRET=… NAUTH_STATE_SECRET=<긴 임의 문자열> ALLOWED_REDIRECTS=https://<계정>.github.io/nugulang/`
   - `supabase functions deploy naver-auth --no-verify-jwt`
6. **실서비스 전환**: Settings > Secrets and variables > Actions
   - Variables: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SITE_URL`, `CONTACT_EMAIL`
   - Secret: `SUPABASE_SERVICE_ROLE_KEY` (주간 반영용, 절대 웹에 넣지 않음)
   - Actions > 웹 배포 > Run workflow
7. 첫 운영자 지정 (SQL Editor): `insert into nugu_admins(user_id) values ('<내 auth user id>');`

Supabase 변수가 없으면 금요일 반영·화요일 깨우기 작업은 실패하지 않고 건너뛴다.

## 매주 할 일

- 금요일: 수집 JSON을 `data/raw/<날짜>.json`으로 올리면 검사 → 비교 → 반영이 자동으로 돈다. 검사에 걸리면 반영하지 않고 실패로 남는다.
- 이번 수집에 빠진 항목은 지우지 않고 `needs_check=true`로 표시된다 → `docs/operations.md` 참고.
- 화요일: keep-alive가 자동 실행(무료 플랜 7일 정지 방지).

## 원칙

- 이미지: 포스터·대표 작품은 복사하지 않고 원본 주소로 보여 주며 출처를 표기. 요청 시 즉시 내림. 후기 사진은 받지 않음.
- 개인정보: 가명 닉네임, 혜택 조건은 기기에만 저장, 탈퇴 시 후기까지 삭제.
- 데이터 공개: `web/data/open/`의 CSV·JSON (출처 표기 조건).
