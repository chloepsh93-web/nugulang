// 브라우저 없이 jsdom으로 모든 화면을 체험판 모드에서 그려 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(process.env.JSDOM_FROM ?? import.meta.url);
const { JSDOM } = require('jsdom');
const webRoot = new URL('../../web/', import.meta.url);
const html = readFileSync(new URL('index.html', webRoot), 'utf8').replace(/<script[^>]*><\/script>/, '');
const dom = new JSDOM(html, { url: 'https://example.github.io/nugulang/', pretendToBeVisual: true });
const w = dom.window;
for (const k of ['window', 'document', 'location', 'localStorage', 'history', 'HTMLElement', 'Node', 'FormData', 'CustomEvent', 'Event', 'navigator']) {
  Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true });
}
globalThis.confirm = () => true;
globalThis.prompt = () => '광고';
w.scrollTo = () => {};
w.HTMLElement.prototype.scrollIntoView = () => {};
globalThis.fetch = async (url) => {
  const u = new URL(url, 'https://example.github.io/nugulang/');
  const body = readFileSync(new URL('.' + u.pathname.replace('/nugulang', ''), webRoot), 'utf8');
  return { ok: true, json: async () => JSON.parse(body), text: async () => body };
};
const errors = [];
const origErr = console.error;
console.error = (...a) => { errors.push(a.join(' ')); };

await import('../../web/js/app.js');
const tick = () => new Promise((r) => setTimeout(r, 30));
const go = async (h) => { w.location.hash = h; w.dispatchEvent(new w.HashChangeEvent('hashchange')); await tick(); await tick(); };
const $ = (s) => w.document.querySelector(s);
const $$ = (s) => [...w.document.querySelectorAll(s)];
const text = () => w.document.getElementById('app').textContent;
const submit = (f) => f.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
await tick(); await tick();
const cat = JSON.parse(readFileSync(new URL('data/catalog.json', webRoot)));
const live = cat.items.filter((i) => !i.end_date || i.end_date >= '2026-12-14');

test('첫 방문: 누구랑 볼까? 동행 선택 화면', async () => {
  await go('#/');
  assert.match(text(), /오늘은\s*누구랑 볼까/);
  assert.equal($$('.who-card').length, 5);
  assert.equal($$('.card').length, 0, '동행을 고르기 전에는 홈 카드가 없어야 함');
  assert.equal($$('.who-card img.illust').length, 5, '원본 손그림이 아님');
  assert.ok($$('.who-card img').every((i) => /\/img\/\w+\.webp$/.test(i.getAttribute('src'))));
  assert.equal($$('svg').length, 0, '직접 그린 SVG가 남아 있음');
  assert.equal($('.tabbar'), null, '첫 화면에는 아래 탭이 없어야 함');
  assert.match(text(), /체험판/);
  $('[data-who=kids]').click(); await tick(); await tick();
  assert.equal(JSON.parse(w.localStorage.getItem('nugu.who.v1')), 'kids');
});

test('홈: 동행·지역·탭·큰 카드·가까운 곳', async () => {
  await go('#/');
  assert.match($('.home-head h1').textContent, /아이와 가기 좋은 곳/);
  assert.match($('.who-chip').textContent, /아이와/);
  assert.ok($$('.picks .card.big').length >= 3);
  assert.ok($$('.picks .card .fit').length >= 3, '큰 카드에 동행 적합도가 없음');
  assert.equal($$('.tabbar a').length, 4);
  assert.match($('.tabbar a[aria-current]').textContent, /홈/);
  assert.equal($$('.row-scroll').length, 0, '가로 넘김 목록은 쓰지 않음');
  assert.match($('.loc summary').textContent, /서울/);
  assert.ok($$('.near-list li').length >= 3);
  assert.match($('.near-list').textContent, /약 \d/);
  $('[data-place=인천]').click(); await tick(); await tick();
  assert.match($('.loc summary').textContent, /인천/);
  assert.match($('.near').textContent, /인천시청/);
  const firstNear = $('.near-list li .muted').textContent;
  assert.match(firstNear, /인천/);
  for (const t of ['exhibit', 'stage', 'museum', 'art', 'festival']) {
    await go(`#/?tab=${t}`);
    assert.ok($('.tabs a[aria-current]').getAttribute('href').endsWith(t), t);
  }
  await go('#/who');
  $('[data-who=skip]').click(); await tick(); await tick();
  await go('#/');
  assert.match($('.home-head h1').textContent, /누구랑\s*볼까/);
  assert.match($('.who-chip').textContent, /누구랑\?/);
  await go('#/who');
  $('[data-who=parent]').click(); await tick(); await tick();
});

test('상세: 내 혜택 칩과 가고싶어요·다녀왔어요·후기', async () => {
  const it = live.find((i) => (i.discounts ?? []).some((d) => d.type === 'senior'));
  await go(`#/e/${it.id}`);
  assert.equal($$('.main-actions .act').length, 3);
  assert.ok($$('.benefit-chips .bchip').length >= 1);
  assert.match($('.my-fit').textContent, /부모님과/);
  assert.equal($('.tabbar'), null, '상세에는 아래 탭 대신 고정 버튼');
  assert.equal($$('.cta-bar .btn:not(.ghost)').length, 1, '주 버튼은 하나');
  $('.cta-bar [data-share]').click(); await tick();
  assert.match($('.modal .ticket').textContent, new RegExp(it.title.slice(0, 6)));
  assert.match($('.modal .ticket').textContent, /부모님과/);
  $('.modal [data-m=no]').click(); await tick();
  assert.equal($('.modal'), null);
  $('.main-actions [data-visited]').click(); await tick(); await tick();
  assert.equal($('.main-actions [data-visited]').getAttribute('aria-pressed'), 'true');
  await go('#/me');
  assert.match($('#taste').textContent, /1곳/);
  assert.match($('#taste').textContent, /부모님과 100%/);
});

test('둘러보기: 동행별 추천 이유와 혜택가', async () => {
  await go('#/explore?with=kids');
  assert.match($('.page-title').textContent, /아이와/);
  assert.ok($$('.card').length >= 10, '결과가 너무 적음');
  assert.equal($$('.card .fit').length, $$('.card').length);
  assert.equal($('[data-sort]').value, 'fit');
});

test('둘러보기: 필터가 URL로 동작', async () => {
  await go('#/explore?region=인천&free=1');
  const n = $$('.card').length;
  assert.ok(n >= 1);
  assert.ok($$('.card').every((c) => /인천/.test(c.textContent)));
  assert.ok($$('.card .price b').every((b) => b.textContent === '무료'));
  await go('#/explore?q=zzzz없는검색어');
  assert.match(text(), /조건에 맞는 곳이 없어요/);
});

test('상세: 모든 항목이 오류 없이 그려짐', async () => {
  for (const it of live) {
    await go(`#/e/${it.id}`);
    assert.equal($('.detail h1')?.textContent, it.title, it.id);
    assert.equal($$('.fit-row').length, 5);
  }
});

test('혜택 조건 저장 → 가격 반영', async () => {
  await go('#/me');
  const f = $('form[data-form=benefit]');
  f.elements.age.value = 'senior';
  submit(f);
  await tick();
  assert.equal(JSON.parse(w.localStorage.getItem('nugu.profile.v1')).age, 'senior');
});

test('로그인(체험판) → 후기 작성 → 통계 반영 → 삭제', async () => {
  const id = live[0].id;
  await go(`#/review/${id}`);
  assert.match(w.location.hash, /login/);
  $('[data-login=kakao]').click(); await tick(); await tick();
  await go(`#/review/${id}`);
  const f = $('form[data-form=review]');
  assert.ok(f, '후기 폼이 없음');
  f.querySelector('input[name=companion][value=parent]').checked = true;
  f.querySelector('input[name=rating][value="5"]').checked = true;
  f.querySelector('input[name=tags]').checked = true;
  f.elements.body.value = '부모님이 해설을 좋아하셨어요';
  submit(f);
  await tick(); await tick();
  await go(`#/e/${id}`);
  assert.match(text(), /부모님이 해설을 좋아하셨어요/);
  assert.match(text(), /1건/);
  await go(`#/review/${id}`);
  $('[data-del-review]').click(); await tick();
  w.document.querySelector('.modal [data-m=yes]').click(); await tick(); await tick();
  await go(`#/e/${id}`);
  assert.doesNotMatch(text(), /부모님이 해설을 좋아하셨어요/);
});

test('잘못된 후기는 안내 메시지', async () => {
  await go(`#/review/${live[1].id}`);
  const f = $('form[data-form=review]');
  f.elements.body.value = '짧';
  submit(f);
  await tick();
  assert.ok($('.alert'), '오류 안내가 없음');
});

test('가고싶어요', async () => {
  await go('#/explore');
  $('.card [data-save]').click(); await tick();
  await go('#/saved');
  assert.match($('.page-title').textContent, /가고싶어요/);
  assert.equal($$('.card').length, 1);
});

test('정적 페이지와 없는 페이지', async () => {
  const cases = [['#/about', /왜 만들었나요/], ['#/data', /CSV/], ['#/privacy', /위탁/], ['#/terms', /후기/], ['#/org', /기관/],
    ['#/v/' + cat.venues[0].id, /./], ['#/nope', /찾는 페이지가 없어요/], ['#/e/none', /찾는 페이지가 없어요/]];
  for (const [h, re] of cases) { await go(h); assert.match(text(), re, h); }
});

test('탈퇴(체험판)', async () => {
  await go('#/me');
  assert.ok(w.localStorage.getItem('nugu.demo.user.v1'), '로그인 상태가 아님');
  $('[data-withdraw]').click(); await tick();
  w.document.querySelector('.modal [data-m=yes]').click(); await tick(); await tick();
  assert.equal(w.localStorage.getItem('nugu.demo.user.v1'), null);
});

test('콘솔 오류 없음', () => { console.error = origErr; assert.deepEqual(errors, []); });
