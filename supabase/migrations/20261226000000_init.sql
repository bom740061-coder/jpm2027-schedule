-- JPM 2027 일정표 · Supabase 스키마
-- Supabase 대시보드 > SQL Editor 에 이 파일 전체를 붙여 넣고 실행하거나,
-- `supabase db push` 로 적용합니다.

-- 1) 일정 테이블 -----------------------------------------------------------
create table if not exists public.schedule_items (
  id          text primary key,
  type        text not null check (type in ('meet', 'room')),
  day_idx     smallint not null check (day_idx between 0 and 8),   -- 0 = 2027-01-10(일)
  start_min   smallint not null check (start_min between 0 and 1440),
  end_min     smallint not null check (end_min between 0 and 1440 and end_min > start_min),
  title       text not null default '',
  agenda      text not null default '',
  venue       text not null default 'tbd',
  place       text not null default '',
  person      text not null default '',
  note        text not null default '',
  updated_by  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  new.updated_by = coalesce(auth.jwt() ->> 'email', new.updated_by);
  return new;
end $$;

drop trigger if exists trg_schedule_items_updated on public.schedule_items;
create trigger trg_schedule_items_updated
  before insert or update on public.schedule_items
  for each row execute function public.set_updated_at();

-- 2) 편집자 허용 목록 ------------------------------------------------------
-- 이 표에 이메일이 있는 사용자만 일정을 추가·수정·삭제할 수 있습니다.
-- 로그인(매직 링크)은 누구나 시도할 수 있지만, 여기에 없으면 읽기만 됩니다.
create table if not exists public.editors (
  email      text primary key,
  name       text,
  created_at timestamptz not null default now()
);

create or replace function public.is_editor()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.editors e
    where lower(e.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_editor() from public;
grant execute on function public.is_editor() to anon, authenticated;

-- 3) RLS (행 수준 보안) ----------------------------------------------------
alter table public.schedule_items enable row level security;
alter table public.editors enable row level security;

-- 읽기: 링크를 아는 누구나 (anon 키로) 조회 가능.
-- 로그인한 사람만 보게 하려면 아래 정책의 `to anon, authenticated` 를 `to authenticated` 로 바꾸십시오.
drop policy if exists "schedule read" on public.schedule_items;
create policy "schedule read" on public.schedule_items
  for select to anon, authenticated using (true);

drop policy if exists "schedule insert" on public.schedule_items;
create policy "schedule insert" on public.schedule_items
  for insert to authenticated with check (public.is_editor());

drop policy if exists "schedule update" on public.schedule_items;
create policy "schedule update" on public.schedule_items
  for update to authenticated using (public.is_editor()) with check (public.is_editor());

drop policy if exists "schedule delete" on public.schedule_items;
create policy "schedule delete" on public.schedule_items
  for delete to authenticated using (public.is_editor());

-- 편집자 목록은 본인 행만 조회 가능 (앱이 "편집 권한 있음" 표시에 사용). 수정은 대시보드에서만.
drop policy if exists "editors read own" on public.editors;
create policy "editors read own" on public.editors
  for select to authenticated using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- 3-1) API 역할 권한 (프로젝트 설정과 무관하게 동작하도록 명시)
grant usage on schema public to anon, authenticated;
grant select on public.schedule_items to anon, authenticated;
grant insert, update, delete on public.schedule_items to authenticated;
grant select on public.editors to authenticated;

-- 4) 실시간 동기화 ---------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'schedule_items'
  ) then
    alter publication supabase_realtime add table public.schedule_items;
  end if;
end $$;

-- 5) 기본 일정 (seed) ------------------------------------------------------
insert into public.schedule_items (id, type, day_idx, start_min, end_min, title, agenda, venue, place, person, note) values
  ('s1',  'meet', 0, 930,  960,  'Santen (Yafo)', 'RZ-004', 'intercon', 'Ballroom Table 2', 'Rocky Kuroki', E'참석자:\n• Rocky Kuroki'),
  ('s6',  'meet', 0, 960,  990,  'CEO 연사(Yafo)', '', 'intercon', '', '', ''),
  ('s2',  'meet', 1, 420,  480,  'LGL CEO Breakfast', '', 'cityscape', '', '', ''),
  ('s4',  'meet', 1, 1020, 1140, 'Lilly Reception', '', 'palace', '', '', ''),
  ('s10', 'meet', 2, 720,  750,  'CITI', '', 'hilton', 'Room 3-937', '', ''),
  ('s11', 'meet', 2, 780,  825,  'Astellas', 'RZ-003, RZ-005, rare neuromuscular diseases and CNS therapies', 'marriott', 'Astellas 미팅룸', '', E'참석자:\n• Eiji Yoshimi, Head, GT Engineering\n• Sorato Ikeda, Senior Scientist, GT Engineering\n• Koichi Uegaki, Scouting and Transaction Lead, Business Development'),
  ('s5',  'meet', 3, 600,  630,  'MSD', 'RZ-004', 'intercon', 'Suite 720', '', E'참석자:\n• Alexander Loktev, Sr. Director, Biology-Discovery, Discovery Cardiometabolic Disease\n• Yin Shan Eric Ng, Distinct Scientist, Research Science\n• Charles Miller, EyeBio, Associate Vice President\n• Tony Adamis, EyeBio Co-Founder, Director, Chief Scientific Officer\n• Koji Yashiro, Director, Business Development, Pacific Innovation Hub'),
  ('s8',  'meet', 2, 600,  645,  'J&J', 'RZ-001', 'hyatt', '#305 (6-8), 3rd Floor', '', E'참석자 (Johnson & Johnson):\n• Kai Stoeber\n• Taylor Young, Director, Strategy and Operations\n• Jesse Hwang, Director, Oncology External Innovation\n• Qunli Xu'),
  ('s9',  'meet', 2, 690,  720,  'Nippon Shinyaku', 'RZ-004', 'hilton', 'Room 3-937', '', E'참석자:\n• Takuma Matsubara'),
  ('s7',  'meet', 5, 690,  780,  'Rznomics US Opening Ceremony', '', 'alex', 'Marcus Pavilion Boardroom', '', 'Opening Ceremony, Welcome Remarks, Introduction to Rznomics US, Photo, Networking & Lunch'),
  ('s12', 'meet', 3, 660,  690,  'Bayer', '', 'parc55', 'Market Street (Hospitality room), 3rd Floor · 미팅 25분 + 이동 5분', '', E'참석자:\n• Nobuhiro Kazama, Head of Collaborate to Cure Japan'),
  ('s13', 'meet', 2, 660,  690,  '4DMT', '', 'hilton', 'Room 3-937', '', E'참석자:\n• Samir Patel'),
  ('r1',  'room', 1, 480,  570,  'Room 3-935', '', 'hilton', 'Tower 3, 9th FL', '', ''),
  ('r2',  'room', 2, 660,  750,  'Room 3-937', '', 'hilton', 'Tower 3, 9th FL', '', '')
on conflict (id) do nothing;

-- 6) 편집자 등록 예시 -------------------------------------------------------
-- 아래 줄의 주석을 풀고 실제 이메일로 바꾸어 실행하십시오. (여러 명이면 줄을 추가)
-- insert into public.editors (email, name) values ('you@example.com', '홍길동') on conflict do nothing;
