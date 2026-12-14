// 누구랑 볼까 — 순수 로직 (브라우저·Node 공용, DOM 의존 없음)
// 날짜는 모두 Asia/Seoul 기준 'YYYY-MM-DD' 문자열로 다룬다.

export const COMPANIONS = [
  { id: 'solo', label: '혼자', phrase: '혼자 조용히' },
  { id: 'parent', label: '부모님과', phrase: '부모님과 함께' },
  { id: 'friend', label: '친구와', phrase: '친구랑 같이' },
  { id: 'date', label: '연인과', phrase: '연인과 데이트' },
  { id: 'kids', label: '아이와', phrase: '아이 손잡고' },
];
export const COMPANION_IDS = COMPANIONS.map((c) => c.id);
export const companionLabel = (id) => COMPANIONS.find((c) => c.id === id)?.label ?? id;

export const CATEGORIES = ['전시', '상설전시', '뮤지컬', '연극', '공연', '축제·행사'];
export const REGIONS = ['서울', '인천', '경기'];

export const VENUE_TYPES = {
  museum: '박물관', art_museum: '미술관', gallery: '전시장', theater: '공연장', culture_center: '복합문화공간',
};

export const AMENITIES = {
  wheelchair: '휠체어 이용', stroller: '유모차 대여', nursing_room: '수유실', parking: '주차',
  kids_zone: '어린이 공간', cafe: '카페', locker: '물품보관함',
};

// ---------- 날짜 ----------
export function todayKST(now = new Date()) {
  const kst = new Date(now.getTime() + 9 * 3600 * 1000);
  return kst.toISOString().slice(0, 10);
}
const toUTC = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
export const daysBetween = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 86400000);
export function addDays(d, n) {
  return new Date(toUTC(d) + n * 86400000).toISOString().slice(0, 10);
}
export function weekday(d) { return new Date(toUTC(d)).getUTCDay(); } // 0=일
export function isLastWednesday(d) {
  return weekday(d) === 3 && addDays(d, 7).slice(5, 7) !== d.slice(5, 7);
}
export function formatDate(d) {
  if (!d) return '';
  return `${+d.slice(5, 7)}.${+d.slice(8, 10)}`;
}
export function formatPeriod(item) {
  if (!item.start_date && !item.end_date) return '상시 운영';
  if (!item.end_date) return `${item.start_date.slice(0, 4)}.${formatDate(item.start_date)}부터 상시`;
  if (item.start_date === item.end_date) return `${item.start_date.slice(0, 4)}.${formatDate(item.start_date)} 하루`;
  const s = item.start_date ? `${item.start_date.slice(2, 4)}.${formatDate(item.start_date)}` : '';
  return `${s} ~ ${item.end_date.slice(2, 4)}.${formatDate(item.end_date)}`;
}

// 상태: ended | upcoming | ending | running | permanent
export function eventStatus(item, today) {
  if (item.end_date && item.end_date < today) return { key: 'ended', label: '종료' };
  if (item.start_date && item.start_date > today) {
    const d = daysBetween(today, item.start_date);
    return { key: 'upcoming', label: d <= 1 ? '내일 시작' : `${d}일 뒤 시작`, days: d };
  }
  if (!item.end_date) return { key: 'permanent', label: '상시' };
  const left = daysBetween(today, item.end_date);
  if (left <= 14) return { key: 'ending', label: left === 0 ? '오늘 마감' : `D-${left}`, days: left };
  return { key: 'running', label: '진행 중', days: left };
}
export const isLive = (item, today) => eventStatus(item, today).key !== 'ended';

// ---------- 출신 권역 ----------
const REGION_OF = {
  KR: '한국',
  CN: '동아시아', JP: '동아시아', TW: '동아시아', HK: '동아시아', MN: '동아시아', KP: '동아시아',
  VN: '동남·남아시아', ID: '동남·남아시아', MY: '동남·남아시아', SG: '동남·남아시아', TH: '동남·남아시아',
  PH: '동남·남아시아', PK: '동남·남아시아', IN: '동남·남아시아', BD: '동남·남아시아', KH: '동남·남아시아',
  MM: '동남·남아시아', LA: '동남·남아시아', NP: '동남·남아시아', LK: '동남·남아시아',
  US: '북미', CA: '북미',
  MX: '중남미', BR: '중남미', AR: '중남미', CL: '중남미', CO: '중남미', PE: '중남미', CU: '중남미',
  AU: '오세아니아', NZ: '오세아니아',
};
const EUROPE = 'GB FR DE CH ES PL RU AT IT NL BE SE NO DK FI PT GR IE CZ HU RO UA TR IS LU HR RS SK SI BG LT LV EE'.split(' ');
EUROPE.forEach((c) => { REGION_OF[c] = '유럽'; });
export const ORIGIN_REGIONS = ['한국', '동아시아', '동남·남아시아', '유럽', '북미', '중남미', '오세아니아', '중동·아프리카'];
export const regionOfCountry = (code) => REGION_OF[code] ?? '중동·아프리카';

const COUNTRY_KO = {
  KR: '한국', CN: '중국', JP: '일본', TW: '대만', HK: '홍콩', VN: '베트남', ID: '인도네시아', MY: '말레이시아',
  SG: '싱가포르', TH: '태국', PH: '필리핀', PK: '파키스탄', IN: '인도', US: '미국', CA: '캐나다', BR: '브라질',
  MX: '멕시코', GB: '영국', FR: '프랑스', DE: '독일', CH: '스위스', ES: '스페인', PL: '폴란드', RU: '러시아',
  AT: '오스트리아', IT: '이탈리아', NL: '네덜란드', BE: '벨기에', AU: '호주',
};
export const countryName = (c) => COUNTRY_KO[c] ?? c;

export function originInfo(item) {
  const countries = item.origin?.countries ?? [];
  const regions = [...new Set(countries.map(regionOfCountry))];
  const multinational = regions.length >= 2 && countries.length >= 3;
  let label;
  if (!countries.length) label = '정보 없음';
  else if (multinational && item.origin?.theme) label = `다국적 · ${item.origin.theme}`;
  else label = regions.join(' · ');
  return { countries, regions, multinational, label };
}

// ---------- 가격·혜택 ----------
// profile: { age: 'adult'|'youth'|'child'|'senior', disabled, veteran, nuri, student, residence: {region, district} }
export const DEFAULT_PROFILE = { age: 'adult', disabled: false, veteran: false, nuri: false, student: false, residence: null };

function cultureDayApplies(label, date) {
  if (weekday(date) !== 3) return false;
  if (/매주\s*수요일/.test(label)) return true;
  if (/마지막\s*수요일/.test(label)) return isLastWednesday(date);
  return isLastWednesday(date); // 표기가 불분명하면 정부 기준(매월 마지막 수요일)
}

function residentApplies(label, residence) {
  if (!residence) return false;
  const { region, district } = residence;
  if (district) {
    const stem = district.replace(/(특별자치시|광역시|시|군|구)$/, '');
    if (stem.length >= 2 && label.includes(stem)) return true;
  }
  if (region === '경기' && /경기도민/.test(label)) return true;
  if (region === '인천' && /인천(광역)?시민/.test(label)) return true;
  if (region === '서울' && /서울(특별)?시민/.test(label)) return true;
  return false;
}

export function discountApplies(d, profile, date) {
  switch (d.type) {
    case 'youth': return profile.age === 'youth';
    case 'child': return profile.age === 'child';
    case 'senior': return profile.age === 'senior';
    case 'disabled': return !!profile.disabled;
    case 'veteran': return !!profile.veteran;
    case 'nuri_card': return !!profile.nuri;
    case 'student': return !!profile.student;
    case 'culture_day': return !!date && cultureDayApplies(d.label ?? '', date);
    case 'resident': return residentApplies(d.label ?? '', profile.residence);
    default: return false; // group 등은 개인 계산에서 제외
  }
}

export function discountedPrice(base, d) {
  if (d.price != null) return d.price;
  if (d.rate != null && base != null) return Math.round((base * (1 - d.rate)) / 100) * 100;
  return null;
}

// 반환: { base, price, applied: [discount]|[], free, unknown }
export function bestPrice(item, profile = DEFAULT_PROFILE, date = null) {
  const base = item.price?.base;
  if (base == null) return { base: null, price: null, applied: [], free: false, unknown: true };
  if (base === 0) return { base: 0, price: 0, applied: [], free: true, unknown: false };
  let best = { price: base, applied: [] };
  for (const d of item.discounts ?? []) {
    if (!discountApplies(d, profile, date)) continue;
    const p = discountedPrice(base, d);
    if (p != null && p < best.price) best = { price: p, applied: [d] };
  }
  return { base, price: best.price, applied: best.applied, free: best.price === 0, unknown: false };
}

export function formatWon(n) {
  if (n == null) return '가격 확인 필요';
  if (n === 0) return '무료';
  return `${n.toLocaleString('ko-KR')}원`;
}

// ---------- 동행 적합도 ----------
const MIN_AGE_KIDS_BLOCK = /(미취학|초등학생 이상|[89]세 이상|1[0-9]세 이상|중학생|청소년 이상)/;
const MIN_AGE_KIDS_SOFT = /(48개월|만\s*[4-7]세|7세 이상)/;

// stats: { total, by: {solo: n, ...}, avg: {solo: 4.2, ...} } 후기 집계 (없으면 null)
export function companionFit(item, venue, companion, stats = null) {
  if (!companion) return { score: 0, reasons: [], warnings: [] };
  let score = 40;
  const reasons = [];
  const warnings = [];
  const am = venue?.amenities ?? {};
  const editorial = (item.companions ?? []).includes(companion);
  if (editorial) { score += 25; reasons.push('편집팀 추천'); }

  const cat = item.category;
  const docent = item.docent?.available === true;
  const nightOpen = /(2[01]:00|야간)/.test(venue?.hours ?? '');

  if (companion === 'kids') {
    if (am.kids_zone) { score += 10; reasons.push('어린이 공간'); }
    if (am.nursing_room) { score += 6; reasons.push('수유실'); }
    if (am.stroller) { score += 6; reasons.push('유모차 대여'); }
    if (cat === '축제·행사') score += 5;
    const age = item.age_limit ?? '';
    if (MIN_AGE_KIDS_BLOCK.test(age)) { score -= 30; warnings.push(`관람 연령: ${age}`); }
    else if (MIN_AGE_KIDS_SOFT.test(age)) { score -= 8; warnings.push(`관람 연령: ${age}`); }
  } else if (companion === 'parent') {
    if (am.wheelchair) { score += 8; reasons.push('휠체어 이용'); }
    if (am.parking) { score += 6; reasons.push('주차 가능'); }
    if (docent) { score += 8; reasons.push('해설 프로그램'); }
    if ((item.discounts ?? []).some((d) => d.type === 'senior')) { score += 5; reasons.push('경로 할인'); }
  } else if (companion === 'solo') {
    if (docent) { score += 8; reasons.push('해설 프로그램'); }
    if (cat === '전시' || cat === '상설전시') score += 8;
    if (item.price?.base === 0) { score += 4; reasons.push('무료라 부담 없음'); }
  } else if (companion === 'date') {
    if (cat === '뮤지컬' || cat === '공연' || cat === '연극') score += 8;
    if (nightOpen) { score += 7; reasons.push('야간 개장'); }
    if (am.cafe) { score += 4; reasons.push('카페'); }
  } else if (companion === 'friend') {
    if (cat === '축제·행사' || cat === '전시') score += 7;
    if (am.cafe) { score += 3; reasons.push('카페'); }
  }

  if (stats && stats.total > 0) {
    const n = stats.by?.[companion] ?? 0;
    const share = n / stats.total;
    // 후기 수가 적을 때 과대평가하지 않도록 사전값(0.2)과 섞는다
    const smoothed = (n + 0.2 * 5) / (stats.total + 5);
    score += Math.round((smoothed - 0.2) * 60);
    const avg = stats.avg?.[companion];
    if (avg != null && n >= 2) score += Math.round((avg - 3.5) * 6);
    if (n >= 2) reasons.push(`후기 ${stats.total}건 중 ${n}건이 ${companionLabel(companion)}`);
    else if (n === 1) reasons.push(`${companionLabel(companion)} 다녀온 후기 1건`);
    else if (share === 0 && stats.total >= 5) warnings.push(`${companionLabel(companion)} 후기는 아직 없어요`);
  }
  // '덜 맞아요'는 안 맞는 근거(경고)가 있거나 후기가 충분할 때만 말한다.
  // 근거가 부족해서 점수가 낮은 것과 실제로 안 맞는 것은 다르다(좋은 후기 1건이 '덜 맞아요'가 되면 안 됨).
  const enoughReviews = (stats?.total ?? 0) >= 3;
  const unknown = !warnings.length && (!reasons.length || (score < 55 && !enoughReviews));
  return { score: Math.max(0, Math.min(100, score)), reasons: reasons.slice(0, 3), warnings, unknown };
}

// ---------- 검색·필터·정렬 ----------
export const SORTS = {
  fit: '동행 추천순',
  ending: '마감 임박순',
  price: '가격 낮은순',
  new: '최근 시작순',
};

function textMatch(item, venue, q) {
  if (!q) return true;
  const hay = [item.title, item.summary, venue?.name, venue?.district, item.organizer,
    ...(item.featured_works ?? []).map((w) => `${w.title} ${w.artist ?? ''}`)].join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => hay.includes(t));
}

// f: { q, companion, regions[], categories[], origins[], free, docent, maxPrice, status: 'all'|'now'|'ending'|'upcoming', includeEnded }
export function filterEvents(items, venuesById, f, ctx) {
  const { today, profile, date } = ctx;
  return items.filter((it) => {
    const v = venuesById[it.venue_id];
    const st = eventStatus(it, today);
    if (st.key === 'ended' && !f.includeEnded) return false;
    if (f.status === 'now' && !['running', 'ending', 'permanent'].includes(st.key)) return false;
    if (f.status === 'ending' && st.key !== 'ending') return false;
    if (f.status === 'upcoming' && st.key !== 'upcoming') return false;
    if (f.regions?.length && !f.regions.includes(v?.region)) return false;
    if (f.categories?.length && !f.categories.includes(it.category)) return false;
    if (f.origins?.length) {
      const o = originInfo(it);
      if (!o.regions.some((r) => f.origins.includes(r))) return false;
    }
    if (f.docent && it.docent?.available !== true) return false;
    const bp = bestPrice(it, profile, date);
    if (f.free && bp.price !== 0) return false;
    if (f.maxPrice != null && (bp.price == null || bp.price > f.maxPrice)) return false;
    if (f.companion === 'kids' && f.strictKids) {
      if (MIN_AGE_KIDS_BLOCK.test(it.age_limit ?? '')) return false;
    }
    return textMatch(it, v, f.q);
  });
}

export function sortEvents(items, venuesById, sort, ctx) {
  const { today, profile, date, companion, statsById } = ctx;
  const keyed = items.map((it) => {
    const st = eventStatus(it, today);
    const fit = companionFit(it, venuesById[it.venue_id], companion, statsById?.[it.id]);
    const bp = bestPrice(it, profile, date);
    return { it, st, fit, bp };
  });
  const endKey = (k) => (k.it.end_date ? daysBetween(today, k.it.end_date) : 99999);
  const cmp = {
    fit: (a, b) => b.fit.score - a.fit.score || endKey(a) - endKey(b),
    ending: (a, b) => endKey(a) - endKey(b) || b.fit.score - a.fit.score,
    price: (a, b) => (a.bp.price ?? 1e9) - (b.bp.price ?? 1e9) || endKey(a) - endKey(b),
    new: (a, b) => (b.it.start_date ?? '0000').localeCompare(a.it.start_date ?? '0000'),
  }[sort] ?? (() => 0);
  return keyed.sort(cmp);
}

// ---------- 후기 집계 ----------
export function aggregateReviews(reviews) {
  const out = {};
  for (const r of reviews) {
    const s = (out[r.event_id] ??= { total: 0, by: {}, sum: {}, avg: {}, rating: 0, ratingSum: 0 });
    s.total += 1;
    s.by[r.companion] = (s.by[r.companion] ?? 0) + 1;
    s.sum[r.companion] = (s.sum[r.companion] ?? 0) + (r.rating ?? 0);
    s.ratingSum += r.rating ?? 0;
  }
  for (const s of Object.values(out)) {
    for (const k of Object.keys(s.by)) s.avg[k] = +(s.sum[k] / s.by[k]).toFixed(2);
    s.rating = +(s.ratingSum / s.total).toFixed(1);
    delete s.sum; delete s.ratingSum;
  }
  return out;
}

export const REVIEW_TAGS = ['조용해요', '사진 찍기 좋아요', '설명이 친절해요', '아이가 좋아해요', '걷기 편해요', '오래 머물러요', '데이트 코스', '줄이 길어요'];
export const CROWD = { 1: '한산', 2: '보통', 3: '붐빔' };

export function validateReview(r) {
  const errs = [];
  if (!COMPANION_IDS.includes(r.companion)) errs.push('누구와 갔는지 골라 주세요.');
  if (!(Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5)) errs.push('별점을 골라 주세요.');
  if (r.crowd != null && ![1, 2, 3].includes(r.crowd)) errs.push('붐빔 정도가 올바르지 않아요.');
  const body = (r.body ?? '').trim();
  if (body.length < 5) errs.push('한 줄 후기를 5자 이상 적어 주세요.');
  if (body.length > 300) errs.push('후기는 300자까지 적을 수 있어요.');
  if ((r.tags ?? []).some((t) => !REVIEW_TAGS.includes(t))) errs.push('알 수 없는 태그가 있어요.');
  return errs;
}

// ---------- 보안: 텍스트 이스케이프 ----------
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function safeUrl(u) {
  try {
    const url = new URL(u);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch { return null; }
}
export function hostOf(u) {
  try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; }
}

// ---------- 홈 탭 ----------
const STAGE = ['뮤지컬', '연극', '공연'];
export const HOME_TABS = [
  { id: 'all', label: '전체' },
  { id: 'exhibit', label: '전시' },
  { id: 'stage', label: '공연' },
  { id: 'museum', label: '박물관' },
  { id: 'art', label: '미술관' },
  { id: 'festival', label: '축제' },
];
export function inTab(item, venue, tab) {
  switch (tab) {
    case 'exhibit': return item.category === '전시' || item.category === '상설전시';
    case 'stage': return STAGE.includes(item.category);
    case 'museum': return venue?.type === 'museum';
    case 'art': return venue?.type === 'art_museum' || venue?.type === 'gallery';
    case 'festival': return item.category === '축제·행사';
    default: return true;
  }
}

// ---------- 위치·거리 ----------
// 지역만 고른 경우 거리 기준점(시청·도청). 좌표는 시설 대표 위치의 대략값이라 직선거리로만 쓴다.
export const PLACE_ORIGINS = {
  서울: { lat: 37.5663, lng: 126.9779, label: '서울시청' },
  인천: { lat: 37.4563, lng: 126.7052, label: '인천시청' },
  경기: { lat: 37.2894, lng: 127.0533, label: '경기도청' },
};
export function distanceKm(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return null;
  const R = 6371, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export function formatKm(km) {
  if (km == null) return '';
  if (km < 1) return `${Math.max(100, Math.round(km * 10) * 100)}m`;
  if (km < 10) return `${km.toFixed(1)}km`;
  return `${Math.round(km)}km`;
}

// ---------- 내 혜택 칩 ----------
// 상세 화면 상단에 '내 조건으로 받을 수 있는 혜택'(on)과 '조건이 맞으면 받을 수 있는 혜택'(off)을 나눠 보여 준다.
export function benefitChips(item, profile = DEFAULT_PROFILE, date = null) {
  const chips = [];
  if (item.price?.base === 0) chips.push({ label: '누구나 무료', on: true });
  const seen = new Set();
  for (const d of item.discounts ?? []) {
    if (d.type === 'group') continue;
    const key = d.type === 'resident' || d.type === 'culture_day' ? d.label : d.type;
    if (seen.has(key)) continue;
    seen.add(key);
    chips.push({ label: d.label, on: discountApplies(d, profile, date), type: d.type });
  }
  return chips.sort((a, b) => b.on - a.on);
}

// ---------- 관람 기록 ----------
// visited: [{ id, date, companion }] → 탭 분류별·동행별 비율
export function tasteProfile(visited, itemsById, venuesById) {
  const rows = visited.map((v) => ({ ...v, item: itemsById[v.id] })).filter((v) => v.item);
  const total = rows.length;
  const pct = (n) => (total ? Math.round((n / total) * 100) : 0);
  const kinds = HOME_TABS.filter((t) => ['exhibit', 'stage', 'festival'].includes(t.id))
    .map((t) => ({ id: t.id, label: t.label, n: rows.filter((r) => inTab(r.item, venuesById[r.item.venue_id], t.id)).length }))
    .map((k) => ({ ...k, pct: pct(k.n) }));
  const who = COMPANIONS.map((c) => ({ id: c.id, label: c.label, n: rows.filter((r) => r.companion === c.id).length }))
    .filter((c) => c.n).map((c) => ({ ...c, pct: pct(c.n) })).sort((a, b) => b.n - a.n);
  const recent = [...rows].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).slice(0, 5);
  return { total, kinds, who, recent };
}
