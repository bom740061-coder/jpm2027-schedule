# JPM 2027 일정표 · 웹앱

JPM 2027(샌프란시스코) 미팅·회의실 일정표. 정적 웹앱(Vite) + Supabase(DB·인증·실시간 동기화) 구조입니다.

- **공식 주소**: https://jpm2027-nu.vercel.app/ (Vercel, `main` 푸시 시 자동 배포)
- 예비 주소: https://bom740061-coder.github.io/jpm2027-schedule/ (GitHub Pages, 같은 코드)

- **읽기**: 링크를 아는 사람은 누구나 볼 수 있습니다.
- **편집**: 등록된 편집자만 가능합니다. 화면에서는 **이름 + 비밀번호**로 로그인하며(내부적으로는 `editors` 표에서 이름에 해당하는 계정을 찾아 Supabase Auth 로 로그인), 한 번 로그인하면 그 브라우저에서는 계속 유지됩니다.
- **실시간**: 한 사람이 바꾸면 열려 있는 모든 브라우저에 즉시 반영됩니다.
- Supabase 환경 변수가 없으면 **로컬 모드**(이 브라우저의 localStorage에만 저장)로 동작합니다.

## 폴더 구성

```
index.html                 화면 뼈대
src/main.js                일정표 UI (드래그, 편집, 경고, 약도)
src/store.js               저장소 (Supabase 모드 / 로컬 모드)
src/data.js                행사장, 기본 일정, 도보 시간 등 고정 데이터
src/style.css              스타일
supabase/migrations/*.sql  DB 스키마 + RLS 정책 + 기본 일정
.github/workflows/deploy.yml  GitHub Pages 자동 배포
tests/smoke.mjs            Playwright 스모크 테스트
```

## 1. Supabase 설정 (약 5분)

1. https://supabase.com/dashboard 에서 **New project** (무료 플랜이면 충분).
2. 왼쪽 메뉴 **SQL Editor** → `supabase/migrations/` 의 SQL 파일을 날짜 순서대로 각각 붙여 넣고 **Run**.
3. 편집자 등록은 아래 "4. 운영" 의 방법대로.
4. **Authentication → URL Configuration**:
   - *Site URL*: 배포될 주소 (예 `https://<깃허브아이디>.github.io/<저장소명>/`)
   - *Redirect URLs*: 위 주소와 로컬 개발용 `http://localhost:5173/**` 추가
5. **Project Settings → API** 에서 `Project URL` 과 `anon public` 키를 복사해 둡니다.

> 기본 설정(매직 링크)은 Supabase 내장 메일 발송을 쓰며 시간당 발송 한도가 작습니다. 사용자가 많으면 Authentication → SMTP Settings 에서 자체 SMTP를 연결하십시오.

## 2. 로컬에서 실행

```bash
cp .env.example .env     # URL, anon 키 입력
npm install
npm run dev              # http://localhost:5173
```

`.env` 없이 실행하면 로컬 모드로 뜹니다.

## 3. 배포 (GitHub Pages)

1. 이 폴더를 GitHub 저장소에 푸시합니다 (`main` 브랜치). 푸시할 때마다 `.github/workflows/deploy.yml` 이 빌드해서 `gh-pages` 브랜치에 올립니다.
2. 저장소 **Settings → Pages → Build and deployment**: Source 는 **Deploy from a branch**, Branch 는 **gh-pages / (root)** 선택 후 Save. (최초 1회)
3. Supabase 값은 저장소 루트의 `.env.production` 파일에 넣고 커밋합니다 (anon 키는 공개 키라 저장소에 넣어도 됩니다):
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
4. 주소: `https://<깃허브아이디>.github.io/<저장소명>/`
5. 이 주소를 Supabase **Authentication → URL Configuration** 의 Site URL / Redirect URLs 에 넣습니다.

### Vercel 로 배포할 경우

Vercel 에서 저장소를 Import 하면 됩니다 (`vercel.json` 포함, `.env.production` 의 값을 그대로 씁니다). `VITE_BASE` 는 비워 둡니다.

## 4. 운영

- **편집자 추가**: 두 곳에 등록합니다.
  1. Supabase **Authentication → Users → Add user → Create new user**: 이메일은 내부용 아무 주소(예 `gildong@jpm2027.local`), 비밀번호 6자 이상, *Auto Confirm User* 체크.
  2. SQL Editor 에서 이름과 그 이메일을 연결:
     ```sql
     insert into public.editors (name, email) values ('홍길동', 'gildong@jpm2027.local');
     ```
  관리자가 정한 기본 비밀번호로 시작하며(값은 문서에 적지 않음), **첫 로그인 때 새 비밀번호(6자 이상) 설정이 강제**됩니다. 이후에는 화면의 **비밀번호 변경** 버튼으로 바꿀 수 있습니다. 이름은 편집자마다 달라야 합니다.
- **편집자 삭제**: `editors` 표에서 행 삭제 (계정은 남아도 읽기만 됩니다).
- **읽기도 로그인 필요하게**: 마이그레이션 SQL 의 `"schedule read"` 정책에서 `to anon, authenticated` → `to authenticated`.
- **수정 이력**: 각 행의 `updated_at`, `updated_by` 로 마지막 수정자를 확인할 수 있습니다 (화면에서 일정 클릭 시 표시).
- **행사장·기본 일정 변경**: `src/data.js` (화면) 와 SQL seed (DB) 를 함께 고칩니다. 이미 DB에 들어간 일정은 화면에서 직접 수정하면 됩니다.

## 5. 테스트

```bash
npm run build && npm test
```

Playwright 가 필요합니다 (`npm i -D playwright && npx playwright install chromium`). 로컬 모드와 Supabase 모드(네트워크 모킹)를 모두 점검합니다.
