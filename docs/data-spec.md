# 누구랑 볼까 — 데이터 규격 (seed·주간 수집 공통)

파일 하나 = `{ "collected_at": "YYYY-MM-DD", "venues": [...], "items": [...] }`

## venues[]
| 필드 | 타입 | 설명 |
|---|---|---|
| id | string | `v-<지역코드>-<영문슬러그>` 예: `v-sel-mmca-seoul`, 지역코드 sel/ich/ggi |
| name | string | 공식 명칭 |
| type | enum | museum(박물관) · art_museum(미술관) · gallery(전시장·갤러리) · theater(공연장) · culture_center(복합문화공간) |
| region | enum | 서울 · 인천 · 경기 |
| district | string | 구·시·군 (예: 종로구, 미추홀구, 수원시) |
| address | string | 도로명 주소 |
| lat, lng | number\|null | 확실할 때만 |
| homepage | string | 공식 사이트 |
| hours | string | 운영시간 요약 |
| closed | string | 휴관일 |
| amenities | object | wheelchair, stroller, nursing_room, parking, kids_zone, cafe, locker (true/false/null=모름) |
| source_url | string | 위 정보 근거 페이지 |

## items[]
| 필드 | 타입 | 설명 |
|---|---|---|
| id | string | `e-<venue슬러그>-<영문슬러그>` |
| venue_id | string | venues.id |
| title | string | 공식 제목 |
| category | enum | 전시 · 상설전시 · 뮤지컬 · 연극 · 공연 · 축제·행사 |
| start_date | YYYY-MM-DD\|null | |
| end_date | YYYY-MM-DD\|null | 상설은 null |
| price | object | `{ "base": 정가(원, 무료=0), "note": "성인 기준 등" }` |
| discounts | array | `{ "type": youth\|senior\|disabled\|veteran\|culture_day\|nuri_card\|student\|child\|resident\|group, "label": "만65세 이상", "price": 원 또는 null, "rate": 0~1 또는 null, "condition": "증빙 등" }` |
| docent | object | `{ "available": bool\|null, "schedule": "평일 11시·14시" }` |
| origin | object | `{ "countries": ["KR","FR"], "theme": "다국적 단체전일 때 주제" }` ISO 3166-1 alpha-2 |
| companions | array | 편집 추천 동행: solo · parent · friend · date · kids |
| age_limit | string\|null | 관람 연령 |
| summary | string | 자체 문장 2문장 이내(공식 소개문 복사 금지) |
| poster_url | string\|null | 공식 페이지의 포스터 이미지 원본 URL(링크만, 복사·호스팅 안 함) |
| featured_works | array | `{ "title", "artist", "year", "image_url"\|null }` 최대 3 |
| organizer | string | 주최 |
| organizer_type | enum | 국공립 · 지자체 · 사립 · 민간기획 |
| source_url | string | 근거 공식 페이지 |
| booking_url | string\|null | 예매 페이지 |
