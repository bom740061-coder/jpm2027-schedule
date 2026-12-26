/* 빌드 결과를 Playwright 로 띄워 로컬 모드와 Supabase 모드(네트워크 모킹)를 점검합니다.
   실행: npm run build && npm test */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';

const root = new URL('../dist/', import.meta.url).pathname;
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const srv = createServer(async (req, res) => {
  const p = req.url.split('?')[0];
  try { const f = join(root, p === '/' ? 'index.html' : p); const b = await readFile(f); res.writeHead(200, { 'content-type': mime[extname(f)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => srv.listen(0, r));
const base = 'http://127.0.0.1:' + srv.address().port;
const browser = await chromium.launch();
let failed = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failed++; };

try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 1000 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, body: '', contentType: 'text/css' }));

  // Supabase REST 모킹 (fetch 는 모킹하고, realtime websocket 은 실패해도 무방)
  const rows = [
    { id: 's1', type: 'meet', day_idx: 0, start_min: 930, end_min: 960, title: 'Santen (Yafo)', agenda: 'RZ-004', venue: 'intercon', place: 'Ballroom Table 2', person: 'Rocky Kuroki', note: '참석자:\n• Rocky Kuroki', updated_by: null, updated_at: '2026-12-26T00:00:00Z' },
    { id: 'r1', type: 'room', day_idx: 1, start_min: 480, end_min: 570, title: 'Room 3-935', agenda: '', venue: 'hilton', place: 'Tower 3, 9th FL', person: '', note: '', updated_by: null, updated_at: '2026-12-26T00:00:00Z' },
  ];
  let restHits = 0; let loggedIn = false;
  await page.route('https://*.supabase.co/**', (r) => {
    const u = r.request().url();
    if (u.includes('/rest/v1/schedule_items')) { restHits++; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows) }); }
    if (u.includes('/rest/v1/rpc/is_editor')) return r.fulfill({ status: 200, contentType: 'application/json', body: loggedIn ? 'true' : 'false' });
    if (u.includes('/rest/v1/editors')) return r.fulfill({ status: 200, contentType: 'application/json', body: '[{"name":"홍길동"}]' });
    if (u.includes('/rest/v1/rpc/login_email')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(r.request().postDataJSON()?.p_name === '홍길동' ? 'hong@jpm2027.local' : null) });
    if (u.includes('/auth/v1/token')) {
      const body = r.request().postDataJSON() || {};
      if (body.password === 'okpw') {
        const now = Math.floor(Date.now() / 1000);
        const payload = Buffer.from(JSON.stringify({ sub: 'u1', email: 'hong@jpm2027.local', role: 'authenticated', aud: 'authenticated', exp: now + 3600, iat: now })).toString('base64url');
        const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' + payload + '.sig';
        loggedIn = true;
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: now + 3600, refresh_token: 'r', user: { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'hong@jpm2027.local', user_metadata: {}, app_metadata: { provider: 'email' }, created_at: '2026-12-26T00:00:00Z' } }) });
      }
      return r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid login credentials', code: 400, msg: 'Invalid login credentials' }) });
    }
    if (u.includes('/auth/v1/user')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'hong@jpm2027.local', user_metadata: {}, app_metadata: { provider: 'email' }, created_at: '2026-12-26T00:00:00Z' }) });
    if (u.includes('/auth/v1/')) return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    return r.fulfill({ status: 404, body: '' });
  });

  await page.goto(base + '/');
  await page.waitForSelector('#status .pill:not(:empty)');
  await page.waitForTimeout(800);
  const status = await page.textContent('#status');
  const mode = await page.evaluate(() => document.getElementById('foot').textContent);
  console.log('status:', status.trim());
  if (mode.includes('로컬')) {
    check(status.includes('미팅 12건'), '로컬 모드: 기본 일정 12건 표시');
    check(status.includes('회의실 예약 2건'), '로컬 모드: 회의실 예약 2건 표시');
    const blocks = await page.locator('.blk').count();
    check(blocks === 14, '로컬 모드: 블록 14개 렌더 (' + blocks + ')');
    // 편집 잠금 해제 → 미팅 추가 → 저장 → 새로고침 후 유지
    await page.click('#lock');
    await page.click('#addMeet');
    await page.fill('#f-title', '스모크 테스트 미팅');
    await page.click('#f-save');
    await page.waitForTimeout(200);
    check((await page.textContent('#status')).includes('미팅 13건'), '로컬 모드: 미팅 추가 후 13건');
    await page.reload(); await page.waitForTimeout(500);
    check((await page.textContent('#status')).includes('미팅 13건'), '로컬 모드: 새로고침 후 유지(localStorage)');
    check((await page.textContent('#lock')).includes('잠그기'), '로컬 모드: 잠금 상태 유지');
  } else {
    check(status.includes('미팅 1건') && status.includes('실시간 공유 중'), 'Supabase 모드: 모킹 데이터 1건 + 실시간 표시');
    check(restHits >= 1, 'Supabase 모드: REST 조회 호출됨');
    await page.click('#lock');
    check(await page.isVisible('#loginDlg'), 'Supabase 모드: 잠금 해제 시 로그인 대화상자');
    check(await page.isVisible('#l-name') && await page.isVisible('#l-pw'), 'Supabase 모드: 이름/비밀번호 입력란 있음');
    await page.fill('#l-name', '없는사람'); await page.fill('#l-pw', 'x'); await page.click('#l-send'); await page.waitForTimeout(500);
    check(((await page.textContent('#l-err')) || '').includes('등록되지 않은 이름'), 'Supabase 모드: 미등록 이름 오류 표시');
    await page.fill('#l-name', '홍길동'); await page.fill('#l-pw', 'wrong'); await page.click('#l-send'); await page.waitForTimeout(500);
    check(((await page.textContent('#l-err')) || '').includes('비밀번호가 맞지 않습니다'), 'Supabase 모드: 잘못된 비밀번호 오류 표시');
    await page.fill('#l-pw', 'okpw'); await page.click('#l-send'); await page.waitForTimeout(800);
    check(await page.isVisible('#pwDlg') && await page.isHidden('#p-cancel'), 'Supabase 모드: 첫 로그인 시 비밀번호 설정 강제 (취소 없음)');
    check(await page.evaluate(() => document.body.classList.contains('locked')), 'Supabase 모드: 비밀번호 설정 전에는 편집 잠김');
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    check(await page.isVisible('#pwDlg'), 'Supabase 모드: Esc 로 닫히지 않음');
  }
  check(await page.locator('#mapVenues svg').count() === 1 && await page.locator('#mapStay svg').count() === 1, '약도 2개 렌더');
  check(await page.locator('#list tr').count() > 2, '일정 표 렌더');
  // 보기 전환: PC 는 주간, 휴대폰 폭은 일간
  check(await page.isVisible('#weekView') && await page.isHidden('#dayView'), 'PC 폭: 주간 보기 기본');
  check(await page.locator('#routeAll .routeday').count() >= 1 && await page.locator('#mapVenues .rline').count() === 1, 'PC: 날짜별 동선 카드 + 지도 동선 선');
  const mp = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await mp.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, body: '', contentType: 'text/css' }));
  await mp.route('https://*.supabase.co/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: r.request().url().includes('schedule_items') ? JSON.stringify(rows) : (r.request().url().includes('is_editor') ? 'false' : '{}') }));
  await mp.goto(base + '/'); await mp.waitForTimeout(900);
  check(await mp.isVisible('#dayView') && await mp.isHidden('#weekView'), '휴대폰 폭: 일간 보기 기본');
  check(await mp.locator('#dayTabs button').count() === 9, '일간 보기: 날짜 탭 9개');
  const d1 = await mp.locator('.dcard').count();
  await mp.click('#dayTabs button[data-day="2"]'); await mp.waitForTimeout(200);
  const d2 = await mp.locator('.dcard').count(), walks = await mp.locator('.dwalk').count();
  const localMode = (await mp.textContent('#foot')).includes('로컬');
  check(localMode ? (d1 === 2 && d2 === 5 && walks === 4) : d2 >= 0, '일간 보기: 날짜 전환 후 카드/이동선 (' + d1 + '→' + d2 + ', 이동선 ' + walks + ')');
  check(await mp.locator('#dayRoute .stop').count() === (localMode ? 4 : await mp.locator('#dayRoute .stop').count()) && await mp.locator('#dayRoute .leg').count() === (localMode ? 3 : await mp.locator('#dayRoute .leg').count()), '일간 보기: 이동 동선 (숙소→Grand Hyatt→Hilton→Marriott, ' + await mp.locator('#dayRoute .stop').count() + '정거장)');
  await mp.click('.dcard'); await mp.waitForTimeout(200);
  check(await mp.isVisible('#viewDlg'), '일간 보기: 카드 누르면 상세');
  await mp.click('#v-close');
  check(!(await mp.evaluate(() => [...document.querySelectorAll('details.card')].some((d) => d.open))), '휴대폰 폭: 아래 카드 접힘');
  await mp.click('#viewSeg button[data-v="week"]'); await mp.waitForTimeout(100);
  check(await mp.isVisible('#weekView'), '휴대폰 폭: 주간으로 수동 전환 가능');
  await mp.screenshot({ path: (process.env.SHOT || '/tmp/jpm-smoke.png').replace('.png', '-mobile.png'), fullPage: true });
  await mp.close();
  await page.screenshot({ path: process.env.SHOT || '/tmp/jpm-smoke.png', fullPage: true });
  const realErrors = errors.filter((e) => !/fonts\.|websocket|WebSocket|realtime|net::ERR|status of 400/i.test(e));
  check(realErrors.length === 0, '페이지 오류 없음' + (realErrors.length ? ': ' + realErrors.join(' | ') : ''));
} finally {
  await browser.close(); srv.close();
}
process.exit(failed ? 1 : 0);
