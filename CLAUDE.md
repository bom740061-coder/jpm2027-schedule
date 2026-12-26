# JPM 2027 일정표 · 작업 규칙

## 프로젝트
- 정적 웹앱(Vite, `src/`) + Supabase(DB·인증·실시간).
- 배포: 공식 주소는 Vercel `https://jpm2027-nu.vercel.app/` (`main` 푸시 시 자동). GitHub Pages(`gh-pages` 자동)도 같은 코드로 유지.
- PC 는 주간 그리드, 휴대폰 폭(≤760px)은 일간 보기가 기본. 두 보기 모두 깨지지 않게 유지한다.
- Supabase 프로젝트 ref: `zzyetpdtbibritprmpge` (이 프로젝트만 다룬다. 다른 프로젝트는 건드리지 않는다.)
- 항상 한국어로 답한다.

## Supabase 작업 방식
- 실행 환경을 먼저 확인한다.
  - 사용자 PC(Remote Control 로 연결된 폴더)에서 돌 때: Supabase CLI 사용.
    `npx -y supabase@3.6.0 link --project-ref zzyetpdtbibritprmpge` →
    `npx -y supabase@3.6.0 db push --remote --dry-run`(미리 보기) → `npx -y supabase@3.6.0 db push --remote`(적용).
    `supabase login` 이 안 되어 있으면 사용자가 터미널에서 직접 하도록 명령어만 알려 준다.
  - 클라우드 컨테이너에서 돌 때: Supabase 커넥터(MCP)만 사용. 커넥터가 없으면 멈추고 연결 방법을 한 단계씩 안내한다.
- 개인 액세스 토큰, Secret/service_role 키, DB 비밀번호는 요청하지 않는다. 대화창에 쓰라고도 하지 않는다.

## 꼭 지킬 것
1. 처음에는 표 목록만 읽어 연결을 확인하고 알린다. 아무것도 바꾸지 않는다.
2. 이미 손으로 적용된 SQL이 있는지 먼저 확인하고, 다시 실행되지 않게 한다 (`if not exists`, `on conflict` 등).
3. DB를 바꾸는 SQL은 반드시 `supabase/migrations/` 에 파일로 남긴다 (파일명 `YYYYMMDDHHMMSS_설명.sql`).
4. 적용 전에 무엇이 바뀌는지 쉬운 말로 설명하고 사용자 승인을 받는다.
5. 표 구조를 바꾸거나 자료를 지우기 전에는 백업(해당 표 전체 조회 결과를 파일로 저장)부터 한다.
6. 토큰이나 비밀번호를 대화창에 쓰라고 하지 않는다.

## 편집자 계정 정책
- 로그인은 이름 + 비밀번호. 새 편집자는 사용자와 합의된 **기본 비밀번호**로 시작하고, 본인이 사이트의 "비밀번호 변경"(6자 이상)으로 바꾼다.
- 기본 비밀번호 값은 공개 저장소에 적지 않는다. 대화에서 사용자가 알려 준 값을 쓴다.
- Supabase 는 6자 미만 비밀번호 생성을 막으므로 짧은 기본값은 SQL 로 직접 설정한다:
  `update auth.users set encrypted_password = extensions.crypt('<기본값>', extensions.gen_salt('bf')) where email = '...';`
- 새 편집자 추가 순서(커넥터 사용, 승인 후): ① auth.users 에 계정 생성(이메일 확인됨 상태) → ② `public.editors` 에 (name, email) 등록 → ③ 기본 비밀번호 설정 → ④ 공개 API 로 로그인 확인.
- 비밀번호 초기화 요청 시에도 같은 SQL 로 기본값으로 되돌리고, 동시에 첫 로그인 강제 변경 플래그를 지운다:
  `update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data,'{}'::jsonb) - 'pw_set' where email = '...';`
- 첫 로그인 강제 변경은 `auth.users.raw_user_meta_data.pw_set` 로 판단한다 (true 면 변경 완료). 앱이 비밀번호 변경 시 자동으로 true 로 둔다.

## 코드 규칙
- `src/data.js` 의 기본 일정과 `supabase/migrations/20261226000000_init.sql` 의 seed 는 같은 내용을 유지한다.
- 변경 후 `npm run build && npm test` 로 확인한다 (Playwright 필요).
