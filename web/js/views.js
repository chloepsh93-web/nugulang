// 화면 템플릿. 모든 외부 데이터는 esc()/safeUrl()을 거쳐 넣는다.
import {
  COMPANIONS, companionLabel, CATEGORIES, REGIONS, ORIGIN_REGIONS, VENUE_TYPES, AMENITIES, SORTS,
  eventStatus, formatPeriod, formatWon, bestPrice, companionFit, originInfo, countryName,
  esc, safeUrl, hostOf, REVIEW_TAGS, CROWD, discountedPrice, formatDate, weekday,
  HOME_TABS, inTab, PLACE_ORIGINS, distanceKm, formatKm, benefitChips, tasteProfile,
} from './core.js';
import { companionArt, heroArt } from './illust.js';
import { CONFIG, isLiveMode } from './config.js';

export const DISTRICTS = {
  서울: '강남구 강동구 강북구 강서구 관악구 광진구 구로구 금천구 노원구 도봉구 동대문구 동작구 마포구 서대문구 서초구 성동구 성북구 송파구 양천구 영등포구 용산구 은평구 종로구 중구 중랑구'.split(' '),
  인천: '제물포구 영종구 미추홀구 연수구 남동구 부평구 계양구 서구 검단구 강화군 옹진군'.split(' '),
  경기: '수원시 성남시 고양시 용인시 부천시 안산시 안양시 남양주시 화성시 평택시 의정부시 시흥시 파주시 광명시 김포시 군포시 광주시 이천시 양주시 오산시 구리시 안성시 포천시 의왕시 하남시 여주시 동두천시 과천시 가평군 양평군 연천군'.split(' '),
};
const AGE_LABEL = { adult: '성인', youth: '청소년(13~24세)', child: '어린이', senior: '만 65세 이상' };
const DOW = ['일', '월', '화', '수', '목', '금', '토'];

// fit 객체를 받는다. 근거가 없을 때는 '아직 몰라요'로 솔직하게 보여 준다.
const fitLevel = (f) => (f.unknown ? { t: '맞는지 아직 몰라요', c: 'unknown' } : f.score >= 75 ? { t: '잘 맞아요', c: 'good' } : f.score >= 55 ? { t: '괜찮아요', c: 'ok' } : { t: '덜 맞아요', c: 'low' });

export function header(user, route, who = null) {
  const w = COMPANIONS.find((c) => c.id === who);
  return `<header class="top"><div class="wrap top-in">
    <a class="logo" href="#/" aria-label="누구랑 볼까 홈">누구랑 <span class="hl">볼까</span></a>
    ${route === 'who' ? '' : `<a class="who-chip${w ? ' on' : ''}" href="#/who" aria-label="동행 바꾸기, 지금은 ${w ? w.label : '정하지 않음'}"><b>${w ? w.label : '누구랑?'}</b><span>${w ? '바꾸기' : '고르기'}</span></a>`}
  </div></header>`;
}

// 아래 탭: 글자만, 네 개. 한 화면에 한 일만 하도록 메뉴는 여기 한 곳에만 둔다.
export function tabbar(route, user) {
  const tabs = [['home', '#/', '홈'], ['explore', '#/explore', '찾기'], ['saved', '#/saved', '가고싶어요'], ['me', '#/me', user ? '내 정보' : '내 정보']];
  return `<nav class="tabbar" aria-label="주 메뉴"><div class="tabbar-in">${tabs.map(([r, h, l]) => `<a href="${h}"${route === r ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</div></nav>`;
}

export function footer(collectedAt, source) {
  return `<footer class="foot"><div class="wrap">
    <p class="foot-brand"><b>누구랑 볼까</b> · 동행으로 찾는 수도권 문화예술</p>
    <p>전시·공연 정보와 포스터는 각 주최 기관의 공식 자료를 원본 링크로 보여 줍니다. 이미지 저작권은 각 기관에 있어요.</p>
    <p>데이터 기준일 ${esc(collectedAt ?? '-')}${source === 'demo' ? ' · 체험판' : ''} · <a href="#/data">공개 데이터</a> · <a href="#/about">서비스 소개</a> · <a href="#/org">기관 담당자</a> · <a href="#/privacy">개인정보처리방침</a> · <a href="#/terms">이용약관</a>${CONFIG.CONTACT_EMAIL ? ` · <a href="mailto:${esc(CONFIG.CONTACT_EMAIL)}">문의</a>` : ''}</p>
  </div></footer>`;
}

export function demoBanner() {
  if (isLiveMode()) return '';
  return `<div class="demo-bar" role="note">체험판이에요. 로그인과 후기는 이 기기에만 저장돼요.</div>`;
}

// ---------- 첫 화면: 누구랑 볼까? ----------
// 넷플릭스 프로필 선택처럼 '오늘의 동행'을 먼저 고르게 한다. 고른 값은 기기에 남고 추천·상세 화면이 함께 바뀐다.
const WHO_DESC = {
  solo: '조용히 오래 머물 수 있는 곳',
  parent: '앉아 쉬고 해설을 들을 수 있는 곳',
  friend: '보고 나서 이야기 나누기 좋은 곳',
  date: '분위기 좋고 저녁까지 이어지는 곳',
  kids: '수유실과 유모차 길이 있는 곳',
};
export function who(current, next = '#/') {
  return `<section class="who-screen"><div class="wrap">
    <p class="eyebrow">서울 · 인천 · 경기 전시와 공연</p>
    <h1>오늘은 <span class="hl">누구랑</span> 볼까요?</h1>
    <p class="lead">고르면 그 사람과 가기 좋은 곳부터 보여 드려요.</p>
    <div class="who-grid">
      ${COMPANIONS.map((c) => `<button type="button" class="who-card${current === c.id ? ' on' : ''}" data-who="${c.id}" data-next="${esc(next)}" aria-pressed="${current === c.id}">
        ${companionArt(c.id, '')}<span class="who-txt"><b>${c.label}</b><span>${WHO_DESC[c.id]}</span></span>${current === c.id ? '<span class="who-on">✓ 선택됨</span>' : ''}</button>`).join('')}
    </div>
    <button type="button" class="link-btn" data-who="skip" data-next="${esc(next)}">정하지 않고 둘러볼게요</button>
  </div></section>`;
}

// ---------- 홈 ----------
// 기준 위치(지역 또는 내 위치) → 탭 → 동행에 맞는 큰 카드 → 가까운 곳 순서. 포스터가 없어도 일러스트로 화면이 유지된다.
export function placeInfo(place, profile) {
  if (place?.mode === 'here' && place.lat != null) return { mode: 'here', label: '내 위치', origin: { lat: place.lat, lng: place.lng }, originLabel: '내 위치', region: null };
  const region = REGIONS.includes(place?.region) ? place.region : REGIONS.includes(profile?.residence?.region) ? profile.residence.region : '서울';
  const o = PLACE_ORIGINS[region];
  return { mode: 'region', label: region, origin: o, originLabel: o.label, region };
}

export function home(cat, ctx) {
  const { today, companion } = ctx;
  const tab = HOME_TABS.some((t) => t.id === ctx.tab) ? ctx.tab : 'all';
  const pl = placeInfo(ctx.place, ctx.profile);
  const w = COMPANIONS.find((c) => c.id === companion);
  const vOf = (i) => cat.venuesById[i.venue_id];
  const inT = cat.items.filter((i) => inTab(i, vOf(i), tab));
  const st = (i) => eventStatus(i, today).key;
  const live = inT.filter((i) => ['running', 'ending', 'permanent'].includes(st(i)));
  const dist = (i) => distanceKm(pl.origin, vOf(i));
  const near = (i) => (pl.mode === 'region' ? vOf(i).region === pl.region : (dist(i) ?? 999) <= 30);
  const score = (i) => (companion ? companionFit(i, vOf(i), companion, ctx.statsById?.[i.id]).score : 0);
  const pickPool = live.filter(near).length >= 3 ? live.filter(near) : live;
  const picks = [...pickPool].sort((a, b) => score(b) - score(a) || (dist(a) ?? 999) - (dist(b) ?? 999)).slice(0, 8);
  const nearList = [...live].filter((i) => dist(i) != null).sort((a, b) => dist(a) - dist(b)).slice(0, 6);
  const ending = inT.filter((i) => st(i) === 'ending').sort((a, b) => a.end_date.localeCompare(b.end_date)).slice(0, 6);
  const free = live.filter((i) => i.price?.base === 0).slice(0, 6);
  const upcoming = inT.filter((i) => st(i) === 'upcoming').sort((a, b) => a.start_date.localeCompare(b.start_date)).slice(0, 6);
  const tabHref = (id) => (id === 'all' ? '#/' : `#/?tab=${id}`);
  const tabExplore = { exhibit: '&cat=전시,상설전시', stage: '&cat=뮤지컬,연극,공연', festival: '&cat=축제·행사' }[tab] ?? '';
  return `
  <section class="home-head"><div class="wrap home-head-in">
    <div class="home-copy">
      <details class="loc">
        <summary><span class="loc-pin" aria-hidden="true"></span><b>${esc(pl.label)}</b> 기준 <span class="muted small">바꾸기</span></summary>
        <div class="loc-menu" role="group" aria-label="기준 위치">
          ${REGIONS.map((r) => `<button type="button" class="chip${pl.region === r ? ' on' : ''}" data-place="${r}">${r}</button>`).join('')}
          <button type="button" class="chip${pl.mode === 'here' ? ' on' : ''}" data-place="here">내 위치</button>
          <p class="muted small">내 위치는 이 기기 안에서 거리 계산에만 쓰고 저장·전송하지 않아요.</p>
        </div>
      </details>
      <h1>${w ? `<span class="hl">${w.label}</span> 가기 좋은 곳` : `오늘은 <span class="hl">누구랑</span> 볼까?`}</h1>
      <p class="lead">${w ? '편의시설, 관람 연령, 다녀온 분들의 후기를 따져 맞는 순서로 골랐어요.' : '동행을 고르면 맞는 곳부터 보여 드려요.'}</p>
    </div>
    <div class="home-art${w ? ' small' : ''}">${w ? companionArt(w.id, '') : heroArt()}</div>
  </div></section>
  <nav class="wrap tabs" aria-label="분야">
    ${HOME_TABS.map((t) => `<a href="${tabHref(t.id)}"${t.id === tab ? ' aria-current="page"' : ''}>${t.label}</a>`).join('')}
  </nav>
  ${picks.length ? `<section class="wrap shelf"><div class="shelf-head"><div><h2>${w ? `${w.label} 볼 만한 곳` : '지금 볼 만한 곳'}</h2><p>${pl.mode === 'region' && pickPool !== live ? `${esc(pl.label)}에서 ` : ''}${w ? '잘 맞는 순서예요' : '가까운 순서예요'}</p></div><a class="more" href="#/explore?${w ? `with=${w.id}&` : ''}status=now${tabExplore}">모두 보기</a></div>
    <div class="cards picks">${picks.slice(0, 5).map((i) => card(i, cat, ctx, { big: true, km: dist(i) })).join('')}</div></section>` : empty('이 분야는 지금 열린 곳이 없어요', '다른 탭을 눌러 보세요.')}
  ${nearList.length ? `<section class="wrap near"><div class="shelf-head"><div><h2>가까운 곳</h2><p>${esc(pl.originLabel)}에서 직선거리 기준이에요</p></div></div>
    <ol class="near-list">${nearList.map((i) => { const v = vOf(i); const bp = bestPrice(i, ctx.profile, ctx.date); return `<li><a href="#/e/${esc(i.id)}">
      <span class="near-km">약 ${formatKm(dist(i))}</span>
      <span class="near-main"><b>${esc(i.title)}</b><span class="muted small">${esc(v.name)} · ${esc(v.region)} ${esc(v.district ?? '')}</span></span>
      <span class="near-price">${formatWon(bp.price)}</span></a></li>`; }).join('')}</ol></section>` : ''}
  <section class="wrap quick" aria-label="빠른 찾기">
    <a class="chip-lg" href="#/explore?free=1">무료로 볼 수 있는 곳 ${cat.items.filter((i) => i.price?.base === 0 && ['running', 'ending', 'permanent'].includes(st(i))).length}</a>
    <a class="chip-lg" href="#/explore?status=ending">2주 안에 끝나요 ${cat.items.filter((i) => st(i) === 'ending').length}</a>
    <a class="chip-lg" href="#/explore?docent=1">해설 듣기 좋은 곳</a>
  </section>
  ${shelf('곧 끝나요', '놓치기 전에 가 보세요', ending, cat, ctx, '#/explore?status=ending')}
  ${shelf('지갑 걱정 없이', '입장료가 없는 전시와 행사', free, cat, ctx, '#/explore?free=1')}
  ${shelf('곧 열려요', '가고싶어요로 담아 두세요', upcoming, cat, ctx, '#/explore?status=upcoming')}
  <section class="wrap why">
    <h2>티켓 앱과 다른 점</h2>
    <dl class="why-list">
      <div><dt>동행 기준</dt><dd>아이와 가면 수유실과 관람 연령을, 부모님과 가면 휠체어와 해설을 먼저 봐요. 왜 맞는지도 함께 적어요.</dd></div>
      <div><dt>내 혜택가</dt><dd>나이, 사는 곳, 문화누리카드, 문화가 있는 날까지 넣어 실제로 낼 금액을 알려 드려요.</dd></div>
      <div><dt>팔지 않는 정보</dt><dd>무료 전시와 상설전시, 지자체 행사까지 다루고, 모은 정보는 누구나 쓰게 공개해요.</dd></div>
    </dl>
  </section>`;
}

function shelf(title, sub, items, cat, ctx, more) {
  if (!items.length) return '';
  return `<section class="wrap shelf"><div class="shelf-head"><div><h2>${title}</h2><p>${sub}</p></div><a href="${more}" class="more">모두 보기</a></div>
    <div class="cards">${items.slice(0, 3).map((i) => card(i, cat, ctx, { compact: true })).join('')}</div></section>`;
}

// 머문 시간: 숫자를 치게 하지 않고 고르게 한다(값은 대표 분으로 저장해 기존 표와 호환).
const STAY = [[30, '30분 안쪽'], [60, '1시간쯤'], [120, '2시간쯤'], [180, '3시간 넘게']];
const stayPick = (m) => (m == null ? null : m <= 45 ? 30 : m <= 90 ? 60 : m <= 150 ? 120 : 180);
const stayLabel = (m) => STAY.find(([v]) => v === stayPick(m))?.[1] + ' 머묾';

// ---------- 카드 ----------
export function poster(item, cls = 'poster') {
  const url = safeUrl(item.poster_url);
  if (!url) return '';
  return `<div class="${cls}"><img src="${esc(url)}" alt="${esc(item.title)} 포스터" loading="lazy" referrerpolicy="no-referrer" data-fallback></div>`;
}

// 작품 캡션 라벨: 상태·분야 → 제목 → 장소·기간 → 가격 → 동행 적합도. 포스터가 있으면 작은 액자로 곁들인다.
export function card(item, cat, ctx, opt = {}) {
  const v = cat.venuesById[item.venue_id];
  const st = eventStatus(item, ctx.today);
  const bp = bestPrice(item, ctx.profile, ctx.date);
  const fit = ctx.companion ? companionFit(item, v, ctx.companion, ctx.statsById?.[item.id]) : null;
  const lv = fit && fitLevel(fit);
  const saved = ctx.saved?.includes(item.id);
  return `<article class="card${opt.compact ? ' compact' : ''}${opt.big ? ' big' : ''}">
    <a href="#/e/${esc(item.id)}" class="card-link" aria-label="${esc(item.title)} 자세히">
      <div class="card-body">
        <p class="kicker"><span class="st st-${st.key}">${esc(st.label)}</span> · ${esc(item.category)}${item.docent?.available ? ' · 해설' : ''}</p>
        <h3>${esc(item.title)}</h3>
        <p class="meta">${esc(v.name)} · ${esc(v.region)} ${esc(v.district ?? '')}${opt.km != null ? ` · 약 ${formatKm(opt.km)}` : ''}</p>
        <p class="meta">${esc(formatPeriod(item))}</p>
        <p class="price">${bp.applied.length ? `<s>${formatWon(bp.base)}</s> ` : ''}<b>${formatWon(bp.price)}</b>${bp.applied.length ? ` <span class="why-price">${esc(bp.applied[0].label)}</span>` : ''}</p>
        ${fit ? `<p class="fit fit-${lv.c}"><b>${companionLabel(ctx.companion)} ${lv.t}</b>${fit.reasons.length ? ' · ' + fit.reasons.map(esc).join(', ') : ''}${fit.warnings.length ? `<span class="warn"> · ${fit.warnings.map(esc).join(', ')}</span>` : ''}</p>` : ''}
      </div>
      ${opt.compact ? '' : poster(item)}
    </a>
    <button class="save${saved ? ' on' : ''}" data-save="${esc(item.id)}" aria-pressed="${saved}" aria-label="${saved ? `${esc(item.title)} 가고싶어요 해제` : `${esc(item.title)} 가고싶어요에 담기`}">${saved ? '✓ 담음' : '가고싶어요'}</button>
  </article>`;
}

// ---------- 둘러보기 ----------
export function explore(cat, ctx, f, results) {
  const sel = (arr, v) => (arr?.includes(v) ? ' checked' : '');
  const chips = COMPANIONS.map((c) => `<a class="seg${f.companion === c.id ? ' on' : ''}" href="${ctx.linkWith({ with: f.companion === c.id ? null : c.id })}" aria-pressed="${f.companion === c.id}">${c.label}</a>`).join('');
  const active = [
    ...(f.regions ?? []), ...(f.categories ?? []), ...(f.origins ?? []),
    f.free && '무료만', f.docent && '해설 있음', f.maxPrice != null && `${formatWon(f.maxPrice)} 이하`,
    f.status === 'ending' && '곧 종료', f.status === 'upcoming' && '곧 시작', f.status === 'now' && '지금 볼 수 있음',
  ].filter(Boolean);
  return `<section class="wrap explore">
    <h1 class="page-title">${f.companion ? `${companionLabel(f.companion)} 가기 좋은 곳` : '전시·공연 둘러보기'}</h1>
    <div class="seg-row" role="group" aria-label="동행">${chips}</div>
    <form class="search" data-form="search" role="search">
      <label class="sr-only" for="q">검색</label>
      <input id="q" name="q" type="search" placeholder="전시명, 작가, 장소, 동네" value="${esc(f.q ?? '')}" autocomplete="off">
      <button class="btn ghost">찾기</button>
    </form>
    ${myConditions(ctx)}
    <details class="filters"${ctx.openFilters ? ' open' : ''}>
      <summary>조건${active.length ? ` <span class="count">${active.length}개</span>` : ''} <span class="sum-txt">${active.map(esc).join(' · ') || '지역, 장르, 작품 출신, 가격'}</span></summary>
      <form data-form="filters" class="filter-grid">
        <fieldset><legend>지역</legend>${REGIONS.map((r) => `<label class="ck"><input type="checkbox" name="region" value="${r}"${sel(f.regions, r)}>${r}</label>`).join('')}</fieldset>
        <fieldset><legend>장르</legend>${CATEGORIES.map((c) => `<label class="ck"><input type="checkbox" name="cat" value="${c}"${sel(f.categories, c)}>${c}</label>`).join('')}</fieldset>
        <fieldset><legend>작품 출신</legend>${ORIGIN_REGIONS.map((o) => `<label class="ck"><input type="checkbox" name="origin" value="${o}"${sel(f.origins, o)}>${o}</label>`).join('')}</fieldset>
        <fieldset><legend>기간</legend>
          ${[['', '전체'], ['now', '지금 볼 수 있음'], ['ending', '2주 안에 종료'], ['upcoming', '곧 시작']].map(([v, l]) => `<label class="ck"><input type="radio" name="status" value="${v}"${(f.status ?? '') === v ? ' checked' : ''}>${l}</label>`).join('')}
        </fieldset>
        <fieldset><legend>가격·해설</legend>
          <label class="ck"><input type="checkbox" name="free" value="1"${f.free ? ' checked' : ''}>내 혜택가 무료만</label>
          <label class="ck"><input type="checkbox" name="docent" value="1"${f.docent ? ' checked' : ''}>해설 프로그램 있음</label>
          <label class="range">최대 <output>${f.maxPrice != null ? formatWon(f.maxPrice) : '제한 없음'}</output>
            <input type="range" name="max" min="0" max="160000" step="5000" value="${f.maxPrice ?? 160000}"></label>
        </fieldset>
        <div class="filter-actions"><a class="btn ghost" href="#/explore${f.companion ? '?with=' + f.companion : ''}">초기화</a><button class="btn">적용</button></div>
      </form>
    </details>
    <div class="result-head"><p><b>${results.length}</b>곳</p>
      <label class="sort">정렬 <select data-sort>${Object.entries(SORTS).map(([k, l]) => `<option value="${k}"${ctx.sort === k ? ' selected' : ''}${k === 'fit' && !f.companion ? ' disabled' : ''}>${l}</option>`).join('')}</select></label></div>
    ${results.length ? `<div class="cards">${results.map((r) => card(r.it, cat, ctx)).join('')}</div>` : empty('조건에 맞는 곳이 없어요', '조건을 하나씩 풀어 보세요.', `<a class="btn" href="#/explore">조건 초기화</a>`)}
  </section>`;
}

function myConditions(ctx) {
  const p = ctx.profile;
  const bits = [AGE_LABEL[p.age]];
  if (p.residence?.region) bits.push(`${p.residence.region} ${p.residence.district ?? ''}`.trim());
  if (p.disabled) bits.push('장애인');
  if (p.veteran) bits.push('국가유공자');
  if (p.nuri) bits.push('문화누리카드');
  if (p.student) bits.push('대학생');
  const d = ctx.date ? `${formatDate(ctx.date)}(${DOW[weekday(ctx.date)]}) 방문` : '방문일 미정';
  return `<p class="mycond">내 혜택가 기준: ${bits.map(esc).join(' · ')} · ${esc(d)} <a href="#/me?edit=benefit">바꾸기</a></p>`;
}

export function empty(title, sub, action = '') {
  return `<div class="empty">${companionArt('solo', '')}<b>${title}</b><p>${sub}</p>${action}</div>`;
}

// ---------- 상세 ----------
export function detail(item, cat, ctx, reviews, stats, me) {
  const v = cat.venuesById[item.venue_id];
  const st = eventStatus(item, ctx.today);
  const bp = bestPrice(item, ctx.profile, ctx.date);
  const o = originInfo(item);
  const saved = ctx.saved?.includes(item.id);
  const visited = ctx.visited?.some((x) => x.id === item.id);
  const chips = benefitChips(item, ctx.profile, ctx.date);
  const myFit = ctx.companion ? companionFit(item, v, ctx.companion, stats) : null;
  const src = safeUrl(item.source_url);
  const book = safeUrl(item.booking_url);
  const home = safeUrl(v.homepage);
  const mapUrl = `https://map.naver.com/p/search/${encodeURIComponent(v.name)}`;
  const mine = reviews.find((r) => r.is_mine);
  const fits = COMPANIONS.map((c) => ({ c, f: companionFit(item, v, c.id, stats) }));
  const share = `<button class="btn primary" data-share="${esc(item.id)}">같이 가자고 보내기</button>`;
  const second = book ? `<a class="btn ghost" href="${esc(book)}" target="_blank" rel="noopener">예매</a>` : src ? `<a class="btn ghost" href="${esc(src)}" target="_blank" rel="noopener">공식 안내</a>` : '';
  return `<article class="wrap detail">
    <button type="button" class="back" data-back>← 목록으로</button>
    <div class="detail-top">
      ${item.poster_url ? `<div class="detail-poster">${poster(item, 'poster big')}
        <p class="credit">이미지 출처: ${esc(item.organizer ?? v.name)}${src ? ` · <a href="${esc(src)}" target="_blank" rel="noopener">원본 페이지</a>` : ''}</p></div>` : ''}
      <div class="detail-info">
        <p class="kicker"><span class="st st-${st.key}">${esc(st.label)}</span> · ${esc(item.category)}${item.organizer_type ? ` · ${esc(item.organizer_type)}` : ''}</p>
        <h1>${esc(item.title)}</h1>
        <p class="summary">${esc(item.summary ?? '')}</p>
        ${myFit ? `<div class="my-fit fit-${fitLevel(myFit).c}">${companionArt(ctx.companion, '')}<p><b>${companionLabel(ctx.companion)} ${fitLevel(myFit).t}</b>${myFit.reasons.length ? `<span>${myFit.reasons.map(esc).join(', ')}</span>` : ''}${myFit.warnings.length ? `<span class="warn">${myFit.warnings.map(esc).join(', ')}</span>` : ''}</p></div>` : `<p class="my-fit none"><a href="#/who?next=${encodeURIComponent('#/e/' + item.id)}">누구랑 가는지 고르면</a> 맞는지 알려 드려요.</p>`}
        <div class="price-box">
          <p class="pb-label">내 혜택가</p>
          <p class="pb-price">${bp.applied.length ? `<s>${formatWon(bp.base)}</s> ` : ''}<b>${formatWon(bp.price)}</b></p>
          <p class="pb-why">${bp.unknown ? '가격은 공식 페이지에서 확인해 주세요.' : bp.applied.length ? `${esc(bp.applied[0].label)} 적용${bp.applied[0].condition ? ` · ${esc(bp.applied[0].condition)}` : ''}` : bp.free ? '누구나 무료예요.' : '적용되는 할인이 없어요.'} <a href="#/me?edit=benefit">조건 바꾸기</a></p>
          ${chips.length ? `<ul class="benefit-chips" aria-label="혜택">${chips.map((c) => `<li class="bchip${c.on ? ' on' : ''}">${esc(c.label)}${c.on ? ' <small>내 조건에 해당</small>' : ''}</li>`).join('')}</ul>` : ''}
        </div>
        <div class="main-actions">
          <button class="act${saved ? ' on' : ''}" data-save="${esc(item.id)}" aria-pressed="${saved}">${saved ? '✓ ' : ''}가고싶어요</button>
          <button class="act${visited ? ' on' : ''}" data-visited="${esc(item.id)}" aria-pressed="${visited}">${visited ? '✓ ' : ''}다녀왔어요</button>
          <a class="act" href="${me ? `#/review/${esc(item.id)}` : `#/login?next=${encodeURIComponent('#/review/' + item.id)}`}">${mine ? '내 후기' : '후기'}${stats?.total ? ` ${stats.total}` : ''}</a>
        </div>
        <dl class="facts">
          <div><dt>기간</dt><dd>${esc(formatPeriod(item))}</dd></div>
          <div><dt>장소</dt><dd><a href="#/v/${esc(v.id)}">${esc(v.name)}</a> · ${esc(v.address ?? '')}</dd></div>
          <div><dt>운영</dt><dd>${esc(v.hours ?? '확인 필요')}${v.closed ? `<br><span class="muted">휴관 ${esc(v.closed)}</span>` : ''}</dd></div>
          ${item.age_limit ? `<div><dt>관람 연령</dt><dd>${esc(item.age_limit)}</dd></div>` : ''}
          <div><dt>해설</dt><dd>${item.docent?.available ? esc(item.docent.schedule || '있어요') : item.docent?.available === false ? '없음' : '확인 필요'}</dd></div>
          <div><dt>작품 출신</dt><dd>${esc(o.label)}${o.countries.length ? ` <span class="muted">(${o.countries.map(countryName).map(esc).join(', ')})</span>` : ''}</dd></div>
          ${item.organizer ? `<div><dt>주최</dt><dd>${esc(item.organizer)}</dd></div>` : ''}
        </dl>
        <div class="actions">${book && src ? `<a class="btn ghost" href="${esc(src)}" target="_blank" rel="noopener">공식 안내</a>` : ''}<button class="btn ghost" data-ics="${esc(item.id)}">캘린더에 담기</button></div>
      </div>
    </div>

    <section class="block"><h2>누구랑 가면 좋을까</h2>
      <div class="fit-table">${fits.map(({ c, f }) => { const lv = fitLevel(f); return `<div class="fit-row"><span class="fit-who">${companionArt(c.id, c.label)}<b>${c.label}</b></span><span class="bar"><i style="width:${f.unknown ? 0 : f.score}%"></i></span><span class="fit-${lv.c} fit-t">${lv.t}</span><span class="fit-why">${[...f.reasons, ...f.warnings].map(esc).join(' · ') || '편의시설·후기 정보를 모으는 중'}</span></div>`; }).join('')}</div>
      <p class="muted small">편집팀 추천, 시설의 편의 정보, 관람 연령, 다녀온 분들의 후기를 합쳐 계산해요. 후기가 쌓일수록 정확해져요.</p>
    </section>

    ${(item.discounts ?? []).length ? `<section class="block"><h2>할인·혜택</h2><table class="dc"><thead><tr><th>대상</th><th>가격</th><th>조건</th></tr></thead><tbody>
      <tr><td>일반(정가)</td><td>${formatWon(item.price?.base)}</td><td>${esc(item.price?.note ?? '')}</td></tr>
      ${item.discounts.map((d) => `<tr${bp.applied[0] === d ? ' class="mine"' : ''}><td>${esc(d.label)}</td><td>${d.price != null ? formatWon(d.price) : d.rate != null ? `${Math.round(d.rate * 100)}% 할인 (${formatWon(discountedPrice(item.price?.base, d))})` : '-'}</td><td>${esc(d.condition ?? '')}</td></tr>`).join('')}
    </tbody></table><p class="muted small">할인을 받으려면 현장에서 증명서나 카드를 보여 달라고 할 수 있어요. 최종 금액은 공식 안내를 따라 주세요.</p></section>` : ''}

    ${(item.featured_works ?? []).length ? `<section class="block"><h2>대표 작품</h2><ul class="works">${item.featured_works.map((w) => { const img = safeUrl(w.image_url); return `<li>${img ? `<img src="${esc(img)}" alt="${esc(w.title)}" loading="lazy" referrerpolicy="no-referrer" data-hide-on-error>` : ''}<b>${esc(w.title)}</b><span>${esc([w.artist, w.year].filter(Boolean).join(', '))}</span></li>`; }).join('')}</ul>
      <p class="muted small">작품 이미지는 주최 기관 페이지의 원본을 링크로 보여 줘요.</p></section>` : ''}

    <section class="block"><h2>찾아가기</h2>
      <div class="venue-box"><p><b>${esc(v.name)}</b> · ${esc(VENUE_TYPES[v.type] ?? '')}</p><p>${esc(v.address ?? '')}</p>
      <p class="amen">${Object.entries(AMENITIES).map(([k, l]) => v.amenities?.[k] === true ? `<span class="am">${l}</span>` : '').join('') || '<span class="muted">편의시설 정보를 모으는 중이에요.</span>'}</p>
      <div class="actions"><a class="btn ghost" href="${mapUrl}" target="_blank" rel="noopener">네이버 지도에서 보기</a>${home ? `<a class="btn ghost" href="${esc(home)}" target="_blank" rel="noopener">${esc(hostOf(home))}</a>` : ''}</div></div>
    </section>

    <section class="block" id="reviews"><div class="shelf-head"><div><h2>다녀온 사람들 ${stats?.total ? `<span class="muted">${stats.total}건 · ★ ${stats.rating}</span>` : ''}</h2><p>누구와 갔는지 함께 남겨요</p></div>
      ${me ? `<a class="btn ghost" href="#/review/${esc(item.id)}">${mine ? '내 후기 고치기' : '후기 쓰기'}</a>` : `<a class="btn ghost" href="#/login?next=${encodeURIComponent('#/review/' + item.id)}">로그인하고 후기 쓰기</a>`}</div>
      ${stats?.total ? `<div class="who-bars">${COMPANIONS.map((c) => { const n = stats.by?.[c.id] ?? 0; return `<div><span>${c.label}</span><span class="bar"><i style="width:${Math.round((n / stats.total) * 100)}%"></i></span><span>${n}</span></div>`; }).join('')}</div>` : ''}
      ${reviews.length ? `<ul class="reviews">${reviews.map(reviewItem).join('')}</ul>` : empty('아직 후기가 없어요', '다녀오셨다면 첫 후기를 남겨 주세요. 누구와 갔는지가 다음 사람에게 큰 도움이 돼요.')}
    </section>
    <div class="cta-bar"><div class="cta-in">${share}${second}</div></div>
  </article>`;
}

// 공유용 입장권. 관람 인쇄물 문법(절취선·도장)으로 만든 카드.
export function ticket(item, cat, ctx) {
  const v = cat.venuesById[item.venue_id];
  const bp = bestPrice(item, ctx.profile, ctx.date);
  const w = COMPANIONS.find((c) => c.id === ctx.companion);
  return `<div class="ticket">
    <div class="t-main">
      <p class="t-kicker">누구랑 볼까 · 관람권</p>
      <h2 id="mtitle">${esc(item.title)}</h2>
      <dl><div><dt>함께</dt><dd>${w ? esc(w.label) : '누구든'}</dd></div>
      <div><dt>장소</dt><dd>${esc(v.name)}</dd></div>
      <div><dt>기간</dt><dd>${esc(formatPeriod(item))}</dd></div>
      <div><dt>내 혜택가</dt><dd>${formatWon(bp.price)}</dd></div></dl>
    </div>
    <div class="t-stub"><span class="hl">같이 갈래요?</span></div>
  </div>`;
}

function reviewItem(r) {
  return `<li class="review"><div class="rv-head"><b>${esc(r.nickname ?? '관람객')}</b><span class="rv-who">${esc(companionLabel(r.companion))}</span><span class="stars" aria-label="별점 ${r.rating}점">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span><span class="muted small">${esc((r.created_at ?? '').slice(0, 10))}</span></div>
    <p>${esc(r.body)}</p>
    <p class="rv-tags">${r.crowd ? `<span class="am">${CROWD[r.crowd]}</span>` : ''}${r.stay_minutes ? `<span class="am">${stayLabel(r.stay_minutes)}</span>` : ''}${(r.tags ?? []).map((t) => `<span class="am">${esc(t)}</span>`).join('')}</p>
    ${r.is_mine ? '' : `<button class="link small" data-report="${esc(r.id)}">신고</button>`}</li>`;
}

// ---------- 후기 작성 ----------
export function reviewForm(item, existing, errors = []) {
  const r = existing ?? {};
  return `<section class="wrap narrow">
    <a class="back" href="#/e/${esc(item.id)}">← ${esc(item.title)}</a>
    <h1 class="page-title">후기 남기기</h1>
    ${errors.length ? `<div class="alert" role="alert">${errors.map(esc).join('<br>')}</div>` : ''}
    <form data-form="review" data-id="${esc(item.id)}" class="stack">
      <fieldset><legend>누구와 갔나요? <span class="req">필수</span></legend><div class="pick-row">
        ${COMPANIONS.map((c) => `<label class="pick-mini"><input type="radio" name="companion" value="${c.id}"${r.companion === c.id ? ' checked' : ''} required>${companionArt(c.id, '')}<span>${c.label}</span></label>`).join('')}
      </div></fieldset>
      <fieldset><legend>만족도 <span class="req">필수</span></legend><div class="star-row">
        ${[5, 4, 3, 2, 1].map((n) => `<label class="ck"><input type="radio" name="rating" value="${n}"${r.rating === n ? ' checked' : ''} required><span aria-hidden="true">${'★'.repeat(n)}</span><span class="sr-only">${n}점</span></label>`).join('')}
      </div></fieldset>
      <fieldset><legend>붐빔 정도</legend>${Object.entries(CROWD).map(([k, l]) => `<label class="ck"><input type="radio" name="crowd" value="${k}"${r.crowd === +k ? ' checked' : ''}>${l}</label>`).join('')}</fieldset>
      <fieldset><legend>얼마나 머물렀나요?</legend>${STAY.map(([m, l]) => `<label class="ck"><input type="radio" name="stay" value="${m}"${stayPick(r.stay_minutes) === m ? ' checked' : ''}>${l}</label>`).join('')}</fieldset>
      <fieldset><legend>어땠나요? (5개까지)</legend>${REVIEW_TAGS.map((t) => `<label class="ck"><input type="checkbox" name="tags" value="${esc(t)}"${(r.tags ?? []).includes(t) ? ' checked' : ''}>${esc(t)}</label>`).join('')}</fieldset>
      <label class="field">한 줄 후기 <span class="req">필수</span><textarea name="body" maxlength="300" rows="4" required placeholder="같이 간 사람 입장에서 좋았던 점, 아쉬웠던 점을 적어 주세요.">${esc(r.body ?? '')}</textarea></label>
      <p class="muted small">사진은 받지 않아요. 다른 사람의 개인정보는 적지 말아 주세요.</p>
      <div class="actions"><button class="btn">저장</button>${existing ? `<button type="button" class="btn ghost danger" data-del-review="${esc(item.id)}">후기 삭제</button>` : ''}</div>
    </form></section>`;
}

// ---------- 로그인 ----------
export function login(next) {
  const providers = CONFIG.LOGIN_PROVIDERS;
  return `<section class="wrap narrow center">
    ${companionArt('friend', '')}
    <h1 class="page-title">로그인</h1>
    <p>둘러보기는 로그인 없이 할 수 있어요. 후기를 남기려면 로그인해 주세요.</p>
    <div class="stack login-btns">
      ${providers.includes('kakao') ? `<button class="btn kakao" data-login="kakao" data-next="${esc(next ?? '')}">카카오로 계속하기</button>` : ''}
      ${providers.includes('naver') ? `<button class="btn naver" data-login="naver" data-next="${esc(next ?? '')}">네이버로 계속하기</button>` : ''}
    </div>
    <p class="muted small">이름 대신 '관람객0000' 같은 별명으로 활동해요. 받는 정보와 보관 기간은 <a href="#/privacy">개인정보처리방침</a>에 있어요.</p>
    ${isLiveMode() ? '' : '<p class="muted small">체험판에서는 실제 계정 연결 없이 이 기기에서만 쓰는 임시 계정이 만들어져요.</p>'}
  </section>`;
}

// ---------- 내 정보 ----------
export function me(user, profile, date, myRevs, cat, prefs, visited = []) {
  const p = profile;
  const dist = p.residence?.region ? DISTRICTS[p.residence.region] : [];
  const tp = tasteProfile(visited, cat.itemsById, cat.venuesById);
  return `<section class="wrap narrow">
    <h1 class="page-title">${user ? `${esc(user.nickname)} 님` : '내 정보'}</h1>
    <div class="card-box stack taste" id="taste"><h2>나의 관람 기록</h2>
      ${tp.total ? `<p class="muted small">다녀왔어요로 남긴 ${tp.total}곳 기준이에요. 이 기기에만 저장돼요.</p>
      <div class="taste-bars">${tp.kinds.map((k) => `<div><span>${k.label}</span><span class="bar"><i style="width:${k.pct}%"></i></span><b>${k.pct}%</b></div>`).join('')}</div>
      ${tp.who.length ? `<p>주로 <b>${tp.who.map((c) => `${esc(c.label)} ${c.pct}%`).join(', ')}</b> 다녀왔어요.</p>` : ''}
      <h3>최근 다녀온 곳</h3><ul class="stubs">${tp.recent.map((r) => `<li><a href="#/e/${esc(r.id)}">${esc(r.item.title)}</a>${r.companion ? ` · ${esc(companionLabel(r.companion))}` : ''}${r.date ? ` · <span class="muted">${esc(r.date)}</span>` : ''}</li>`).join('')}</ul>`
      : '<p class="muted">상세 화면에서 다녀왔어요를 누르면 전시·공연·축제 비율과 누구와 다녔는지가 여기 쌓여요.</p>'}
    </div>
    <form data-form="benefit" class="stack card-box" id="benefit">
      <h2>내 혜택 조건</h2>
      <p class="muted small">이 기기에만 저장되고 서버로 보내지 않아요. 가격 계산에만 써요.</p>
      <label class="field">나이대<select name="age">${Object.entries(AGE_LABEL).map(([k, l]) => `<option value="${k}"${p.age === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="two">
        <label class="field">사는 곳<select name="region"><option value="">선택 안 함</option>${REGIONS.map((r) => `<option${p.residence?.region === r ? ' selected' : ''}>${r}</option>`).join('')}</select></label>
        <label class="field">시·군·구<select name="district"><option value="">선택 안 함</option>${dist.map((d) => `<option${p.residence?.district === d ? ' selected' : ''}>${d}</option>`).join('')}</select></label>
      </div>
      <fieldset><legend>해당하는 것</legend>
        <label class="ck"><input type="checkbox" name="disabled"${p.disabled ? ' checked' : ''}>등록 장애인</label>
        <label class="ck"><input type="checkbox" name="veteran"${p.veteran ? ' checked' : ''}>국가유공자·보훈대상자</label>
        <label class="ck"><input type="checkbox" name="nuri"${p.nuri ? ' checked' : ''}>문화누리카드</label>
        <label class="ck"><input type="checkbox" name="student"${p.student ? ' checked' : ''}>대학생</label>
      </fieldset>
      <label class="field">방문 예정일 <span class="muted small">(문화가 있는 날 할인 계산)</span><input type="date" name="date" value="${esc(date ?? '')}"></label>
      <button class="btn">저장</button>
    </form>
    <form data-form="prefs" class="card-box stack"><h2>보기 설정</h2>
      <label class="ck"><input type="checkbox" name="bigText"${prefs.bigText ? ' checked' : ''}>큰 글씨로 보기</label><button class="btn ghost">적용</button></form>
    ${user ? `<div class="card-box stack"><h2>계정</h2>
      <p class="muted small">${esc(user.provider)} 로그인</p>
      <form data-form="nick" class="search"><label class="sr-only" for="nick">닉네임</label><input id="nick" name="nick" value="${esc(user.nickname)}" maxlength="20"><button class="btn ghost">닉네임 변경</button></form>
      <h3>내가 쓴 후기 ${myRevs.length}건</h3>
      ${myRevs.length ? `<ul class="list">${myRevs.map((r) => { const it = cat.itemsById[r.event_id]; return `<li><a href="#/e/${esc(r.event_id)}">${esc(it?.title ?? '종료된 항목')}</a> · ${esc(companionLabel(r.companion))} · ${'★'.repeat(r.rating)}</li>`; }).join('')}</ul>` : '<p class="muted">아직 없어요.</p>'}
      <div class="actions"><button class="btn ghost" data-logout>로그아웃</button><button class="btn ghost danger" data-withdraw>탈퇴</button></div>
    </div>` : `<div class="card-box"><p>후기를 쓰려면 로그인해 주세요.</p><a class="btn ghost" href="#/login">로그인</a></div>`}
  </section>`;
}

// ---------- 가고싶어요 ----------
export function savedPage(cat, ctx) {
  const items = ctx.saved.map((id) => cat.itemsById[id]).filter(Boolean);
  const gone = ctx.saved.length - items.length;
  return `<section class="wrap"><h1 class="page-title">가고싶어요</h1>
    ${gone ? `<p class="muted">끝났거나 내려간 항목 ${gone}건은 목록에서 뺐어요.</p>` : ''}
    ${items.length ? `<div class="cards">${items.map((i) => card(i, cat, ctx)).join('')}</div>` : empty('아직 담은 곳이 없어요', '마음에 드는 곳에서 가고싶어요를 눌러 두면 여기 모여요.', '<a class="btn" href="#/explore">둘러보기</a>')}
  </section>`;
}

// ---------- 시설 ----------
export function venuePage(v, cat, ctx) {
  const items = cat.items.filter((i) => i.venue_id === v.id);
  const home = safeUrl(v.homepage);
  return `<section class="wrap"><button type="button" class="back" data-back>← 뒤로</button>
    <h1 class="page-title">${esc(v.name)}</h1>
    <p>${esc(VENUE_TYPES[v.type] ?? '')} · ${esc(v.region)} ${esc(v.district ?? '')} · ${esc(v.address ?? '')}</p>
    <p class="muted">${esc(v.hours ?? '')}${v.closed ? ` · 휴관 ${esc(v.closed)}` : ''}</p>
    <p class="amen">${Object.entries(AMENITIES).map(([k, l]) => v.amenities?.[k] === true ? `<span class="am">${l}</span>` : '').join('')}</p>
    <div class="actions"><a class="btn ghost" href="https://map.naver.com/p/search/${encodeURIComponent(v.name)}" target="_blank" rel="noopener">네이버 지도</a>${home ? `<a class="btn ghost" href="${esc(home)}" target="_blank" rel="noopener">공식 사이트</a>` : ''}</div>
    <h2>지금 볼 수 있는 것 ${items.length}</h2>
    <div class="cards">${items.map((i) => card(i, cat, ctx)).join('')}</div></section>`;
}

// ---------- 기관 ----------
export function orgPage(user, status, notice = '') {
  return `<section class="wrap narrow">
    <h1 class="page-title">기관 담당자 안내</h1>
    <p>박물관·미술관·공연장·지자체 담당자라면 기관 계정으로 전시와 행사 일정을 직접 알려 주실 수 있어요. 보내 주신 내용은 운영자가 공식 페이지와 대조한 뒤 공개해요.</p>
    ${notice ? `<div class="alert ok" role="status">${esc(notice)}</div>` : ''}
    ${!user ? `<div class="card-box"><p>먼저 로그인해 주세요.</p><a class="btn" href="#/login?next=${encodeURIComponent('#/org')}">로그인</a></div>`
    : status.member ? `<form data-form="submission" class="card-box stack"><h2>${esc(status.member.org_name)} · 일정 보내기</h2>
        <label class="field">제목<input name="title" required maxlength="120"></label>
        <div class="two"><label class="field">장르<select name="category">${CATEGORIES.map((c) => `<option>${c}</option>`).join('')}</select></label>
        <label class="field">성인 요금(원)<input name="price" type="number" min="0" step="500" required></label></div>
        <div class="two"><label class="field">시작일<input name="start" type="date" required></label><label class="field">종료일<input name="end" type="date"></label></div>
        <label class="field">공식 안내 페이지<input name="url" type="url" required placeholder="https://"></label>
        <label class="field">소개(2문장)<textarea name="summary" maxlength="220" rows="3"></textarea></label>
        <button class="btn">검수 요청 보내기</button></form>`
    : `<form data-form="orgreq" class="card-box stack"><h2>기관 계정 신청</h2>
        ${status.requests.length ? `<p class="alert">신청 ${status.requests.length}건 · 상태: ${esc({ pending: '검토 중', approved: '승인', rejected: '반려' }[status.requests[0].status])}</p>` : ''}
        <label class="field">기관명<input name="org_name" required maxlength="60"></label>
        <label class="field">기관 유형<select name="org_type">${['국공립', '지자체', '사립', '민간기획'].map((t) => `<option>${t}</option>`).join('')}</select></label>
        <div class="two"><label class="field">담당자 이름<input name="contact_name" required maxlength="30"></label>
        <label class="field">업무용 이메일<input name="contact_email" type="email" required></label></div>
        <label class="field">기관 홈페이지<input name="homepage" type="url" placeholder="https://"></label>
        <label class="field">남길 말<textarea name="message" maxlength="500" rows="3"></textarea></label>
        <button class="btn">신청하기</button>
        ${isLiveMode() ? '' : '<p class="muted small">체험판에서는 신청이 저장되지 않아요.</p>'}</form>`}
  </section>`;
}

// ---------- 정적 페이지 ----------
export function about(cat) {
  const byRegion = REGIONS.map((r) => `${r} ${cat.venues.filter((v) => v.region === r).length}곳`).join(' · ');
  return `<section class="wrap narrow prose">
    <h1 class="page-title">누구랑 볼까</h1>
    <p class="lead">같이 가는 사람을 기준으로 수도권 전시·공연·박물관·미술관을 찾는 공공 정보 서비스예요.</p>
    <h2>왜 만들었나요</h2>
    <p>엄마와 갈 곳, 아이와 갈 곳, 혼자 갈 곳은 서로 달라요. 그런데 지금 정보는 티켓 판매처마다 흩어져 있고, 무료 전시나 상설전시, 지자체 행사는 잘 보이지 않아요. 할인 조건도 기관마다 달라 내가 얼마를 내는지 알기 어려워요.</p>
    <h2>무엇을 하나요</h2>
    <ul><li>동행(혼자·부모님·친구·연인·아이)에 맞는 순서로 보여 주고, 왜 맞는지 이유를 함께 보여 줘요.</li>
    <li>나이, 거주지, 장애·보훈, 문화누리카드, 문화가 있는 날을 반영한 내 혜택가를 계산해요.</li>
    <li>작품이 어느 나라·권역에서 왔는지, 해설 프로그램이 있는지로도 찾을 수 있어요.</li>
    <li>다녀온 사람이 누구와 갔는지 남긴 후기로 추천이 점점 정확해져요.</li></ul>
    <h2>지금 담긴 정보</h2><p>${byRegion} · 항목 ${cat.items.length}건 · 기준일 ${esc(cat.collectedAt ?? '-')}. 매주 공식 사이트를 확인해 바뀐 것만 반영하고, 끝난 전시는 자동으로 내려가요.</p>
    <h2>이미지와 저작권</h2><p>포스터와 대표 작품 이미지는 복사해 저장하지 않고 주최 기관 페이지의 원본을 링크로 보여 주며, 출처를 함께 적어요. 기관이 원하지 않으면 바로 내려요. 사용자 후기에는 사진을 받지 않아요.</p>
    ${CONFIG.FEEDBACK_URL ? `<p><a class="btn" href="${esc(safeUrl(CONFIG.FEEDBACK_URL) ?? '#')}" target="_blank" rel="noopener">의견 보내기</a></p>` : ''}
  </section>`;
}

export function dataPage(cat) {
  return `<section class="wrap narrow prose">
    <h1 class="page-title">공개 데이터</h1>
    <p>누구랑 볼까가 모은 수도권 문화시설·전시·공연 정보를 누구나 내려받아 쓸 수 있어요. 쓰실 때는 "누구랑 볼까"와 각 주최 기관을 출처로 적어 주세요. 이미지 파일은 포함하지 않아요.</p>
    <ul class="list"><li><a href="./data/open/events.csv" download>전시·공연 목록 (CSV, ${cat.items.length}건)</a></li>
    <li><a href="./data/open/venues.csv" download>문화시설 목록 (CSV, ${cat.venues.length}곳)</a></li>
    <li><a href="./data/open/catalog.json" download>전체 데이터 (JSON, 할인·해설·출신 정보 포함)</a></li></ul>
    <p class="muted small">기준일 ${esc(cat.collectedAt ?? '-')}. 각 항목의 source_url 이 근거 페이지예요. 시설 좌표(lat, lng)는 대표 위치의 대략값이라 거리는 직선거리 참고용으로만 써 주세요.</p>
  </section>`;
}

export function privacy() {
  const contact = CONFIG.CONTACT_EMAIL ? `<a href="mailto:${esc(CONFIG.CONTACT_EMAIL)}">${esc(CONFIG.CONTACT_EMAIL)}</a>` : '문의 창구를 준비하고 있어요';
  return `<section class="wrap narrow prose"><h1 class="page-title">개인정보처리방침</h1>
  <p>누구랑 볼까(이하 "서비스")는 개인정보 보호법에 따라 이용자의 개인정보를 보호하고, 관련 고충을 신속하게 처리하기 위해 다음과 같이 처리방침을 둡니다. 시행일: 2026년 12월.</p>
  <h2>1. 처리하는 항목과 목적</h2>
  <table class="dc"><thead><tr><th>구분</th><th>항목</th><th>목적</th></tr></thead><tbody>
  <tr><td>회원(소셜 로그인)</td><td>카카오·네이버 회원 식별값, 카카오 프로필 닉네임·사진 주소, 이메일(제공에 동의한 경우)</td><td>본인 확인, 후기 작성자 구분, 부정 이용 방지</td></tr>
  <tr><td>활동</td><td>가명 닉네임, 작성한 후기(동행 유형·별점·내용), 신고 내역</td><td>후기 서비스 제공, 동행별 추천 계산</td></tr>
  <tr><td>기관 계정 신청</td><td>기관명, 담당자 이름, 업무용 이메일, 기관 홈페이지</td><td>기관 확인과 연락</td></tr>
  </tbody></table>
  <p>나이대·거주지·장애/보훈 여부·문화누리카드 등 '내 혜택 조건', 고른 동행, 가고싶어요·다녀왔어요 목록은 이용자 기기에만 저장되며 서비스가 수집하지 않습니다. '내 위치'를 누르면 브라우저가 묻는 위치 권한으로 현재 좌표를 받아 기기 안에서 거리 계산에만 쓰며, 좌표는 저장하거나 서버로 보내지 않습니다. 비회원 열람 시에는 개인정보를 수집하지 않습니다.</p>
  <h2>2. 보유 기간</h2><p>회원 탈퇴 시 계정, 후기, 신고 내역을 지체 없이 삭제합니다. 기관 신청 정보는 처리 완료 후 1년간 보관 뒤 삭제합니다.</p>
  <h2>3. 처리 위탁과 국외 이전</h2><p>서비스는 데이터 저장과 로그인 처리를 Supabase Inc.(미국)에 위탁하며, 데이터는 Supabase 서울 리전(대한민국)에 저장됩니다. 웹 페이지는 GitHub Pages(GitHub Inc., 미국)로 제공됩니다. 위탁 업체의 접근은 서비스 운영에 필요한 범위로 한정됩니다.</p>
  <h2>4. 제3자 제공</h2><p>개인정보를 제3자에게 제공하지 않습니다. 공개 데이터에는 개인정보가 포함되지 않습니다.</p>
  <h2>5. 이용자의 권리</h2><p>이용자는 언제든 '내 정보'에서 닉네임 변경, 후기 수정·삭제, 탈퇴를 할 수 있고, 아래 연락처로 열람·정정·삭제·처리정지를 요구할 수 있습니다.</p>
  <h2>6. 안전성 확보 조치</h2><p>데이터베이스 행 단위 접근 제어(RLS)로 본인 정보만 수정할 수 있게 하고, 실명 대신 가명 닉네임을 사용하며, 전송 구간은 HTTPS로 암호화합니다.</p>
  <h2>7. 개인정보 보호책임자</h2><p>연락처: ${contact}</p>
  <p>개인정보 침해 신고: 개인정보침해신고센터(국번 없이 118), 개인정보분쟁조정위원회(1833-6972)</p></section>`;
}

export function terms() {
  return `<section class="wrap narrow prose"><h1 class="page-title">이용약관</h1>
  <h2>1. 목적</h2><p>이 약관은 누구랑 볼까가 제공하는 문화예술 정보 탐색 서비스의 이용 조건을 정합니다.</p>
  <h2>2. 정보의 성격</h2><p>서비스의 전시·공연 정보는 각 기관의 공식 자료를 바탕으로 정리한 참고 정보입니다. 일정·가격·할인 조건은 바뀔 수 있으니 방문 전 공식 안내를 확인해 주세요. 서비스는 티켓을 판매하지 않습니다.</p>
  <h2>3. 후기</h2><p>후기는 직접 다녀온 경험을 적어 주세요. 광고, 욕설, 다른 사람의 개인정보, 저작권을 침해하는 내용은 예고 없이 숨기거나 삭제할 수 있습니다. 신고가 3건 이상 쌓인 후기는 검토 전까지 자동으로 숨겨집니다. 후기의 저작권은 작성자에게 있으며, 서비스 안에서 보여 주고 동행 통계를 내는 데 쓰입니다.</p>
  <h2>4. 기관 계정</h2><p>기관 계정으로 보낸 일정은 운영자 검수 후 공개됩니다. 사실과 다른 정보는 공개하지 않을 수 있습니다.</p>
  <h2>5. 이미지</h2><p>포스터와 작품 이미지는 주최 기관 원본을 링크로 보여 주며 저작권은 각 권리자에게 있습니다. 권리자가 요청하면 즉시 내립니다.</p>
  <h2>6. 탈퇴</h2><p>회원은 언제든 '내 정보'에서 탈퇴할 수 있으며, 탈퇴 시 작성한 후기도 함께 삭제됩니다.</p>${CONFIG.CONTACT_EMAIL ? `
  <h2>7. 문의</h2><p>정보 오류 제보, 이미지 삭제 요청, 그 밖의 문의는 <a href="mailto:${esc(CONFIG.CONTACT_EMAIL)}">${esc(CONFIG.CONTACT_EMAIL)}</a>로 보내 주세요.</p>` : ''}</section>`;
}

export function notFound() {
  return `<section class="wrap">${empty('찾는 페이지가 없어요', '끝난 전시이거나 주소가 바뀌었을 수 있어요.', '<a class="btn" href="#/explore">둘러보기</a>')}</section>`;
}
