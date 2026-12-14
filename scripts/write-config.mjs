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
console.log('config.js 준비 완료', process.env.SUPABASE_URL ? '(실서비스 모드)' : '(체험판 모드)');
