// 데이터 접근 계층. 데모 모드(내장 JSON + localStorage)와 실서비스 모드(Supabase)를 같은 함수로 감싼다.
import { CONFIG, isLiveMode } from './config.js';
import { aggregateReviews, DEFAULT_PROFILE, todayKST, isLive } from './core.js';

const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 공간 부족 등은 무시 */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* noop */ } },
};
const K = { profile: 'nugu.profile.v1', saved: 'nugu.saved.v1', demoUser: 'nugu.demo.user.v1', demoReviews: 'nugu.demo.reviews.v1', prefs: 'nugu.prefs.v1', visitDate: 'nugu.visit.v1', who: 'nugu.who.v1', place: 'nugu.place.v1', visited: 'nugu.visited.v1' };

let sb = null;
export async function supabase() {
  if (!isLiveMode()) return null;
  if (!sb) {
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.49.1');
    sb = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
      auth: { flowType: 'pkce', persistSession: true, detectSessionInUrl: true },
    });
  }
  return sb;
}

// ---------- 카탈로그 ----------
let catalogCache = null;
export async function loadCatalog() {
  if (catalogCache) return catalogCache;
  let venues; let items; let collectedAt = null; let source = 'demo';
  if (isLiveMode()) {
    try {
      const c = await supabase();
      const [v, e] = await Promise.all([
        c.from('nugu_venues').select('*'),
        c.from('nugu_events_live').select('*'),
      ]);
      if (v.error || e.error) throw v.error ?? e.error;
      venues = v.data; items = e.data; source = 'live';
      collectedAt = items.reduce((m, x) => (x.updated_at > m ? x.updated_at : m), '').slice(0, 10) || null;
    } catch (err) {
      console.warn('실시간 데이터를 못 불러와 내장 데이터로 보여 줍니다', err);
    }
  }
  if (!items) {
    const res = await fetch('./data/catalog.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('데이터 파일을 읽지 못했어요');
    const doc = await res.json();
    venues = doc.venues; items = doc.items; collectedAt = doc.collected_at;
    const today = todayKST();
    items = items.filter((it) => isLive(it, today)); // 끝난 항목은 내장 데이터에서도 숨긴다
  }
  const venuesById = Object.fromEntries(venues.map((v) => [v.id, v]));
  items = items.filter((it) => venuesById[it.venue_id]);
  catalogCache = { venues, venuesById, items, itemsById: Object.fromEntries(items.map((i) => [i.id, i])), collectedAt, source };
  return catalogCache;
}

// ---------- 내 혜택 조건·방문일·가고싶어요 (기기에만 저장, 서버로 보내지 않음) ----------
export const getProfile = () => ({ ...DEFAULT_PROFILE, ...LS.get(K.profile, {}) });
export const setProfile = (p) => LS.set(K.profile, p);
export const getVisitDate = () => LS.get(K.visitDate, null);
export const setVisitDate = (d) => (d ? LS.set(K.visitDate, d) : LS.del(K.visitDate));
export const getSaved = () => LS.get(K.saved, []);
export function toggleSaved(id) {
  const s = new Set(getSaved());
  s.has(id) ? s.delete(id) : s.add(id);
  LS.set(K.saved, [...s]);
  return s.has(id);
}
// 누구랑 볼까(동행): 첫 화면에서 고른 값. 'skip'은 정하지 않고 둘러보기.
export const getWho = () => LS.get(K.who, null);
export const setWho = (w) => LS.set(K.who, w);
// 기준 위치: { mode: 'region', region } 또는 { mode: 'here', lat, lng }. 기기 안에만 저장한다.
export const getPlace = () => LS.get(K.place, null);
export const setPlace = (p) => LS.set(K.place, p);
// 다녀왔어요 기록: [{ id, date, companion }]
export const getVisited = () => LS.get(K.visited, []);
export function toggleVisited(id, companion, date) {
  const list = getVisited();
  const i = list.findIndex((v) => v.id === id);
  if (i >= 0) list.splice(i, 1); else list.push({ id, date, companion: companion || null });
  LS.set(K.visited, list);
  return i < 0;
}
export const getPrefs = () => LS.get(K.prefs, { bigText: false });
export const setPrefs = (p) => LS.set(K.prefs, p);

// ---------- 로그인 ----------
export async function currentUser() {
  if (isLiveMode()) {
    const c = await supabase();
    const { data } = await c.auth.getSession();
    const u = data.session?.user;
    if (!u) return null;
    let { data: prof } = await c.from('nugu_profiles').select('nickname').eq('id', u.id).maybeSingle();
    if (!prof) { const { data: nick } = await c.rpc('nugu_ensure_profile'); prof = { nickname: nick }; }
    return { id: u.id, nickname: prof?.nickname ?? '관람객', provider: u.app_metadata?.provider ?? 'social' };
  }
  return LS.get(K.demoUser, null);
}

export async function signIn(provider, next = '#/me') {
  if (isLiveMode()) {
    try { sessionStorage.setItem('nugu.next', next || '#/me'); } catch { /* noop */ }
    // 해시 라우터와 OAuth 응답(?code=)이 섞이지 않게 해시 없는 주소로 돌아오게 한다.
    const redirectTo = location.origin + location.pathname;
    if (provider === 'naver') {
      location.href = `${CONFIG.SUPABASE_URL}/functions/v1/naver-auth/start?redirect_to=${encodeURIComponent(redirectTo)}`;
      return;
    }
    const c = await supabase();
    const { error } = await c.auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) throw error;
    return;
  }
  // 데모: 이 기기에서만 쓰는 가상 계정
  const user = { id: 'demo-' + Math.random().toString(36).slice(2, 10), nickname: '관람객' + String(Math.floor(Math.random() * 10000)).padStart(4, '0'), provider: `${provider}(체험판)` };
  LS.set(K.demoUser, user);
  return user;
}

// 로그인 후 돌아왔을 때: 네이버 다리(nv=1회용 토큰) 처리, 주소 정리, 가려던 화면 돌려주기.
export async function finishSignIn() {
  if (!isLiveMode()) return null;
  const qs = new URLSearchParams(location.search);
  if (!qs.has('nv') && !qs.has('code') && !qs.has('error')) return null;
  const c = await supabase();
  let failed = qs.has('error');
  if (qs.has('nv')) {
    const { error } = await c.auth.verifyOtp({ token_hash: qs.get('nv'), type: 'magiclink' });
    failed = !!error;
  } else if (qs.has('code')) {
    await c.auth.getSession(); // detectSessionInUrl 이 code 교환을 마칠 때까지 기다린다
  }
  let next = '#/me';
  try { next = sessionStorage.getItem('nugu.next') || next; sessionStorage.removeItem('nugu.next'); } catch { /* noop */ }
  history.replaceState(null, '', location.pathname + (failed ? '#/login' : next));
  return failed ? 'failed' : 'ok';
}

export async function signOut() {
  if (isLiveMode()) { const c = await supabase(); await c.auth.signOut(); return; }
  LS.del(K.demoUser);
}

export async function updateNickname(nickname) {
  nickname = nickname.trim();
  if (nickname.length < 2 || nickname.length > 20) throw new Error('닉네임은 2~20자로 적어 주세요.');
  if (isLiveMode()) {
    const c = await supabase();
    const u = await currentUser();
    const { error } = await c.from('nugu_profiles').update({ nickname }).eq('id', u.id);
    if (error) throw error;
    return;
  }
  const u = LS.get(K.demoUser, null);
  if (u) LS.set(K.demoUser, { ...u, nickname });
}

export async function deleteAccount() {
  if (isLiveMode()) {
    const c = await supabase();
    const { error } = await c.rpc('nugu_delete_me');
    if (error) throw error;
    await c.auth.signOut();
    return;
  }
  const u = LS.get(K.demoUser, null);
  LS.set(K.demoReviews, LS.get(K.demoReviews, []).filter((r) => r.user_id !== u?.id));
  LS.del(K.demoUser);
}

// ---------- 후기 ----------
export async function reviewStats() {
  if (isLiveMode()) {
    const c = await supabase();
    const { data, error } = await c.from('nugu_review_stats').select('*');
    if (error) return {};
    return Object.fromEntries(data.map((s) => [s.event_id, { total: s.total, rating: +s.rating, by: s.by_companion ?? {}, avg: s.avg_by_companion ?? {} }]));
  }
  return aggregateReviews(LS.get(K.demoReviews, []));
}

export async function listReviews(eventId) {
  if (isLiveMode()) {
    const c = await supabase();
    const { data, error } = await c.from('nugu_reviews_public').select('*').eq('event_id', eventId).order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    return data;
  }
  const me = LS.get(K.demoUser, null);
  return LS.get(K.demoReviews, []).filter((r) => r.event_id === eventId)
    .map((r) => ({ ...r, is_mine: r.user_id === me?.id }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function myReviews() {
  const me = await currentUser();
  if (!me) return [];
  if (isLiveMode()) {
    const c = await supabase();
    const { data } = await c.from('nugu_reviews_public').select('*').eq('is_mine', true).order('created_at', { ascending: false });
    return data ?? [];
  }
  return LS.get(K.demoReviews, []).filter((r) => r.user_id === me.id);
}

export async function saveReview(r) {
  const me = await currentUser();
  if (!me) throw new Error('후기는 로그인 후 남길 수 있어요.');
  const row = { event_id: r.event_id, companion: r.companion, rating: r.rating, crowd: r.crowd ?? null, stay_minutes: r.stay_minutes ?? null, tags: r.tags ?? [], body: r.body.trim() };
  if (isLiveMode()) {
    const c = await supabase();
    const { error } = await c.from('nugu_reviews').upsert(row, { onConflict: 'event_id,user_id' });
    if (error) throw new Error(error.message.includes('하루') ? error.message : '후기를 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    return;
  }
  const all = LS.get(K.demoReviews, []).filter((x) => !(x.event_id === r.event_id && x.user_id === me.id));
  all.push({ ...row, id: 'r-' + Date.now(), user_id: me.id, nickname: me.nickname, created_at: new Date().toISOString() });
  LS.set(K.demoReviews, all);
}

export async function deleteReview(eventId) {
  const me = await currentUser();
  if (!me) return;
  if (isLiveMode()) {
    const c = await supabase();
    await c.from('nugu_reviews').delete().eq('event_id', eventId).eq('user_id', me.id);
    return;
  }
  LS.set(K.demoReviews, LS.get(K.demoReviews, []).filter((x) => !(x.event_id === eventId && x.user_id === me.id)));
}

export async function reportReview(reviewId, reason) {
  if (!isLiveMode()) return { demo: true };
  const c = await supabase();
  const { error } = await c.from('nugu_review_reports').insert({ review_id: reviewId, reason });
  if (error && !String(error.message).includes('duplicate')) throw new Error('신고를 접수하지 못했어요.');
  return {};
}

// ---------- 기관 ----------
export async function orgStatus() {
  if (!isLiveMode()) return { member: null, requests: [] };
  const c = await supabase();
  const me = await currentUser();
  if (!me) return { member: null, requests: [] };
  const [m, r] = await Promise.all([
    c.from('nugu_org_members').select('*').eq('user_id', me.id).maybeSingle(),
    c.from('nugu_org_requests').select('*').order('created_at', { ascending: false }),
  ]);
  return { member: m.data ?? null, requests: r.data ?? [] };
}
export async function submitOrgRequest(f) {
  if (!isLiveMode()) return { demo: true };
  const c = await supabase();
  const { error } = await c.from('nugu_org_requests').insert(f);
  if (error) throw new Error('신청을 저장하지 못했어요. 입력값을 확인해 주세요.');
  return {};
}
export async function submitEvent(payload) {
  if (!isLiveMode()) return { demo: true };
  const c = await supabase();
  const { error } = await c.from('nugu_submissions').insert({ payload });
  if (error) throw new Error('일정을 보내지 못했어요. 기관 승인이 끝났는지 확인해 주세요.');
  return {};
}
