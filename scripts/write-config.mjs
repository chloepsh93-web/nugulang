#!/usr/bin/env node
// 배포할 때 GitHub 변수로 web/js/config.js 값을 채운다. 값이 없으면 체험판 그대로 둔다.
import { readFileSync, writeFileSync } from 'node:fs';
const p = new URL('../web/js/config.js', import.meta.url);
let s = readFileSync(p, 'utf8');
for (const k of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'CONTACT_EMAIL', 'SITE_URL', 'FEEDBACK_URL']) {
  const v = process.env[k];
  if (!v) continue;
  if (!/^[\w.@:/+=-]+$/.test(v)) { console.error(`${k} 값 형식이 이상해요`); process.exit(1); }
  s = s.replace(new RegExp(`${k}: '[^']*'`), `${k}: '${v}'`);
}
writeFileSync(p, s);

// 공유 미리보기(카톡·문자)는 절대 주소만 읽는다. SITE_URL이 있으면 og:image·og:url을 절대 주소로 바꾼다.
const site = process.env.SITE_URL;
if (site) {
  const base = site.endsWith('/') ? site : site + '/';
  const hp = new URL('../web/index.html', import.meta.url);
  let h = readFileSync(hp, 'utf8');
  h = h.replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${base}assets/og.png">`);
  if (!h.includes('property="og:url"')) h = h.replace('<meta property="og:locale"', `<meta property="og:url" content="${base}">\n<meta property="og:locale"`);
  writeFileSync(hp, h);
}
console.log('config.js 준비 완료', process.env.SUPABASE_URL ? '(실서비스 모드)' : '(체험판 모드)');
