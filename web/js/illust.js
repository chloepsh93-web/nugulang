// 끌로이의 원본 손그림 6장만 쓴다. 새로 그리거나 색을 바꾸지 않는다(디자인 가이드 '일러스트' 원칙).
const FILE = { solo: 'solo', parent: 'parents', friend: 'friends', date: 'couple', kids: 'kids' };

// 동행 그림. label이 비면 장식 그림으로 취급해 화면 낭독기에서 건너뛴다.
export function companionArt(id, label = '') {
  const f = FILE[id] ?? 'solo';
  return `<img class="illust" src="./img/${f}.webp" width="480" height="480" alt="${label ? `${label} 그림` : ''}" loading="lazy" decoding="async">`;
}

// 첫 화면 큰 그림: 머스터드 면 위에 원본 대표 그림 한 장.
export function heroArt() {
  return `<figure class="hero-art"><img class="illust" src="./img/hero.webp" width="1200" height="678" alt="" decoding="async"></figure>`;
}

// 포스터가 없으면 그림으로 채우지 않고 캡션만 보여 준다.
export function placeholderArt() { return ''; }

// 로고는 글자 워드마크만 쓴다.
export const logoMark = '';
