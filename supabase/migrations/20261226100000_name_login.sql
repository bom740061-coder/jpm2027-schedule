-- 이름 로그인: 화면에서는 이름만 입력하고, 앱이 editors 표에서 그 이름의 계정 이메일을 찾아 로그인합니다.
-- Supabase 대시보드 > SQL Editor 에 붙여 넣고 실행하십시오.

-- 이름은 편집자마다 유일해야 합니다 (공백/대소문자 무시).
create unique index if not exists editors_name_key on public.editors (lower(replace(name, ' ', '')));

-- 이름 → 로그인용 이메일. 등록된 이름이 아니면 null.
create or replace function public.login_email(p_name text)
returns text
language sql stable security definer set search_path = public as $$
  select e.email from public.editors e
  where lower(replace(e.name, ' ', '')) = lower(replace(coalesce(p_name, ''), ' ', ''))
  limit 1;
$$;
revoke all on function public.login_email(text) from public;
grant execute on function public.login_email(text) to anon, authenticated;

-- 편집자 등록 방법 (두 단계):
-- 1) Authentication > Users > Add user > Create new user
--      Email: 아무 내부용 주소 (예: gildong@jpm2027.local), Password: 6자 이상, "Auto Confirm User" 체크
-- 2) 아래처럼 이름과 그 이메일을 editors 표에 넣기
-- insert into public.editors (name, email) values ('홍길동', 'gildong@jpm2027.local')
--   on conflict (email) do update set name = excluded.name;
