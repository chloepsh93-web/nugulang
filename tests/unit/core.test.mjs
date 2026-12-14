import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../../web/js/core.js';

const item = (o = {}) => ({ id: 'e-1', venue_id: 'v-1', title: '테스트 전시', category: '전시', start_date: '2026-12-01', end_date: '2027-01-31',
  price: { base: 10000 }, discounts: [], docent: { available: false }, origin: { countries: ['KR'] }, companions: [], ...o });
const venue = (o = {}) => ({ id: 'v-1', name: '테스트관', type: 'museum', region: '인천', district: '부평구', amenities: {}, ...o });

test('상태: 종료·예정·마감 임박·상시', () => {
  assert.equal(C.eventStatus(item({ end_date: '2026-12-13' }), '2026-12-14').key, 'ended');
  assert.equal(C.eventStatus(item({ start_date: '2026-12-20' }), '2026-12-14').key, 'upcoming');
  assert.equal(C.eventStatus(item({ end_date: '2026-12-20' }), '2026-12-14').label, 'D-6');
  assert.equal(C.eventStatus(item({ end_date: '2026-12-14' }), '2026-12-14').label, '오늘 마감');
  assert.equal(C.eventStatus(item({ end_date: null }), '2026-12-14').key, 'permanent');
});

test('문화가 있는 날: 마지막 수요일만', () => {
  assert.equal(C.isLastWednesday('2026-12-30'), true);
  assert.equal(C.isLastWednesday('2026-12-23'), false);
  const it = item({ discounts: [{ type: 'culture_day', label: '문화가 있는 날', rate: 0.5, condition: '매달 마지막 수요일' }] });
  assert.equal(C.bestPrice(it, C.DEFAULT_PROFILE, '2026-12-30').price, 5000);
  assert.equal(C.bestPrice(it, C.DEFAULT_PROFILE, '2026-12-23').price, 10000);
  assert.equal(C.bestPrice(it, C.DEFAULT_PROFILE, null).price, 10000);
});

test('혜택가: 가장 싼 할인 하나만, 조건 맞을 때만', () => {
  const it = item({ discounts: [
    { type: 'youth', label: '청소년', price: 5000 },
    { type: 'disabled', label: '장애인', price: 0 },
    { type: 'resident', label: '부평구민', rate: 0.3, condition: '부평구민' },
  ] });
  const p = { ...C.DEFAULT_PROFILE };
  assert.equal(C.bestPrice(it, p).price, 10000);
  assert.equal(C.bestPrice(it, { ...p, age: 'youth' }).price, 5000);
  assert.equal(C.bestPrice(it, { ...p, residence: { region: '인천', district: '부평구' } }).price, 7000);
  assert.equal(C.bestPrice(it, { ...p, residence: { region: '인천', district: '연수구' } }).price, 10000);
  const r = C.bestPrice(it, { ...p, age: 'youth', disabled: true });
  assert.equal(r.price, 0); assert.equal(r.free, true); assert.equal(r.applied[0].label, '장애인');
  assert.equal(C.bestPrice(item({ price: { base: null } })).unknown, true);
  assert.equal(C.formatWon(0), '무료');
});

test('동행 적합도: 아이와 + 관람 연령 제한은 경고', () => {
  const kidsOk = C.companionFit(item({ companions: ['kids'] }), venue({ amenities: { nursing_room: true, stroller: true } }), 'kids');
  const kidsNo = C.companionFit(item({ age_limit: '만 13세 이상' }), venue(), 'kids');
  assert.ok(kidsOk.score > kidsNo.score);
  assert.ok(kidsOk.reasons.length >= 1);
  assert.ok(kidsNo.warnings.length >= 1);
  assert.ok(kidsOk.score <= 100 && kidsNo.score >= 0);
});

test('동행 적합도: 후기 통계가 반영됨', () => {
  const base = C.companionFit(item(), venue(), 'parent');
  const withStats = C.companionFit(item(), venue(), 'parent', { total: 6, by: { parent: 5 }, avg: { parent: 4.8 }, rating: 4.7 });
  assert.ok(withStats.score > base.score);
});

test('동행 적합도: 근거가 없으면 단정하지 않고 unknown', () => {
  const none = C.companionFit(item(), venue(), 'parent');
  assert.equal(none.unknown, true);
  const one = C.companionFit(item(), venue(), 'parent', { total: 1, by: { parent: 1 }, avg: { parent: 4 }, rating: 4 });
  // 좋은 후기 1건만으로 '덜 맞아요'가 되면 안 된다: 근거는 보여 주되 판정은 보류
  assert.equal(one.unknown, true);
  assert.ok(one.reasons.some((r) => r.includes('1건')));
  const picked = C.companionFit(item({ companions: ['parent'] }), venue(), 'parent');
  assert.equal(picked.unknown, false);
  const blocked = C.companionFit(item({ age_limit: '만 19세 이상' }), venue(), 'kids');
  assert.equal(blocked.unknown, false);
  assert.ok(blocked.score < 55);
});

test('필터·정렬', () => {
  const v = { 'v-1': venue(), 'v-2': venue({ id: 'v-2', region: '서울', district: '종로구' }) };
  const items = [
    item({ id: 'a', end_date: '2026-12-20' }),
    item({ id: 'b', venue_id: 'v-2', price: { base: 0 }, end_date: '2027-03-01', origin: { countries: ['FR'] } }),
    item({ id: 'c', end_date: '2026-12-01' }),
  ];
  const ctx = { today: '2026-12-14', profile: C.DEFAULT_PROFILE, date: null };
  assert.deepEqual(C.filterEvents(items, v, {}, ctx).map((x) => x.id), ['a', 'b']);
  assert.deepEqual(C.filterEvents(items, v, { free: true }, ctx).map((x) => x.id), ['b']);
  assert.deepEqual(C.filterEvents(items, v, { regions: ['인천'] }, ctx).map((x) => x.id), ['a']);
  assert.deepEqual(C.filterEvents(items, v, { origins: ['유럽'] }, ctx).map((x) => x.id), ['b']);
  assert.deepEqual(C.filterEvents(items, v, { status: 'ending' }, ctx).map((x) => x.id), ['a']);
  assert.deepEqual(C.filterEvents(items, v, { q: '종로' }, ctx).map((x) => x.id), ['b']);
  assert.deepEqual(C.sortEvents(C.filterEvents(items, v, {}, ctx), v, 'price', ctx).map((x) => x.it.id), ['b', 'a']);
});

test('후기 검사와 집계', () => {
  assert.equal(C.validateReview({ companion: 'kids', rating: 5, body: '아이가 좋아했어요' }).length, 0);
  assert.ok(C.validateReview({ companion: 'x', rating: 9, body: '짧' }).length >= 3);
  const s = C.aggregateReviews([{ event_id: 'a', companion: 'kids', rating: 5 }, { event_id: 'a', companion: 'kids', rating: 3 }, { event_id: 'a', companion: 'solo', rating: 4 }]);
  assert.equal(s.a.total, 3); assert.equal(s.a.by.kids, 2); assert.equal(s.a.avg.kids, 4); assert.equal(s.a.rating, 4);
});

test('안전: 이스케이프와 URL 검사', () => {
  assert.equal(C.esc('<img onerror=x>"'), '&lt;img onerror=x&gt;&quot;');
  assert.equal(C.safeUrl('javascript:alert(1)'), null);
  assert.equal(C.safeUrl('https://www.mmca.go.kr/a?b=1'), 'https://www.mmca.go.kr/a?b=1');
  assert.equal(C.hostOf('https://www.mmca.go.kr/a'), 'mmca.go.kr');
});

test('홈 탭: 분야와 시설 종류로 나눔', () => {
  assert.ok(C.inTab(item({ category: '상설전시' }), venue(), 'exhibit'));
  assert.ok(C.inTab(item({ category: '뮤지컬' }), venue(), 'stage'));
  assert.ok(!C.inTab(item(), venue(), 'stage'));
  assert.ok(C.inTab(item(), venue({ type: 'museum' }), 'museum'));
  assert.ok(C.inTab(item(), venue({ type: 'gallery' }), 'art'));
  assert.ok(C.inTab(item({ category: '축제·행사' }), venue(), 'festival'));
  assert.ok(C.inTab(item(), venue(), 'all'));
});

test('거리: 직선거리와 표시', () => {
  const km = C.distanceKm(C.PLACE_ORIGINS.서울, C.PLACE_ORIGINS.인천);
  assert.ok(km > 25 && km < 30, String(km));
  assert.equal(C.distanceKm(C.PLACE_ORIGINS.서울, { lat: null }), null);
  assert.equal(C.formatKm(0.42), '400m');
  assert.equal(C.formatKm(3.26), '3.3km');
  assert.equal(C.formatKm(27.4), '27km');
});

test('내 혜택 칩: 해당하는 것 먼저, 단체 제외', () => {
  const it = item({ discounts: [{ type: 'youth', label: '청소년', rate: 0.5 }, { type: 'senior', label: '만 65세 이상', price: 0 }, { type: 'group', label: '단체', rate: 0.2 }] });
  const chips = C.benefitChips(it, { ...C.DEFAULT_PROFILE, age: 'senior' });
  assert.deepEqual(chips.map((c) => [c.label, c.on]), [['만 65세 이상', true], ['청소년', false]]);
  assert.equal(C.benefitChips(item({ price: { base: 0 } }))[0].label, '누구나 무료');
});

test('관람 기록: 분야·동행 비율', () => {
  const items = { a: item({ id: 'a' }), b: item({ id: 'b', category: '연극' }), c: item({ id: 'c', category: '전시' }) };
  const venues = { 'v-1': venue() };
  const tp = C.tasteProfile([{ id: 'a', companion: 'parent', date: '2026-12-01' }, { id: 'b', companion: 'parent', date: '2026-12-03' }, { id: 'c', companion: 'kids', date: '2026-12-02' }, { id: 'zz' }], items, venues);
  assert.equal(tp.total, 3);
  assert.equal(tp.kinds.find((k) => k.id === 'exhibit').pct, 67);
  assert.equal(tp.who[0].id, 'parent');
  assert.equal(tp.recent[0].id, 'b');
});
