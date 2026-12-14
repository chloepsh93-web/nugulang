// 수집 JSON 검증 (docs/data-spec.md 규격). 오류는 사람이 읽을 수 있는 한국어 문장으로 돌려준다.
const VENUE_TYPES = ['museum', 'art_museum', 'gallery', 'theater', 'culture_center'];
const REGIONS = ['서울', '인천', '경기'];
const CATEGORIES = ['전시', '상설전시', '뮤지컬', '연극', '공연', '축제·행사'];
const DISCOUNT_TYPES = ['youth', 'senior', 'disabled', 'veteran', 'culture_day', 'nuri_card', 'student', 'child', 'resident', 'group'];
const ORG_TYPES = ['국공립', '지자체', '사립', '민간기획'];
const COMPANIONS = ['solo', 'parent', 'friend', 'date', 'kids'];
const AMENITY_KEYS = ['wheelchair', 'stroller', 'nursing_room', 'parking', 'kids_zone', 'cafe', 'locker'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const isUrl = (u) => { try { return ['https:', 'http:'].includes(new URL(u).protocol); } catch { return false; } };
const validDate = (d) => DATE.test(d) && !Number.isNaN(Date.parse(d + 'T00:00:00Z')) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;

export function validateCatalog(doc) {
  const errors = [];
  const warnings = [];
  const e = (m) => errors.push(m);
  if (!doc || typeof doc !== 'object') return { errors: ['JSON 최상위가 객체가 아니에요.'], warnings };
  if (!Array.isArray(doc.venues)) e('venues 배열이 없어요.');
  if (!Array.isArray(doc.items)) e('items 배열이 없어요.');
  if (errors.length) return { errors, warnings };

  const vids = new Set();
  for (const [i, v] of doc.venues.entries()) {
    const at = `venues[${i}] ${v?.name ?? ''}`;
    if (!/^v-[a-z0-9-]+$/.test(v.id ?? '')) e(`${at}: id 형식이 v-... 가 아니에요.`);
    if (vids.has(v.id)) e(`${at}: id ${v.id} 가 중복이에요.`);
    vids.add(v.id);
    if (!v.name) e(`${at}: name 이 비었어요.`);
    if (!VENUE_TYPES.includes(v.type)) e(`${at}: type ${v.type} 은 허용 값이 아니에요.`);
    if (!REGIONS.includes(v.region)) e(`${at}: region 은 서울·인천·경기 중 하나여야 해요.`);
    if (!v.address) warnings.push(`${at}: 주소가 비었어요.`);
    if (v.homepage && !isUrl(v.homepage)) e(`${at}: homepage 주소가 올바르지 않아요.`);
    if (!isUrl(v.source_url ?? '')) e(`${at}: source_url 이 필요해요.`);
    for (const k of Object.keys(v.amenities ?? {})) {
      if (!AMENITY_KEYS.includes(k)) e(`${at}: amenities.${k} 는 알 수 없는 항목이에요.`);
      else if (![true, false, null].includes(v.amenities[k])) e(`${at}: amenities.${k} 는 true/false/null 이어야 해요.`);
    }
  }

  const iids = new Set();
  for (const [i, it] of doc.items.entries()) {
    const at = `items[${i}] ${it?.title ?? ''}`;
    if (!/^e-[a-z0-9-]+$/.test(it.id ?? '')) e(`${at}: id 형식이 e-... 가 아니에요.`);
    if (iids.has(it.id)) e(`${at}: id ${it.id} 가 중복이에요.`);
    iids.add(it.id);
    if (!vids.has(it.venue_id)) e(`${at}: venue_id ${it.venue_id} 인 시설이 없어요.`);
    if (!it.title) e(`${at}: title 이 비었어요.`);
    if (!CATEGORIES.includes(it.category)) e(`${at}: category ${it.category} 는 허용 값이 아니에요.`);
    for (const k of ['start_date', 'end_date']) {
      if (it[k] != null && !validDate(it[k])) e(`${at}: ${k} ${it[k]} 는 올바른 날짜가 아니에요.`);
    }
    if (it.start_date && it.end_date && it.start_date > it.end_date) e(`${at}: 시작일이 종료일보다 늦어요.`);
    if (it.category !== '상설전시' && !it.end_date) warnings.push(`${at}: 상설이 아닌데 종료일이 없어요.`);
    const base = it.price?.base;
    if (base != null && !(Number.isInteger(base) && base >= 0)) e(`${at}: price.base 는 0 이상 정수(원)여야 해요.`);
    if (base == null) warnings.push(`${at}: 가격 정보가 없어요.`);
    for (const [j, d] of (it.discounts ?? []).entries()) {
      if (!DISCOUNT_TYPES.includes(d.type)) e(`${at}: discounts[${j}].type ${d.type} 는 허용 값이 아니에요.`);
      if (d.price != null && !(Number.isInteger(d.price) && d.price >= 0)) e(`${at}: discounts[${j}].price 가 올바르지 않아요.`);
      if (d.rate != null && !(d.rate > 0 && d.rate <= 1)) e(`${at}: discounts[${j}].rate 는 0~1 이어야 해요.`);
      if (base != null && d.price != null && d.price > base) e(`${at}: 할인가가 정가보다 비싸요.`);
    }
    for (const c of it.origin?.countries ?? []) if (!/^[A-Z]{2}$/.test(c)) e(`${at}: 국가 코드 ${c} 가 ISO 2자리가 아니에요.`);
    for (const c of it.companions ?? []) if (!COMPANIONS.includes(c)) e(`${at}: companions 에 ${c} 는 허용 값이 아니에요.`);
    if (!ORG_TYPES.includes(it.organizer_type)) warnings.push(`${at}: organizer_type 이 비었거나 허용 값이 아니에요.`);
    if ((it.summary ?? '').length > 220) warnings.push(`${at}: 소개문이 길어요(2문장 이내 권장).`);
    for (const k of ['poster_url', 'booking_url']) if (it[k] != null && !isUrl(it[k])) e(`${at}: ${k} 주소가 올바르지 않아요.`);
    if (!isUrl(it.source_url ?? '')) e(`${at}: source_url 이 필요해요.`);
    if ((it.featured_works ?? []).length > 3) warnings.push(`${at}: 대표 작품은 3개까지만 보여요.`);
  }
  return { errors, warnings };
}

// 시설·항목 값 비교로 신규/변경/사라짐을 나눈다. (주간 수집 변동분 반영용)
const stable = (o) => JSON.stringify(o, Object.keys(o).sort());
function comparable(row, fields) {
  const o = {};
  for (const f of fields) o[f] = row[f] === undefined ? null : row[f];
  return JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((x) => [x, v[x]])) : v));
}
export const VENUE_FIELDS = ['name', 'type', 'region', 'district', 'address', 'lat', 'lng', 'homepage', 'hours', 'closed', 'amenities', 'source_url'];
export const ITEM_FIELDS = ['venue_id', 'title', 'category', 'start_date', 'end_date', 'price', 'discounts', 'docent', 'origin', 'companions', 'age_limit', 'summary', 'poster_url', 'featured_works', 'organizer', 'organizer_type', 'source_url', 'booking_url'];

export function diffRows(current, incoming, fields) {
  const cur = new Map(current.map((r) => [r.id, r]));
  const inc = new Map(incoming.map((r) => [r.id, r]));
  const added = []; const changed = []; const unchanged = []; const missing = [];
  for (const [id, r] of inc) {
    const c = cur.get(id);
    if (!c) added.push(r);
    else if (comparable(c, fields) !== comparable(r, fields)) changed.push(r);
    else unchanged.push(r);
  }
  for (const [id, r] of cur) if (!inc.has(id)) missing.push(r);
  return { added, changed, unchanged, missing };
}
export { stable };
