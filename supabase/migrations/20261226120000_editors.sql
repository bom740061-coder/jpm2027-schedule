-- 편집자 등록 (2026-12-26, Supabase 커넥터로 적용됨)
-- 로그인 계정(auth.users)은 내부용 주소로 생성했고, 기본 비밀번호 값은 저장소에 기록하지 않습니다.
-- 계정 생성 자체는 Supabase Auth 영역이라 이 파일에는 편집자 표 등록만 남깁니다.
insert into public.editors (name, email) values
  ('이성욱', 'lee-seongwook@jpm2027.local'),
  ('홍성우', 'hong-seongwoo@jpm2027.local'),
  ('김수진', 'kim-sujin@jpm2027.local'),
  ('정연수', 'jung-yeonsu@jpm2027.local')
on conflict (email) do update set name = excluded.name;
