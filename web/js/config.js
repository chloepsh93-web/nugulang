// 배포 설정. 비워 두면 '체험판(데모) 모드'로 동작한다:
//  - 전시·공연 데이터: 함께 배포되는 data/catalog.json
//  - 로그인·후기: 이 기기(localStorage)에만 저장
// Supabase 값을 넣으면 실제 서비스 모드로 바뀐다. anon key는 공개용 키라 여기에 넣어도 된다(RLS로 보호).
export const CONFIG = {
  SUPABASE_URL: '',          // 예: https://xxxx.supabase.co
  SUPABASE_ANON_KEY: '',     // Supabase > Project Settings > API > anon public
  LOGIN_PROVIDERS: ['kakao', 'naver'], // 네이버는 supabase/functions/naver-auth 배포 후 동작
  CONTACT_EMAIL: 'chloepsh93@naver.com', // 문의·제보·개인정보 연락처(끌로이 지정)
  SITE_URL: '',              // 예: https://<계정>.github.io/nugulang/  (공유 링크·OG에 사용)
  FEEDBACK_URL: '',          // 선택: 의견 받을 구글 폼 등
};
export const isLiveMode = () => !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
