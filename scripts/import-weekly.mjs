#!/usr/bin/env node
// 주간 반영: 금요일 수집 JSON → 검사 → 현재 DB와 비교 → 바뀐 것만 반영 → 기록.
//  node scripts/import-weekly.mjs <수집파일.json> [--apply]
//  --apply 가 없으면 비교 결과만 보여 준다(드라이런).
// 환경 변수: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (GitHub Actions 비밀값으로 넣는다)
// 규칙
//  - 새 항목은 published=true 로 넣는다(검사를 통과한 공식 출처 기반).
//  - 이번 수집에 없는 기존 항목은 지우지 않고 needs_check=true 로 표시한다(운영자가 확인).
//  - 끝난 항목은 nugu_events_live 뷰에서 자동으로 빠지므로 따로 지우지 않는다.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { validateCatalog, diffRows, VENUE_FIELDS, ITEM_FIELDS } from './lib/validate.mjs';

const [file, ...flags] = process.argv.slice(2);
const apply = flags.includes('--apply');
if (!file) { console.error('사용법: node scripts/import-weekly.mjs <수집파일.json> [--apply]'); process.exit(2); }

const doc = JSON.parse(readFileSync(file, 'utf8'));
const { errors, warnings } = validateCatalog(doc);
warnings.forEach((w) => console.log('주의:', w));
if (errors.length) { errors.forEach((e) => console.error('오류:', e)); console.error(`검사 실패 ${errors.length}건 — 반영하지 않았어요.`); process.exit(1); }

const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const rest = async (path, init = {}) => {
  const res = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path} → ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json().catch(() => null);
};

const toVenueRow = (v) => Object.fromEntries(VENUE_FIELDS.map((k) => [k, v[k] ?? null]));
const toEventRow = (e) => ({ ...Object.fromEntries(ITEM_FIELDS.map((k) => [k, e[k] ?? null])), published: true, needs_check: false });

let curVenues = []; let curEvents = [];
if (URL_ && KEY) {
  [curVenues, curEvents] = await Promise.all([rest(`nugu_venues?select=id,${VENUE_FIELDS.join(',')}`), rest(`nugu_events?select=id,${ITEM_FIELDS.join(',')}`)]);
} else if (apply) {
  console.error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY 가 없어 반영할 수 없어요.'); process.exit(2);
} else {
  console.log('DB 연결 정보가 없어 전부 새 항목으로 보고 비교해요.');
}

const dv = diffRows(curVenues, doc.venues, VENUE_FIELDS);
const de = diffRows(curEvents, doc.items, ITEM_FIELDS);
const report = {
  collected_at: doc.collected_at,
  venues: { added: dv.added.length, changed: dv.changed.length, unchanged: dv.unchanged.length, missing: dv.missing.length },
  events: { added: de.added.length, changed: de.changed.length, unchanged: de.unchanged.length, missing: de.missing.length },
  added_titles: de.added.map((x) => x.title),
  changed_titles: de.changed.map((x) => x.title),
  missing_titles: de.missing.map((x) => x.title),
};
console.log(JSON.stringify(report, null, 2));
mkdirSync('reports', { recursive: true });
writeFileSync(`reports/import-${doc.collected_at}.json`, JSON.stringify(report, null, 2));

if (!apply) { console.log('드라이런이라 반영하지 않았어요. --apply 로 실행하면 반영해요.'); process.exit(0); }

const upsert = (table, rows) => rows.length && rest(`${table}?on_conflict=id`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) });
await upsert('nugu_venues', [...dv.added, ...dv.changed].map(toVenueRow));
for (let i = 0; i < de.added.length + de.changed.length; i += 200) {
  await upsert('nugu_events', [...de.added, ...de.changed].slice(i, i + 200).map(toEventRow));
}
if (de.missing.length) {
  const ids = de.missing.map((x) => `"${x.id}"`).join(',');
  await rest(`nugu_events?id=in.(${ids})`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ needs_check: true }) });
}
await rest('nugu_import_log', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({
  source: `weekly:${doc.collected_at}`, venues: doc.venues.length, events: doc.items.length,
  added: de.added.length, changed: de.changed.length, missing: de.missing.length,
  note: warnings.length ? `주의 ${warnings.length}건` : null,
}) });
console.log(`반영 완료: 새 항목 ${de.added.length}, 변경 ${de.changed.length}, 확인 필요 ${de.missing.length}`);
