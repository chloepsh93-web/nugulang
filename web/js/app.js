// 해시 라우터와 화면 이벤트. 상태는 URL과 localStorage에 둔다.
import { todayKST, filterEvents, sortEvents, validateReview, COMPANION_IDS, CATEGORIES, REGIONS, ORIGIN_REGIONS, esc } from './core.js';
import * as S from './store.js';
import * as V from './views.js';
import { isLiveMode } from './config.js';

const root = document.getElementById('app');
const state = { cat: null, user: null, stats: {} };

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs = ''] = raw.split('?');
  return { parts: path.split('/').filter(Boolean), q: new URLSearchParams(qs) };
}

function ctxBase() {
  return {
    today: todayKST(), profile: S.getProfile(), date: S.getVisitDate(), saved: S.getSaved(),
    statsById: state.stats, who: S.getWho(), visited: S.getVisited(), place: state.here ?? S.getPlace(),
  };
}

function filtersFromQuery(q) {
  const list = (k, allowed) => q.getAll(k).flatMap((x) => x.split(',')).filter((x) => allowed.includes(x));
  const max = q.get('max');
  return {
    q: q.get('q') ?? '',
    companion: COMPANION_IDS.includes(q.get('with')) ? q.get('with') : null,
    regions: list('region', REGIONS), categories: list('cat', CATEGORIES), origins: list('origin', ORIGIN_REGIONS),
    free: q.get('free') === '1', docent: q.get('docent') === '1',
    maxPrice: max != null && max !== '' && +max < 160000 ? +max : null,
    status: ['now', 'ending', 'upcoming'].includes(q.get('status')) ? q.get('status') : null,
  };
}

function setTitle(t) { document.title = t ? `${t} · 누구랑 볼까` : '누구랑 볼까 · 동행으로 찾는 수도권 문화예술'; }

function shell(route, body) {
  // 첫 화면(동행 고르기)과 상세(아래 고정 버튼)에서는 아래 탭을 숨겨 한 화면에 한 일만 남긴다.
  const bar = route === 'who' || route === 'detail' ? '' : V.tabbar(route, state.user);
  document.body.classList.toggle('has-tabbar', !!bar);
  document.body.classList.toggle('has-cta', route === 'detail');
  root.innerHTML = V.demoBanner() + V.header(state.user, route, COMPANION_IDS.includes(S.getWho()) ? S.getWho() : null) + `<main id="main" tabindex="-1">${body}</main>` + V.footer(state.cat?.collectedAt, state.cat?.source) + bar;
  root.querySelectorAll('img[data-fallback]').forEach((img) => {
    img.addEventListener('error', () => { img.remove(); }, { once: true });
    img.addEventListener('load', () => img.parentElement?.classList.add('has-img'), { once: true });
    if (img.complete && img.naturalWidth) img.parentElement?.classList.add('has-img');
  });
  root.querySelectorAll('img[data-hide-on-error]').forEach((img) => img.addEventListener('error', () => img.remove(), { once: true }));
}

function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), 2400);
}

// confirm/prompt 대신 쓰는 화면 안 대화상자 (일부 앱 내 브라우저가 기본 대화상자를 막는다)
function ask(message, { input = false, ok = '확인', danger = false } = {}) {
  return new Promise((resolve) => {
    const d = document.createElement('div');
    d.className = 'modal';
    d.innerHTML = `<div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="mtitle"><p id="mtitle">${esc(message)}</p>
      ${input ? '<label class="sr-only" for="minput">내용</label><input id="minput" maxlength="200" autocomplete="off">' : ''}
      <div class="actions"><button class="btn ghost" data-m="no">취소</button><button class="btn${danger ? ' danger-fill' : ''}" data-m="yes">${esc(ok)}</button></div></div>`;
    const close = (v) => { d.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') close(null); };
    d.addEventListener('click', (e) => {
      const m = e.target.closest('[data-m]')?.dataset.m;
      if (m === 'no' || e.target === d) close(null);
      if (m === 'yes') close(input ? d.querySelector('input').value.trim() : true);
    });
    document.addEventListener('keydown', onKey);
    document.body.append(d);
    (d.querySelector('input') ?? d.querySelector('[data-m=yes]')).focus();
  });
}

// 공유: 입장권 모양 카드를 먼저 보여 주고, 링크 복사나 다른 앱으로 보내기를 고르게 한다.
function shareTicket(it) {
  const w = S.getWho();
  const ctx = { ...ctxBase(), companion: COMPANION_IDS.includes(w) ? w : null };
  const url = location.href.split('?')[0];
  const v = state.cat.venuesById[it.venue_id];
  const text = `${it.title} 같이 보러 갈래요? · ${v.name}`;
  const d = document.createElement('div');
  d.className = 'modal';
  d.innerHTML = `<div class="modal-box ticket-box" role="dialog" aria-modal="true" aria-labelledby="mtitle">${V.ticket(it, state.cat, ctx)}
    <div class="stack"><button class="btn primary" data-m="copy">링크 복사하기</button>
    ${navigator.share ? '<button class="btn ghost" data-m="share">다른 앱으로 보내기</button>' : ''}
    <button class="link-btn" data-m="no">닫기</button></div></div>`;
  const close = () => { d.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  d.addEventListener('click', async (e) => {
    const m = e.target.closest('[data-m]')?.dataset.m;
    if (m === 'no' || e.target === d) close();
    if (m === 'copy') {
      const ok = await navigator.clipboard?.writeText(`${text}\n${url}`).then(() => true, () => false);
      toast(ok ? '링크를 복사했어요. 메신저에 붙여 넣어 보내세요.' : '복사하지 못했어요. 주소창의 주소를 보내 주세요.'); close();
    }
    if (m === 'share') { navigator.share({ title: it.title, text, url }).catch(() => {}); close(); }
  });
  document.addEventListener('keydown', onKey);
  document.body.append(d);
  d.querySelector('[data-m=copy]').focus();
}

let lastPath = '';
async function render() {
  const { parts, q } = parseHash();
  const [route = '', id] = parts;
  const ctx = ctxBase();
  const cat = state.cat;
  let anchor = null;
  try {
    switch (route) {
      case '': {
        // 처음 온 사람에게는 '누구랑 볼까?'부터 묻는다. 고르거나 건너뛰면 다시 묻지 않는다.
        if (ctx.who == null) { setTitle('누구랑 볼까?'); shell('who', V.who(null, '#/')); break; }
        setTitle(); shell('home', V.home(cat, { ...ctx, companion: COMPANION_IDS.includes(ctx.who) ? ctx.who : null, tab: q.get('tab') }));
        break;
      }
      case 'who': setTitle('누구랑 볼까?'); shell('who', V.who(ctx.who, q.get('next') || '#/')); break;
      case 'explore': {
        const f = filtersFromQuery(q);
        const sort = q.get('sort') ?? (f.companion ? 'fit' : 'ending');
        const c = { ...ctx, companion: f.companion, sort, openFilters: q.get('open') === '1',
          linkWith: (patch) => { const n = new URLSearchParams(q); for (const [k, v] of Object.entries(patch)) v == null ? n.delete(k) : n.set(k, v); if (!n.get('with') && n.get('sort') === 'fit') n.delete('sort'); return '#/explore' + (n.toString() ? '?' + n : ''); } };
        const res = sortEvents(filterEvents(cat.items, cat.venuesById, f, c), cat.venuesById, f.companion ? sort : (sort === 'fit' ? 'ending' : sort), c);
        setTitle(f.companion ? '동행별 추천' : '둘러보기');
        shell('explore', V.explore(cat, c, f, res));
        break;
      }
      case 'e': {
        const it = cat.itemsById[id];
        if (!it) { shell('', V.notFound()); break; }
        const reviews = await S.listReviews(id).catch(() => []);
        setTitle(it.title);
        shell('detail', V.detail(it, cat, { ...ctx, companion: COMPANION_IDS.includes(ctx.who) ? ctx.who : null }, reviews, state.stats[id], state.user));
        if (q.get('focus') === 'reviews') anchor = 'reviews';
        break;
      }
      case 'review': {
        const it = cat.itemsById[id];
        if (!it) { shell('', V.notFound()); break; }
        if (!state.user) { location.replace(`#/login?next=${encodeURIComponent('#/review/' + id)}`); return; }
        const mine = (await S.listReviews(id).catch(() => [])).find((r) => r.is_mine);
        setTitle('후기 쓰기'); shell('', V.reviewForm(it, mine)); break;
      }
      case 'v': {
        const v = cat.venuesById[id];
        if (!v) { shell('', V.notFound()); break; }
        setTitle(v.name); shell('', V.venuePage(v, cat, ctx)); break;
      }
      case 'saved': setTitle('가고싶어요'); shell('saved', V.savedPage(cat, ctx)); break;
      case 'login':
        if (state.user) { location.replace(q.get('next') || '#/me'); return; }
        setTitle('로그인'); shell('me', V.login(q.get('next'))); break;
      case 'me': {
        const mine = state.user ? await S.myReviews().catch(() => []) : [];
        setTitle('내 정보'); shell('me', V.me(state.user, ctx.profile, ctx.date, mine, cat, S.getPrefs(), ctx.visited));
        if (q.get('edit') === 'benefit') anchor = 'benefit';
        break;
      }
      case 'org': setTitle('기관 담당자'); shell('', V.orgPage(state.user, await S.orgStatus().catch(() => ({ member: null, requests: [] })))); break;
      case 'about': setTitle('서비스 소개'); shell('', V.about(cat)); break;
      case 'data': setTitle('공개 데이터'); shell('', V.dataPage(cat)); break;
      case 'privacy': setTitle('개인정보처리방침'); shell('', V.privacy()); break;
      case 'terms': setTitle('이용약관'); shell('', V.terms()); break;
      default: setTitle('없는 페이지'); shell('', V.notFound());
    }
  } catch (err) {
    console.error(err);
    shell('', V.empty('잠시 문제가 생겼어요', '새로고침해 주세요. 계속되면 알려 주세요.'));
  }
  const pathNow = parts.join('/');
  if (pathNow !== lastPath) { window.scrollTo(0, 0); document.getElementById('main')?.focus({ preventScroll: true }); }
  // 맨 위로 올린 다음에 가야 할 자리(후기·혜택 조건)로 내려간다. 순서가 바뀌면 이동이 지워진다.
  if (anchor) document.getElementById(anchor)?.scrollIntoView();
  lastPath = pathNow;
}

// ---------- 이벤트 ----------
function formToQuery(form, keep) {
  const fd = new FormData(form);
  const n = new URLSearchParams();
  for (const k of ['with', 'q', 'sort']) if (keep.get(k)) n.set(k, keep.get(k));
  for (const k of ['region', 'cat', 'origin']) { const v = fd.getAll(k); if (v.length) n.set(k, v.join(',')); }
  for (const k of ['free', 'docent']) if (fd.get(k)) n.set(k, '1');
  if (fd.get('status')) n.set('status', fd.get('status'));
  if (fd.get('max') && +fd.get('max') < 160000) n.set('max', fd.get('max'));
  return n;
}

function icsFor(it, v) {
  const d = (s) => s.replaceAll('-', '');
  const end = it.end_date ?? it.start_date;
  const endNext = new Date(end + 'T00:00:00Z'); endNext.setUTCDate(endNext.getUTCDate() + 1);
  const escI = (s) => String(s ?? '').replace(/[\\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//nugulang//KO', 'BEGIN:VEVENT',
    `UID:${it.id}@nugulang`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${d(it.start_date)}`, `DTEND;VALUE=DATE:${endNext.toISOString().slice(0, 10).replaceAll('-', '')}`,
    `SUMMARY:${escI(it.title)}`, `LOCATION:${escI(`${v.name} ${v.address ?? ''}`)}`,
    `DESCRIPTION:${escI(`${it.summary ?? ''} ${it.source_url ?? ''}`)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

root.addEventListener('click', async (e) => {
  const t = e.target.closest('button, a');
  if (!t) return;
  const ds = t.dataset;
  if ('back' in ds) {
    if (history.length > 1) history.back(); else location.hash = '#/explore';
  } else if (ds.save) {
    e.preventDefault();
    const on = S.toggleSaved(ds.save);
    toast(on ? '가고싶어요에 담았어요' : '가고싶어요에서 뺐어요');
    render();
  } else if (ds.who) {
    S.setWho(COMPANION_IDS.includes(ds.who) ? ds.who : 'skip');
    const next = /^#\/[\w/?=&%.,·-]*$/.test(ds.next ?? '') ? ds.next : '#/';
    if (location.hash === next || (next === '#/' && !location.hash.replace(/^#\/?/, ''))) render(); else location.hash = next;
  } else if (ds.visited) {
    const w = S.getWho();
    const on = S.toggleVisited(ds.visited, COMPANION_IDS.includes(w) ? w : null, todayKST());
    toast(on ? '다녀온 곳으로 남겼어요. 후기도 남겨 주세요.' : '다녀왔어요를 지웠어요');
    render();
  } else if (ds.place) {
    if (ds.place !== 'here') { state.here = null; S.setPlace({ mode: 'region', region: ds.place }); render(); return; }
    if (!navigator.geolocation) { toast('이 브라우저는 위치를 지원하지 않아요'); return; }
    t.disabled = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => { state.here = { mode: 'here', lat: pos.coords.latitude, lng: pos.coords.longitude }; render(); },
      () => { t.disabled = false; toast('위치를 받지 못했어요. 지역을 골라 주세요.'); },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 });
  } else if (ds.share) {
    shareTicket(state.cat.itemsById[ds.share]);
  } else if (ds.ics) {
    const it = state.cat.itemsById[ds.ics];
    if (!it.start_date) { toast('날짜가 정해지지 않은 항목이에요'); return; }
    const blob = new Blob([icsFor(it, state.cat.venuesById[it.venue_id])], { type: 'text/calendar' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${it.id}.ics` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } else if (ds.login) {
    t.disabled = true;
    try {
      await S.signIn(ds.login, ds.next);
      if (!isLiveMode()) { state.user = await S.currentUser(); toast(`${state.user.nickname} 님, 반가워요`); location.hash = ds.next || '#/me'; }
    } catch (err) { console.error(err); toast('로그인하지 못했어요. 다시 시도해 주세요.'); t.disabled = false; }
  } else if ('logout' in ds) {
    await S.signOut(); state.user = null; toast('로그아웃했어요'); location.hash = '#/';
  } else if ('withdraw' in ds) {
    if (!(await ask('탈퇴하면 계정과 쓴 후기가 모두 지워지고 되돌릴 수 없어요. 탈퇴할까요?', { ok: '탈퇴', danger: true }))) return;
    try { await S.deleteAccount(); state.user = null; state.stats = await S.reviewStats(); toast('탈퇴했어요. 그동안 고마웠어요.'); location.hash = '#/'; }
    catch (err) { console.error(err); toast('탈퇴하지 못했어요. 잠시 뒤 다시 시도해 주세요.'); }
  } else if (ds.report) {
    if (!state.user) { location.hash = `#/login?next=${encodeURIComponent(location.hash)}`; return; }
    const reason = await ask('신고 사유를 적어 주세요 (광고, 욕설, 개인정보 등)', { input: true, ok: '신고' });
    if (!reason) return;
    try { await S.reportReview(ds.report, reason.slice(0, 200)); toast('신고했어요. 확인할게요.'); }
    catch { toast('이미 신고했거나 신고하지 못했어요'); }
  } else if (ds.delReview) {
    if (!(await ask('이 후기를 지울까요?', { ok: '삭제', danger: true }))) return;
    await S.deleteReview(ds.delReview); state.stats = await S.reviewStats(); toast('후기를 지웠어요'); location.hash = `#/e/${ds.delReview}`;
  }
});

root.addEventListener('change', (e) => {
  if (e.target.matches('[data-sort]')) {
    const { q } = parseHash(); q.set('sort', e.target.value); location.hash = '#/explore?' + q;
  } else if (e.target.matches('select[name=region]') && e.target.form?.dataset.form === 'benefit') {
    const sel = e.target.form.elements.district;
    sel.innerHTML = '<option value="">선택 안 함</option>' + (V.DISTRICTS[e.target.value] ?? []).map((d) => `<option>${esc(d)}</option>`).join('');
  }
});
root.addEventListener('input', (e) => {
  if (e.target.matches('input[type=range][name=max]')) {
    const out = e.target.parentElement.querySelector('output');
    out.textContent = +e.target.value >= 160000 ? '제한 없음' : `${(+e.target.value).toLocaleString('ko-KR')}원`;
  }
});

root.addEventListener('submit', async (e) => {
  const form = e.target;
  const kind = form.dataset.form;
  if (!kind) return;
  e.preventDefault();
  const fd = new FormData(form);
  const { q } = parseHash();
  switch (kind) {
    case 'search': {
      const n = new URLSearchParams(q); const v = fd.get('q').trim();
      v ? n.set('q', v) : n.delete('q'); location.hash = '#/explore' + (n.toString() ? '?' + n : ''); break;
    }
    case 'filters': { const n = formToQuery(form, q); location.hash = '#/explore' + (n.toString() ? '?' + n : ''); break; }
    case 'benefit': {
      S.setProfile({ age: fd.get('age'), disabled: !!fd.get('disabled'), veteran: !!fd.get('veteran'), nuri: !!fd.get('nuri'), student: !!fd.get('student'),
        residence: fd.get('region') ? { region: fd.get('region'), district: fd.get('district') || null } : null });
      S.setVisitDate(fd.get('date') || null);
      toast('혜택 조건을 저장했어요. 가격에 바로 반영돼요.'); render(); break;
    }
    case 'prefs': { const p = { ...S.getPrefs(), bigText: !!fd.get('bigText') }; S.setPrefs(p); applyPrefs(); toast('적용했어요'); break; }
    case 'nick': {
      const nick = fd.get('nick').trim();
      if (!/^[가-힣A-Za-z0-9_ ]{2,20}$/.test(nick)) { toast('닉네임은 2~20자 한글·영문·숫자로 적어 주세요'); return; }
      try { await S.updateNickname(nick); state.user = await S.currentUser(); toast('닉네임을 바꿨어요'); render(); }
      catch { toast('이미 쓰는 닉네임이거나 바꾸지 못했어요'); }
      break;
    }
    case 'review': {
      const r = { event_id: form.dataset.id, companion: fd.get('companion'), rating: fd.get('rating') ? +fd.get('rating') : null,
        crowd: fd.get('crowd') ? +fd.get('crowd') : null, stay_minutes: fd.get('stay') ? +fd.get('stay') : null,
        tags: fd.getAll('tags'), body: (fd.get('body') ?? '').trim() };
      const errs = validateReview(r);
      if (r.tags.length > 5) errs.push('태그는 5개까지 고를 수 있어요.');
      if (r.stay_minutes != null && (r.stay_minutes < 10 || r.stay_minutes > 600)) errs.push('머문 시간은 10~600분으로 적어 주세요.');
      if (errs.length) { root.querySelector('main').innerHTML = V.reviewForm(state.cat.itemsById[r.event_id], r, errs); return; }
      try { await S.saveReview(r); state.stats = await S.reviewStats(); toast('후기를 남겼어요. 고마워요!'); location.hash = `#/e/${r.event_id}?focus=reviews`; }
      catch (err) { console.error(err); toast(/limit|20/.test(err.message ?? '') ? '오늘은 후기를 더 쓸 수 없어요' : '저장하지 못했어요. 다시 시도해 주세요.'); }
      break;
    }
    case 'orgreq': {
      try {
        const res = await S.submitOrgRequest(Object.fromEntries(['org_name', 'org_type', 'contact_name', 'contact_email', 'homepage', 'message'].map((k) => [k, (fd.get(k) ?? '').trim() || null])));
        shell('', V.orgPage(state.user, await S.orgStatus(), res?.demo ? '체험판이라 저장하지 않았어요. 실제 서비스에서는 운영자가 확인 후 연락드려요.' : '신청했어요. 확인 후 업무용 이메일로 연락드릴게요.'));
      } catch (err) { console.error(err); toast('신청하지 못했어요. 입력값을 확인해 주세요.'); }
      break;
    }
    case 'submission': {
      const payload = { title: fd.get('title'), category: fd.get('category'), price_base: +fd.get('price'), start_date: fd.get('start'), end_date: fd.get('end') || null, source_url: fd.get('url'), summary: fd.get('summary') };
      try { await S.submitEvent(payload); shell('', V.orgPage(state.user, await S.orgStatus(), '검수 대기열에 올렸어요. 공식 페이지와 대조한 뒤 공개할게요.')); }
      catch (err) { console.error(err); toast('보내지 못했어요'); }
      break;
    }
  }
});

function applyPrefs() { document.documentElement.classList.toggle('big', !!S.getPrefs().bigText); }

async function boot() {
  applyPrefs();
  root.innerHTML = '<p class="loading">불러오는 중…</p>';
  const signed = await S.finishSignIn().catch(() => 'failed');
  try {
    [state.cat, state.user, state.stats] = await Promise.all([S.loadCatalog(), S.currentUser().catch(() => null), S.reviewStats().catch(() => ({}))]);
  } catch (err) {
    console.error(err);
    root.innerHTML = '<p class="loading">데이터를 불러오지 못했어요. 새로고침해 주세요.</p>';
    return;
  }
  if (isLiveMode()) {
    const c = await S.supabase();
    c.auth.onAuthStateChange(async (ev) => {
      if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') { state.user = await S.currentUser(); render(); }
    });
  }
  window.addEventListener('hashchange', render);
  render();
  if (signed === 'ok' && state.user) toast(`${state.user.nickname} 님, 반가워요`);
  if (signed === 'failed') toast('로그인하지 못했어요. 다시 시도해 주세요.');
}
boot();
