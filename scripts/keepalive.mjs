#!/usr/bin/env node
// Supabase 무료 플랜은 7일 동안 요청이 없으면 일시 정지된다. 화요일마다 가벼운 함수 하나를 부른다.
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
if (!url || !key) { console.error('SUPABASE_URL / SUPABASE_ANON_KEY 가 필요해요.'); process.exit(2); }
const res = await fetch(`${url}/rest/v1/rpc/nugu_ping`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: '{}' });
console.log('keep-alive', res.status, await res.text());
if (!res.ok) process.exit(1);
