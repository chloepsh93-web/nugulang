// 네이버 로그인 다리 (Supabase Edge Function, Deno)
// Supabase 기본 로그인에 네이버가 없어서, 네이버 OAuth를 대신 처리하고 Supabase 1회용 로그인 토큰으로 넘겨 준다.
//
//  GET /naver-auth/start?redirect_to=<허용된 앱 주소>
//      → 서명한 state와 함께 네이버 로그인 화면으로 보냄
//  GET /naver-auth/callback?code=&state=
//      → 네이버 토큰 교환 → 회원 식별값 조회 → Supabase 사용자 찾기/만들기
//      → magiclink token_hash 발급 → <앱 주소>?nv=<token_hash> 로 돌려보냄 (앱이 verifyOtp 로 세션을 만든다)
//
// 개인정보 최소화: 네이버 이메일·이름은 받지 않는다. 회원 식별값의 해시로 만든 내부용 주소만 쓴다.
//
// 필요한 비밀값(supabase secrets set):
//  NAVER_CLIENT_ID, NAVER_CLIENT_SECRET, NAUTH_STATE_SECRET(임의의 긴 문자열),
//  ALLOWED_REDIRECTS(쉼표 구분, 예: https://<계정>.github.io/nugulang/)
//  SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 는 Supabase가 자동으로 넣어 준다.
// 배포: supabase functions deploy naver-auth --no-verify-jwt

import { createClient } from 'jsr:@supabase/supabase-js@2';

const env = (k: string) => {
  const v = Deno.env.get(k);
  if (!v) throw new Error(`환경 변수 없음: ${k}`);
  return v;
};
const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string) => atob(s.replace(/-/g, '+').replace(/_/g, '/'));

async function hmac(data: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env('NAUTH_STATE_SECRET')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}
async function sha256hex(s: string) {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function allowed(redirect: string) {
  return env('ALLOWED_REDIRECTS').split(',').map((s) => s.trim()).filter(Boolean)
    .some((a) => redirect === a || redirect.startsWith(a.endsWith('/') ? a : a + '/'));
}
const callbackUrl = () => `${env('SUPABASE_URL')}/functions/v1/naver-auth/callback`;
const go = (to: string) => new Response(null, { status: 302, headers: { Location: to, 'Cache-Control': 'no-store' } });
const fail = (redirect: string | null, why: string) => {
  console.error('naver-auth:', why);
  return redirect ? go(`${redirect}?error=naver`) : new Response('로그인을 처리하지 못했어요.', { status: 400 });
};

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const path = url.pathname.split('/').pop();

  if (path === 'start') {
    const redirect = url.searchParams.get('redirect_to') ?? '';
    if (!allowed(redirect)) return new Response('허용되지 않은 주소예요.', { status: 400 });
    const payload = b64url(enc.encode(JSON.stringify({ r: redirect, n: crypto.randomUUID(), t: Date.now() })));
    const state = `${payload}.${await hmac(payload)}`;
    const auth = new URL('https://nid.naver.com/oauth2.0/authorize');
    auth.search = new URLSearchParams({ response_type: 'code', client_id: env('NAVER_CLIENT_ID'), redirect_uri: callbackUrl(), state }).toString();
    return go(auth.toString());
  }

  if (path === 'callback') {
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state') ?? '';
    const [payload, sig] = state.split('.');
    if (!payload || !sig || sig !== (await hmac(payload))) return fail(null, 'state 서명 불일치');
    let st: { r: string; t: number };
    try { st = JSON.parse(fromB64url(payload)); } catch { return fail(null, 'state 해석 실패'); }
    if (!allowed(st.r)) return fail(null, '허용되지 않은 redirect');
    if (Date.now() - st.t > 10 * 60 * 1000) return fail(st.r, 'state 만료');
    if (!code) return fail(st.r, url.searchParams.get('error_description') ?? '동의 취소');

    const tokenRes = await fetch('https://nid.naver.com/oauth2.0/token?' + new URLSearchParams({
      grant_type: 'authorization_code', client_id: env('NAVER_CLIENT_ID'), client_secret: env('NAVER_CLIENT_SECRET'), code, state,
    }));
    const token = await tokenRes.json().catch(() => ({}));
    if (!token.access_token) return fail(st.r, '토큰 교환 실패');
    const meRes = await fetch('https://openapi.naver.com/v1/nid/me', { headers: { Authorization: `Bearer ${token.access_token}` } });
    const me = await meRes.json().catch(() => ({}));
    const naverId: string | undefined = me?.response?.id;
    if (!naverId) return fail(st.r, '회원 식별값 없음');

    const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
    const email = `naver_${(await sha256hex(naverId)).slice(0, 32)}@users.nugulang.app`;
    const created = await admin.auth.admin.createUser({ email, email_confirm: true, app_metadata: { provider: 'naver' } });
    if (created.error && !/already|registered|exists/i.test(created.error.message)) return fail(st.r, created.error.message);
    const link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    const hash = link.data?.properties?.hashed_token;
    if (link.error || !hash) return fail(st.r, link.error?.message ?? 'token_hash 없음');
    return go(`${st.r}?nv=${encodeURIComponent(hash)}`);
  }

  return new Response('Not found', { status: 404 });
});
