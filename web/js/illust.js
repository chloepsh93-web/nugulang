// 검은 선 인물 일러스트 (흰 바탕 · 머스터드 포인트). 모두 인라인 SVG 문자열.
const S = 'stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"';

// 한 사람: (x, 발끝 y), 키 h. opts: {arm:'down'|'wave'|'hold-r'|'hold-l'|'point', accent:boolean, hair, bag}
function person(x, y, h = 110, o = {}) {
  const k = h / 110;
  const head = 11 * k;
  const hy = y - h + head;
  const neck = hy + head;
  const hip = y - 44 * k;
  const sh = neck + 8 * k;
  const w = 13 * k;
  let p = '';
  // 몸통(코트 실루엣)
  p += `<path ${S} d="M${x - w} ${sh} Q${x} ${neck + 2 * k} ${x + w} ${sh} L${x + w + 3 * k} ${hip + 6 * k} L${x - w - 3 * k} ${hip + 6 * k} Z" ${o.accent ? 'fill="var(--mustard)"' : 'fill="var(--paper)"'}/>`;
  // 다리
  p += `<path ${S} d="M${x - 5 * k} ${hip + 6 * k} L${x - 7 * k} ${y}"/><path ${S} d="M${x + 5 * k} ${hip + 6 * k} L${x + 7 * k} ${y}"/>`;
  p += `<path ${S} d="M${x - 7 * k} ${y} l-6 0"/><path ${S} d="M${x + 7 * k} ${y} l6 0"/>`;
  // 팔
  const arm = (side, kind) => {
    const sx = x + side * w;
    if (kind === 'wave') return `<path ${S} d="M${sx} ${sh + 2 * k} Q${sx + side * 14 * k} ${sh - 4 * k} ${sx + side * 12 * k} ${sh - 22 * k}"/>`;
    if (kind === 'point') return `<path ${S} d="M${sx} ${sh + 2 * k} L${sx + side * 26 * k} ${sh - 6 * k}"/>`;
    if (kind === 'hold') return `<path ${S} d="M${sx} ${sh + 2 * k} Q${sx + side * 10 * k} ${sh + 20 * k} ${sx + side * 18 * k} ${sh + 26 * k}"/>`;
    if (kind === 'low') return `<path ${S} d="M${sx} ${sh + 2 * k} Q${sx + side * 12 * k} ${sh + 30 * k} ${sx + side * 14 * k} ${sh + 44 * k}"/>`;
    return `<path ${S} d="M${sx} ${sh + 2 * k} Q${sx + side * 6 * k} ${sh + 20 * k} ${sx + side * 4 * k} ${sh + 34 * k}"/>`;
  };
  p += arm(-1, o.left ?? 'down') + arm(1, o.right ?? 'down');
  // 머리
  p += `<circle cx="${x}" cy="${hy}" r="${head}" ${S} fill="var(--paper)"/>`;
  if (o.hair === 'bun') p += `<circle cx="${x}" cy="${hy - head - 3 * k}" r="${4.5 * k}" ${S} fill="var(--ink)"/>`;
  if (o.hair === 'long') p += `<path ${S} d="M${x - head} ${hy} Q${x - head - 3 * k} ${hy + head + 8 * k} ${x - head + 2 * k} ${hy + head + 12 * k}"/><path ${S} d="M${x + head} ${hy} Q${x + head + 3 * k} ${hy + head + 8 * k} ${x + head - 2 * k} ${hy + head + 12 * k}"/>`;
  if (o.hair === 'cap') p += `<path ${S} d="M${x - head} ${hy - 2 * k} Q${x} ${hy - head - 6 * k} ${x + head} ${hy - 2 * k} L${x + head + 7 * k} ${hy - 1 * k}" fill="var(--mustard)"/>`;
  if (o.hair === 'gray') p += `<path ${S} d="M${x - head + 1} ${hy - 4 * k} Q${x} ${hy - head - 4 * k} ${x + head - 1} ${hy - 4 * k}"/><path ${S} d="M${x - 4 * k} ${hy + 3 * k} l8 0" stroke-width="1.6"/>`;
  if (o.bag) p += `<path ${S} d="M${x + w} ${sh + 4 * k} L${x + w + 8 * k} ${hip}"/><rect x="${x + w + 3 * k}" y="${hip}" width="${11 * k}" height="${10 * k}" rx="2" ${S} fill="var(--mustard)"/>`;
  return p;
}

function frame(x, y, w, h, fill = 'var(--mustard)') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" ${S} fill="var(--paper)"/>` +
    `<rect x="${x + 7}" y="${y + 7}" width="${w - 14}" height="${h - 14}" ${S} stroke-width="1.6" fill="${fill}"/>`;
}
const heart = (x, y, s = 1) => `<path ${S} fill="var(--mustard)" d="M${x} ${y + 6 * s} C${x - 10 * s} ${y - 2 * s} ${x - 6 * s} ${y - 10 * s} ${x} ${y - 4 * s} C${x + 6 * s} ${y - 10 * s} ${x + 10 * s} ${y - 2 * s} ${x} ${y + 6 * s} Z"/>`;
const floor = (w, y) => `<path ${S} stroke-width="1.6" d="M8 ${y} L${w - 8} ${y}"/>`;

const SCENES = {
  solo: () => frame(70, 22, 56, 44) + person(88, 150, 112, { right: 'hold', left: 'down', bag: true, accent: false }) + floor(200, 151),
  parent: () => frame(110, 20, 60, 46) + person(62, 150, 108, { hair: 'gray', right: 'hold' }) + person(112, 150, 112, { hair: 'long', left: 'hold', accent: true }) + floor(200, 151),
  friend: () => frame(64, 18, 72, 40) + person(66, 150, 110, { right: 'point', hair: 'cap' }) + person(130, 150, 112, { left: 'wave', hair: 'bun', accent: true }) + floor(200, 151),
  date: () => frame(70, 18, 60, 40) + person(76, 150, 110, { right: 'hold' }) + person(120, 150, 104, { left: 'hold', hair: 'long', accent: true }) + heart(98, 52, 1.1) + floor(200, 151),
  kids: () => frame(110, 22, 54, 42) + person(70, 150, 114, { right: 'low', hair: 'bun' }) + person(112, 150, 66, { left: 'wave', accent: true, hair: 'cap' }) + floor(200, 151),
};

// 같은 속성이 두 번 들어간 태그를 정리한다: 색 채움은 'none'보다 우선, 나머지는 뒤의 값(HTML 파서는 앞의 값을 쓰므로 미리 정리).
function clean(svg) {
  return svg.replace(/<([a-z]+)((?:\s+[\w:-]+="[^"]*")+)\s*(\/?)>/g, (m, tag, attrs, slash) => {
    const map = new Map();
    for (const [, k, v] of attrs.matchAll(/([\w:-]+)="([^"]*)"/g)) {
      if (k === 'fill' && v === 'none' && map.has('fill')) continue; // 색 채움이 'none' 보다 우선
      map.delete(k); map.set(k, v);
    }
    return `<${tag}${[...map].map(([k, v]) => ` ${k}="${v}"`).join('')}${slash ? '/' : ''}>`;
  });
}

export function companionArt(id, label = '') {
  const body = (SCENES[id] ?? SCENES.solo)();
  return clean(`<svg viewBox="0 0 200 160" role="img" aria-label="${label}" class="illust">${body}</svg>`);
}

export function heroArt() {
  return clean(`<svg viewBox="0 0 420 200" role="img" aria-label="전시장에서 작품을 보는 사람들" class="illust hero-illust">
    ${frame(40, 24, 90, 64)}${frame(170, 14, 70, 90, 'var(--paper)')}<circle cx="205" cy="52" r="16" fill="var(--mustard)" ${S}/>${frame(282, 30, 96, 56)}
    ${person(78, 190, 118, { right: 'point', bag: true })}${person(150, 190, 72, { left: 'wave', accent: true, hair: 'cap' })}
    ${person(250, 190, 112, { hair: 'long', right: 'hold' })}${person(292, 190, 116, { left: 'hold', accent: true })}
    ${person(360, 190, 104, { hair: 'gray', left: 'hold' })}
    <path ${S} stroke-width="1.6" d="M10 191 L410 191"/></svg>`);
}

export function placeholderArt(category = '') {
  const map = { '전시': 'solo', '상설전시': 'parent', '뮤지컬': 'date', '연극': 'date', '공연': 'friend', '축제·행사': 'kids' };
  return `<div class="ph">${companionArt(map[category] ?? 'solo', category)}<span class="ph-cat">${category}</span></div>`;
}

export const logoMark = clean(`<svg viewBox="0 0 40 40" aria-hidden="true" class="logo-mark"><rect x="5" y="7" width="30" height="24" rx="2" fill="var(--paper)" ${S}/><rect x="10" y="12" width="20" height="14" fill="var(--mustard)" ${S} stroke-width="1.6"/><path ${S} d="M14 36 L20 31 L26 36"/></svg>`);
