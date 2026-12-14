-- Supabase는 public 표에 anon/authenticated 기본 권한을 준다. 그 상태를 재현한 뒤 스키마의 revoke를 다시 적용.
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage on all sequences in schema public to anon, authenticated;
revoke update on public.nugu_reviews from anon, authenticated;
grant update (companion, rating, crowd, stay_minutes, tags, body) on public.nugu_reviews to authenticated;
revoke update on public.nugu_profiles from anon, authenticated;
grant update (nickname) on public.nugu_profiles to authenticated;
revoke insert, update, delete on public.nugu_venues, public.nugu_events, public.nugu_import_log from anon, authenticated;
