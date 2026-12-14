#!/usr/bin/env node
// 수집 JSON → 웹 내장 데이터(catalog.json) + 개방 데이터(CSV·JSON) + Supabase 시드 SQL
// 사용: node scripts/build-catalog.mjs data/raw/seed-2026-12-14.json
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCatalog } from './lib/validate.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// 인자가 없으면 data/raw 에서 파일명 날짜(YYYY-MM-DD)가 가장 늦은 수집 파일을 쓴다.
const latestRaw = () => {
  const dir = new URL('../data/raw/', import.meta.url);
  const day = (f) => f.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? '';
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort((a, b) => day(a).localeCompare(day(b)) || a.localeCompare(b));
  return files.length ? fileURLToPath(new URL(files.at(-1), dir)) : null;
};
const src = process.argv[2] ?? latestRaw();
if (!src) { console.error('사용법: node scripts/build-catalog.mjs <수집 JSON>'); process.exit(2); }
const doc = JSON.parse(readFileSync(src, 'utf8'));
const { errors, warnings } = validateCatalog(doc);
if (errors.length) { console.error('검증 실패:\n- ' + errors.join('\n- ')); process.exit(1); }
if (warnings.length) console.warn(`경고 ${warnings.length}건 (빌드는 계속):\n- ` + warnings.join('\n- '));

const venues = [...doc.venues].sort((a, b) => a.id.localeCompare(b.id));
const items = [...doc.items].sort((a, b) => a.id.localeCompare(b.id));
const catalog = { collected_at: doc.collected_at, venues, items };

const out = (p, s) => { const f = resolve(root, p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, s); };
out('web/data/catalog.json', JSON.stringify(catalog));

// 개방 데이터 (공공누리 제1유형에 준해 출처 표기 조건으로 개방)
const csvCell = (v) => {
  const s = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows, cols) => '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n';
const vById = Object.fromEntries(venues.map((v) => [v.id, v]));
out('web/data/open/venues.csv', csv(venues, ['id', 'name', 'type', 'region', 'district', 'address', 'homepage', 'hours', 'closed', 'source_url']));
out('web/data/open/events.csv', csv(items.map((it) => ({
  ...it, venue_name: vById[it.venue_id].name, region: vById[it.venue_id].region,
  price_base: it.price?.base, origin_countries: (it.origin?.countries ?? []).join(' '),
  docent: it.docent?.available,
})), ['id', 'title', 'category', 'venue_name', 'region', 'start_date', 'end_date', 'price_base', 'docent', 'origin_countries', 'organizer', 'organizer_type', 'source_url']));
out('web/data/open/catalog.json', JSON.stringify({ license: '출처(누구랑 볼까, 각 주최 기관) 표기 시 자유 이용', ...catalog }, null, 1));

// Supabase 시드 SQL (재실행 안전: upsert)
const lit = (v) => (v == null ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const jlit = (v) => `${lit(JSON.stringify(v ?? null))}::jsonb`;
const arr = (a) => (a?.length ? `array[${a.map(lit).join(',')}]::text[]` : `'{}'::text[]`);
let sql = `-- 자동 생성: scripts/build-catalog.mjs (${doc.collected_at})\n-- 01_schema.sql 실행 후 SQL Editor에서 실행. 여러 번 실행해도 안전합니다.\nbegin;\n`;
for (const v of venues) {
  sql += `insert into public.nugu_venues (id,name,type,region,district,address,lat,lng,homepage,hours,closed,amenities,source_url)
values (${[v.id, v.name, v.type, v.region, v.district, v.address].map(lit).join(',')},${v.lat ?? 'null'},${v.lng ?? 'null'},${[v.homepage, v.hours, v.closed].map(lit).join(',')},${jlit(v.amenities ?? {})},${lit(v.source_url)})
on conflict (id) do update set name=excluded.name,type=excluded.type,region=excluded.region,district=excluded.district,address=excluded.address,lat=excluded.lat,lng=excluded.lng,homepage=excluded.homepage,hours=excluded.hours,closed=excluded.closed,amenities=excluded.amenities,source_url=excluded.source_url,updated_at=now();\n`;
}
for (const it of items) {
  sql += `insert into public.nugu_events (id,venue_id,title,category,start_date,end_date,price,discounts,docent,origin,companions,age_limit,summary,poster_url,featured_works,organizer,organizer_type,source_url,booking_url,published)
values (${[it.id, it.venue_id, it.title, it.category, it.start_date, it.end_date].map(lit).join(',')},${jlit(it.price)},${jlit(it.discounts ?? [])},${jlit(it.docent)},${jlit(it.origin)},${arr(it.companions)},${lit(it.age_limit)},${lit(it.summary)},${lit(it.poster_url)},${jlit(it.featured_works ?? [])},${lit(it.organizer)},${lit(it.organizer_type)},${lit(it.source_url)},${lit(it.booking_url)},true)
on conflict (id) do update set venue_id=excluded.venue_id,title=excluded.title,category=excluded.category,start_date=excluded.start_date,end_date=excluded.end_date,price=excluded.price,discounts=excluded.discounts,docent=excluded.docent,origin=excluded.origin,companions=excluded.companions,age_limit=excluded.age_limit,summary=excluded.summary,poster_url=excluded.poster_url,featured_works=excluded.featured_works,organizer=excluded.organizer,organizer_type=excluded.organizer_type,source_url=excluded.source_url,booking_url=excluded.booking_url,updated_at=now();\n`;
}
sql += `insert into public.nugu_import_log (source, venues, events, note) values ('seed', ${venues.length}, ${items.length}, ${lit(doc.collected_at + ' 초기 데이터')});\ncommit;\n`;
out('supabase/02_seed.sql', sql);
console.log(`완료: 시설 ${venues.length}곳, 항목 ${items.length}건 → web/data/catalog.json, web/data/open/*, supabase/02_seed.sql`);
