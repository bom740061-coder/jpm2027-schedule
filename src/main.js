import { START, END, PX, DOW, DAYS, JPM, TRIPS, VENUES, V, SH, SHORT, SEED, walk, LAND, STAY, MARKET, DRIVE } from './data.js';
import { createStore } from './store.js';

const store = createStore();
let items = [];
let history = [];
let drag = null;
let editing = null;
let locked = true;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const toMin = (s) => { const [a, b] = s.split(':').map(Number); return a * 60 + b; };
const dayLabel = (i) => DAYS[i].getMonth() + 1 + '/' + DAYS[i].getDate() + ' (' + DOW[DAYS[i].getDay()] + ')';
const snap = () => JSON.stringify(items.map(({ updatedBy, updatedAt, ...i }) => i));
const attendees = (it) => { const ls = (it.note || '').split('\n').map((x) => x.trim()).filter((x) => x && !/^참석자.*:$/.test(x)); return /참석자/.test(it.note || '') ? ls.map((x) => x.replace(/^[•\-·]\s*/, '')) : (it.person ? [it.person] : []); };
/* 샌프란시스코 현지 시각 */
function sfNow() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  const dayIdx = DAYS.findIndex((d) => d.getFullYear() === +parts.year && d.getMonth() + 1 === +parts.month && d.getDate() === +parts.day);
  return { dayIdx, min: (+parts.hour % 24) * 60 + +parts.minute };
}
const VIEW_KEY = 'jpm2027-view', DAY_KEY = 'jpm2027-day';
const isNarrow = () => window.matchMedia('(max-width: 760px)').matches;
let view = (() => { try { const v = localStorage.getItem(VIEW_KEY); if (v === 'week' || v === 'day') return v; } catch (e) { /* ignore */ } return isNarrow() ? 'day' : 'week'; })();
let selDay = (() => { const t = sfNow().dayIdx; if (t >= 0) return t; try { const raw = localStorage.getItem(DAY_KEY); const v = raw == null ? NaN : +raw; if (v >= 0 && v < 9) return v; } catch (e) { /* ignore */ } return 1; })();
const stripMeta = (list) => list.map(({ updatedBy, updatedAt, ...i }) => i);

/* ---------- 알림 ---------- */
let toastT = 0;
function toast(msg, err) {
  const t = $('toast'); t.textContent = msg; t.classList.toggle('err', !!err); t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, err ? 5000 : 2200);
}
function fail(e) { console.error(e); toast('저장하지 못했습니다: ' + (e?.message || e), true); }

/* ---------- 저장 연산 (낙관적 갱신 + 실패 시 되돌림) ---------- */
async function commit(before, op) {
  document.body.classList.add('busy');
  try { items = await op(); pushHistory(before); }
  catch (e) { fail(e); items = JSON.parse(before); }
  finally { document.body.classList.remove('busy'); render(); }
}
function pushHistory(s) { history.push(s); if (history.length > 60) history.shift(); $('undo').disabled = false; }

/* ---------- 경고 계산 ---------- */
function warnings() {
  const w = {}; const add = (id, t) => { (w[id] = w[id] || []).push(t); };
  for (let d = 0; d < 9; d++) {
    const ms = items.filter((i) => i.type === 'meet' && i.day === d).sort((a, b) => a.start - b.start || a.end - b.end);
    for (let i = 0; i < ms.length; i++) {
      for (let j = i + 1; j < ms.length; j++) if (ms[j].start < ms[i].end) { add(ms[j].id, ms[i].title + '와 시간 겹침'); add(ms[i].id, ms[j].title + '와 시간 겹침'); }
      const n = ms[i + 1];
      if (n && n.start >= ms[i].end) { const need = walk(ms[i].venue, n.venue), gap = n.start - ms[i].end; if (need != null && need > 0 && gap < need) add(n.id, '이동 ' + need + '분 필요, 여유 ' + gap + '분'); }
    }
  }
  return w;
}
function layout(list) {
  const s = list.slice().sort((a, b) => a.start - b.start || b.end - a.end), out = []; let cluster = [], cEnd = -1;
  const flush = () => { const cols = []; cluster.forEach((it) => { let c = cols.findIndex((e) => e <= it.start); if (c < 0) { c = cols.length; cols.push(0); } cols[c] = it.end; it._c = c; }); cluster.forEach((it) => out.push({ it, c: it._c, n: cols.length })); cluster = []; };
  s.forEach((it) => { if (cluster.length && it.start >= cEnd) { flush(); cEnd = -1; } cluster.push(it); cEnd = Math.max(cEnd, it.end); });
  if (cluster.length) flush(); return out;
}

/* ---------- 그리드 ---------- */
function buildGrid() {
  let h = '<div class="corner"></div>';
  DAYS.forEach((d, i) => { const we = d.getDay() === 0 || d.getDay() === 6; h += '<div class="hd' + (JPM.includes(i) ? ' jpm' : '') + (we ? ' we' : '') + '">' + dayLabel(i) + '<small>' + (JPM.includes(i) ? 'JPM' : '') + '</small></div>'; });
  TRIPS.forEach((t) => { h += '<div class="trip"><div class="lab">체류</div><div class="bar" style="grid-column:' + (t.from + 2) + '/' + (t.to + 3) + '">' + t.label + '</div></div>'; });
  const H = ((END - START) / 15) * PX;
  h += '<div class="gutter" style="height:' + H + 'px">';
  for (let m = START + 60; m < END; m += 60) h += '<span style="top:' + ((m - START) / 15) * PX + 'px">' + hm(m) + '</span>';
  h += '</div>';
  DAYS.forEach((d, i) => { const we = d.getDay() === 0 || d.getDay() === 6; h += '<div class="col' + (we ? ' we' : '') + '" data-day="' + i + '" style="height:' + H + 'px"><div class="lane room" data-type="room"></div><div class="lane meet" data-type="meet"></div></div>'; });
  $('grid').innerHTML = h;
}
function render() {
  const w = warnings();
  document.querySelectorAll('.col').forEach((col) => {
    const d = +col.dataset.day;
    const rooms = items.filter((i) => i.type === 'room' && i.day === d), meets = items.filter((i) => i.type === 'meet' && i.day === d);
    [['meet', meets], ['room', rooms]].forEach(([t, list]) => {
      col.querySelector('.lane.' + t).innerHTML = layout(list).map(({ it, c, n }) => {
        const v = V[it.venue] || V.tbd, ws = w[it.id], place = [v.id === 'tbd' ? '' : v.name, it.place].filter(Boolean).join(' · ');
        const tip = [it.title, hm(it.start) + '–' + hm(it.end), it.person, place, it.note].concat(ws || []).filter(Boolean).join('\n');
        return '<div class="blk ' + (t === 'room' ? 'room' : '') + (ws ? ' bad' : '') + (drag && drag.id === it.id ? ' active' : '') + '" tabindex="0" data-id="' + esc(it.id) + '" title="' + esc(tip) + '" style="--c:' + v.c
          + ';top:' + (((it.start - START) / 15) * PX + 1) + 'px;height:' + (((it.end - it.start) / 15) * PX - 2) + 'px;left:calc(' + (c / n) * 100 + '% + 2px);width:calc(' + 100 / n + '% - 4px)">'
          + (t === 'room' ? '<span class="rl">' + esc(it.title) + '</span><div class="rs" data-rs="1"></div></div>'
            : '<b>' + esc(it.title) + (SH[v.id] || it.place ? '<small>' + esc([SH[v.id], it.place].filter(Boolean).join(' · ')) + '</small>' : '') + '</b><i>' + hm(it.start) + '–' + hm(it.end) + '</i>' + (ws ? '<span class="w">' + esc(ws[0]) + '</span>' : '')
            + (it.person ? '<span>' + esc(it.person) + '</span>' : '') + '<span>' + esc(place) + '</span><div class="rs" data-rs="1"></div></div>');
      }).join('');
    });
  });
  const now = sfNow();
  document.querySelectorAll('.col .nowline').forEach((e) => e.remove());
  if (now.dayIdx >= 0 && now.min >= START && now.min <= END) { const col = document.querySelector('.col[data-day="' + now.dayIdx + '"]'); if (col) col.insertAdjacentHTML('beforeend', '<div class="nowline" data-t="' + hm(now.min) + '" style="top:' + ((now.min - START) / 15) * PX + 'px"></div>'); }
  renderDay(w, now);
  renderRoutes();
  renderList(w);
  drawMaps();
  const n = Object.keys(w).length, nm = items.filter((i) => i.type === 'meet').length, nr = items.filter((i) => i.type === 'room').length;
  $('status').innerHTML = '<span class="pill">미팅 ' + nm + '건</span><span class="pill">회의실 예약 ' + nr + '건</span>'
    + (n ? '<span class="pill warn">확인이 필요한 일정 ' + n + '건</span>' : '<span class="pill ok">시간 겹침과 이동 시간 문제 없음</span>')
    + (store.mode === 'supabase' ? '<span class="pill ok live">실시간 공유 중</span>' : '<span class="pill ok">이 브라우저에만 저장 (로컬 모드)</span>');
}
/* ---------- 이동 동선 ---------- */
const VN = (id) => SH[id] || (V[id] || V.tbd).name;
function routeForDay(d) {
  const ms = items.filter((it) => it.type === 'meet' && it.day === d).sort((a, b) => a.start - b.start || a.end - b.end);
  const stops = [];
  ms.forEach((m) => { const last = stops[stops.length - 1]; if (last && last.venue === m.venue) { last.end = Math.max(last.end, m.end); last.titles.push(m.title); } else stops.push({ venue: m.venue, start: m.start, end: m.end, titles: [m.title], place: m.place }); });
  return stops;
}
function routeHtml(d) {
  const stops = routeForDay(d); if (!stops.length) return '';
  let h = '<div class="route">';
  const first = stops[0], drive = DRIVE[first.venue];
  if (drive && first.venue !== 'alex') h += '<span class="stop stay" style="--c:#7a8088"><span class="n">⌂</span><span><b>숙소</b><small>Daly City</small></span></span><span class="leg">차량 ' + drive + '분</span>';
  stops.forEach((st, i) => {
    const v = V[st.venue] || V.tbd;
    if (i > 0) { const p = stops[i - 1], need = walk(p.venue, st.venue), gap = st.start - p.end;
      h += '<span class="leg' + (gap < 0 || (need != null && need > gap) ? ' bad' : '') + '">' + (need == null ? '이동' : (need === 0 ? '같은 건물' : '도보 ' + need + '분')) + (gap < 0 ? ' · 겹침' : ' · 여유 ' + gap + '분') + '</span>'; }
    h += '<span class="stop" style="--c:' + v.c + '" title="' + esc(st.titles.join(', ')) + '"><span class="n">' + (i + 1) + '</span><span><b>' + esc(VN(st.venue)) + '</b><small>' + hm(st.start) + '–' + hm(st.end) + ' · ' + esc(st.titles.join(', ')) + '</small></span></span>';
  });
  return h + '</div>';
}
function renderRoutes() {
  $('routeAll').innerHTML = DAYS.map((d, i) => { const r = routeHtml(i); if (!r) return ''; return '<div class="routeday"><div class="d">' + dayLabel(i) + (JPM.includes(i) ? '<small>JPM</small>' : '') + '</div>' + r + '</div>'; }).join('') || '<div class="none">등록된 미팅이 없습니다.</div>';
}

/* ---------- 일간 보기 ---------- */
function renderDay(w, now) {
  const isToday = now.dayIdx === selDay;
  $('dayTabs').innerHTML = DAYS.map((d, i) => { const warn = items.some((it) => it.day === i && w[it.id]);
    return '<button type="button" role="tab" data-day="' + i + '" class="' + (i === selDay ? 'on' : '') + (i === now.dayIdx ? ' today' : '') + '" aria-selected="' + (i === selDay) + '"><small>' + (JPM.includes(i) ? 'JPM' : '') + '</small><b>' + (d.getMonth() + 1) + '/' + d.getDate() + '</b><i>' + DOW[d.getDay()] + (warn ? '<span class="dot"></span>' : '') + '</i></button>'; }).join('');
  const meets = items.filter((it) => it.type === 'meet' && it.day === selDay).sort((a, b) => a.start - b.start || a.end - b.end);
  const rooms = items.filter((it) => it.type === 'room' && it.day === selDay).sort((a, b) => a.start - b.start);
  /* 다음 미팅 카드 */
  let nx = '';
  if (isToday) {
    const next = meets.find((m) => m.end > now.min);
    if (next) { const v = V[next.venue] || V.tbd, k = meets.indexOf(next), prev = k > 0 ? meets[k - 1] : null, need = prev ? walk(prev.venue, next.venue) : null, left = next.start - now.min;
      nx = '<div class="daynext"><div class="lab">' + (left > 0 ? '다음 미팅 · ' + left + '분 후' : '진행 중 · ' + (next.end - now.min) + '분 남음') + (need ? ' · 이동 ' + need + '분' : '') + '</div><b>' + esc(next.title) + ' · ' + hm(next.start) + '–' + hm(next.end) + '</b><div class="v">' + esc([v.id === 'tbd' ? '' : v.name, next.place].filter(Boolean).join(' · ') || '장소 미정') + (attendees(next).length ? ' · ' + esc(attendees(next).slice(0, 2).join(', ')) + (attendees(next).length > 2 ? ' 외 ' + (attendees(next).length - 2) + '명' : '') : '') + '</div><div class="go">' + (v.url ? '<a href="' + v.url + '" target="_blank" rel="noopener">지도 열기' + (need ? ' (도보 ' + need + '분)' : '') + '</a>' : '') + '<button type="button" class="sec" data-view-id="' + esc(next.id) + '">상세 보기</button></div></div>'; }
    else if (meets.length) nx = '<div class="daynext"><div class="lab">오늘 일정 끝</div><b>남은 미팅이 없습니다</b></div>';
  }
  $('dayNext').innerHTML = nx;
  const rh = routeHtml(selDay);
  $('dayRoute').innerHTML = rh ? '<div class="rt">이동 동선</div>' + rh : '';
  $('dayRoute').hidden = !rh;
  $('dayRooms').innerHTML = rooms.map((r) => { const v = V[r.venue] || V.tbd; return '<span style="--c:' + v.c + '" data-id="' + esc(r.id) + '"><b>' + esc(r.title) + '</b> ' + hm(r.start) + '–' + hm(r.end) + (r.place ? ' · ' + esc(r.place) : '') + '</span>'; }).join('');
  /* 카드 목록 + 이동 시간 연결선 + 지금 표시 */
  let h = '', nowDone = !isToday;
  meets.forEach((m, i) => {
    if (!nowDone && m.start > now.min) { h += '<div class="dnow" data-t="지금 ' + hm(now.min) + '"></div>'; nowDone = true; }
    if (i > 0) { const p = meets[i - 1], need = walk(p.venue, m.venue), gap = m.start - p.end;
      const txt = gap < 0 ? '시간 겹침 ' + (-gap) + '분' : need == null ? '여유 ' + gap + '분' : need === 0 ? '같은 장소 · 여유 ' + gap + '분' : '도보 ' + need + '분 · 여유 ' + gap + '분';
      h += '<div class="dwalk' + (gap < 0 || (need != null && need > gap) ? ' bad' : '') + '">' + txt + '</div>'; }
    const v = V[m.venue] || V.tbd, at = attendees(m), room = rooms.find((r) => r.venue === m.venue && r.start <= m.start && r.end >= m.end), ws = w[m.id];
    h += '<div class="dcard' + (isToday && m.end <= now.min ? ' past' : '') + (ws ? ' bad' : '') + '" tabindex="0" data-id="' + esc(m.id) + '" style="--c:' + v.c + '"><div class="t">' + hm(m.start) + '<br>' + hm(m.end) + '</div><b>' + esc(m.title) + (m.agenda ? '<small>' + esc(m.agenda) + '</small>' : '') + '</b><div class="v">' + esc([v.id === 'tbd' ? '' : (SH[v.id] || v.name), m.place].filter(Boolean).join(' · ') || '장소 미정') + '</div>' + (at.length ? '<div class="p">' + esc(at.join(' · ')) + '</div>' : '') + (ws ? '<span class="w">' + esc(ws.join(' / ')) + '</span>' : '') + (room ? '<span class="rm">' + esc(room.title) + ' 예약 ' + hm(room.start) + '–' + hm(room.end) + '</span>' : '') + '</div>';
  });
  if (!nowDone) h += '<div class="dnow" data-t="지금 ' + hm(now.min) + '"></div>';
  $('dayList').innerHTML = meets.length ? h : '<div class="empty">' + dayLabel(selDay) + ' 에는 미팅이 없습니다.' + (locked ? '' : ' "+ 미팅 추가"로 추가할 수 있습니다.') + '</div>';
}
function applyView() {
  $('dayView').hidden = view !== 'day'; $('weekView').hidden = view !== 'week'; $('editHint').hidden = view !== 'week';
  document.querySelectorAll('#viewSeg button').forEach((b) => { b.classList.toggle('on', b.dataset.v === view); b.setAttribute('aria-selected', b.dataset.v === view); });
}
$('viewSeg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; view = b.dataset.v; try { localStorage.setItem(VIEW_KEY, view); } catch (e2) { /* ignore */ } applyView(); });
$('dayTabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; selDay = +b.dataset.day; try { localStorage.setItem(DAY_KEY, selDay); } catch (e2) { /* ignore */ } render(); });
$('dayView').addEventListener('click', (e) => {
  const vb = e.target.closest('[data-view-id]'); if (vb) { const it = items.find((i) => i.id === vb.dataset.viewId); if (it) showView(it); return; }
  if (e.target.closest('a')) return;
  const c = e.target.closest('[data-id]'); if (!c) return; const it = items.find((i) => i.id === c.dataset.id); if (!it) return;
  if (locked) showView(it); else openEditor(it);
});
$('dayList').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.id) e.target.click(); });
/* 화면 폭이 바뀌면 (사용자가 직접 고른 적이 없을 때) 자동 전환 · 아래 카드 접기 */
function applyNarrow() { const n = isNarrow(); document.querySelectorAll('details.card').forEach((d, i) => { if (!d.dataset.touched) d.open = !n; }); let chosen = null; try { chosen = localStorage.getItem(VIEW_KEY); } catch (e) { /* ignore */ } if (!chosen) { view = n ? 'day' : 'week'; applyView(); } }
document.querySelectorAll('details.card').forEach((d) => d.addEventListener('toggle', () => { d.dataset.touched = '1'; }));
window.matchMedia('(max-width: 760px)').addEventListener('change', applyNarrow);
setInterval(() => { if (sfNow().dayIdx >= 0) render(); }, 60000);

function renderList(w) {
  const s = items.slice().sort((a, b) => a.day - b.day || a.start - b.start);
  $('list').innerHTML = '<tr><th>날짜</th><th>시간</th><th>제목</th><th>Agenda</th><th>장소</th><th>상대 참석자</th></tr>' + s.map((it) => {
    const v = V[it.venue] || V.tbd, ls = (it.note || '').split('\n').map((x) => x.trim()).filter((x) => x && !/^참석자.*:$/.test(x)), a = /참석자/.test(it.note || '') ? ls : (it.person ? [it.person] : []);
    return '<tr><td class="n">' + dayLabel(it.day) + '</td><td class="n">' + hm(it.start) + '–' + hm(it.end) + '</td><td><b>' + esc(it.title) + '</b>' + (it.type === 'room' ? ' <span style="color:var(--muted)">(회의실 예약)</span>' : '')
      + (w[it.id] ? '<br><span class="w">' + esc(w[it.id].join(' / ')) + '</span>' : '') + '</td><td>' + esc(it.agenda || '') + '</td><td><span class="sw" style="--c:' + v.c + ';display:inline-block;vertical-align:-1px"></span> '
      + esc([v.id === 'tbd' ? '' : v.name, it.place].filter(Boolean).join(' · ') || '미정') + '</td><td>' + (it.type === 'room' ? '' : (a.length ? a.map(esc).join('<br>') : '<span style="color:var(--muted)">미등록</span>')) + '</td></tr>';
  }).join('');
}
function renderStatic() {
  $('legend').innerHTML = VENUES.map((v) => '<span><span class="sw" style="--c:' + v.c + '"></span>' + esc(v.name) + '</span>').join('') + '<span><span class="sw room" style="--c:#7a8088"></span>색 띠 = 회의실 예약</span>';
  $('venues').innerHTML = VENUES.filter((v) => v.url).map((v) => '<li><span class="sw" style="--c:' + v.c + '"></span><b>' + esc(v.name) + '</b><small>' + esc(v.addr) + '</small><a href="' + v.url + '" target="_blank" rel="noopener">지도</a></li>').join('');
  const vs = VENUES.filter((v) => v.lat != null);
  $('matrix').innerHTML = '<tr><th></th>' + vs.map((v) => '<th>' + SHORT[v.id] + '</th>').join('') + '</tr>' + vs.map((a) => '<tr><td><b>' + SHORT[a.id] + '</b></td>' + vs.map((b) => { const m = walk(a.id, b.id); return '<td' + (m > 20 ? ' class="far"' : '') + '>' + (a.id === b.id ? '–' : m) + '</td>'; }).join('') + '</tr>').join('');
  $('f-day').innerHTML = DAYS.map((d, i) => '<option value="' + i + '">' + dayLabel(i) + '</option>').join('');
  $('f-venue').innerHTML = VENUES.map((v) => '<option value="' + v.id + '">' + esc(v.name) + '</option>').join('');
}

/* ---------- 드래그 ---------- */
$('grid').addEventListener('pointerdown', (e) => {
  if (locked) return; const b = e.target.closest('.blk'); if (!b || e.button > 0) return;
  const it = items.find((i) => i.id === b.dataset.id); if (!it) return;
  drag = { id: it.id, mode: e.target.dataset.rs ? 'resize' : 'move', x: e.pageX, y: e.pageY, o: { day: it.day, start: it.start, end: it.end }, snap: snap(), moved: false, lab: it.type !== 'room' || !!e.target.closest('.rl') };
  e.preventDefault();
});
window.addEventListener('pointermove', (e) => {
  if (!drag) return; const it = items.find((i) => i.id === drag.id); if (!it) return;
  if (!drag.moved) { if (Math.abs(e.pageX - drag.x) + Math.abs(e.pageY - drag.y) < 5) return; drag.moved = true; document.body.classList.add('dragging'); }
  $('trash').classList.toggle('hot', overTrash(e));
  const dm = Math.round((e.pageY - drag.y) / PX) * 15; let day = it.day, start = it.start, end = it.end;
  if (drag.mode === 'move') {
    const dur = drag.o.end - drag.o.start; start = Math.max(START, Math.min(END - dur, drag.o.start + dm)); end = start + dur;
    document.querySelectorAll('.col').forEach((c) => { const r = c.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX < r.right) day = +c.dataset.day; });
  } else end = Math.max(start + 15, Math.min(END, drag.o.end + dm));
  if (day !== it.day || start !== it.start || end !== it.end) { it.day = day; it.start = start; it.end = end; render(); }
});
function overTrash(e) { const r = $('trash').getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }
function endDrag(cancel, ev) {
  if (!drag) return; const d = drag; drag = null; const del = !cancel && d.moved && ev && overTrash(ev);
  document.body.classList.remove('dragging'); $('trash').classList.remove('hot');
  if (del) { items = JSON.parse(d.snap).filter((i) => i.id !== d.id); render(); commit(d.snap, () => store.remove(d.id)); return; }
  if (cancel) { items = JSON.parse(d.snap); render(); return; }
  if (!d.moved) { if (d.lab) openEditor(items.find((i) => i.id === d.id)); return; }
  if (snap() !== d.snap) { const it = items.find((i) => i.id === d.id); commit(d.snap, () => store.upsert(it)); } else render();
}
window.addEventListener('pointerup', (e) => endDrag(false, e));
window.addEventListener('pointercancel', () => endDrag(true));
$('grid').addEventListener('keydown', (e) => {
  if (locked || !e.target.classList.contains('blk')) return;
  if (e.key === 'Enter') openEditor(items.find((i) => i.id === e.target.dataset.id));
  else if (e.key === 'Delete') { const s = snap(), id = e.target.dataset.id; items = items.filter((i) => i.id !== id); render(); commit(s, () => store.remove(id)); }
});
$('grid').addEventListener('dblclick', (e) => {
  if (locked) return; const col = e.target.closest('.col'); if (!col || e.target.closest('.blk:not(.room)')) return;
  const r = col.getBoundingClientRect();
  const start = Math.max(START, Math.min(END - 30, START + Math.floor((e.clientY - r.top) / PX) * 15));
  newItem('meet', +col.dataset.day, start);
});
$('grid').addEventListener('click', (e) => { if (!locked) return; const b = e.target.closest('.blk'); if (!b) return; const it = items.find((i) => i.id === b.dataset.id); if (it) showView(it); });

/* ---------- 편집 대화상자 ---------- */
function newItem(type, day, start) {
  const dur = type === 'room' ? 120 : 30; const st = start == null ? 600 : start;
  openEditor({ id: null, type, day: day == null ? (view === 'day' ? selDay : 1) : day, start: st, end: Math.min(END, st + dur), title: '', person: '', venue: type === 'room' ? 'hilton' : 'tbd', place: '', note: '', agenda: '' });
}
function openEditor(it) {
  if (!it) return; editing = it;
  $('f-type').value = it.type; $('f-day').value = it.day; $('f-title').value = it.title; $('f-start').value = hm(it.start); $('f-end').value = hm(it.end);
  $('f-venue').value = V[it.venue] ? it.venue : 'tbd'; $('f-place').value = it.place || ''; $('f-person').value = it.person || ''; $('f-note').value = it.note || ''; $('f-agenda').value = it.agenda || '';
  $('f-err').textContent = ''; $('f-del').style.display = it.id ? '' : 'none'; $('f-head').textContent = it.id ? '일정 수정' : '새 일정';
  $('dlg').showModal(); $('f-title').focus();
}
$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  const s = toMin($('f-start').value), en = toMin($('f-end').value);
  if (!(en > s)) { $('f-err').textContent = '종료 시각이 시작 시각보다 늦어야 합니다.'; return; }
  if (s < START || en > END) { $('f-err').textContent = '시간표 범위는 ' + hm(START) + '부터 ' + hm(END) + '까지입니다.'; return; }
  const before = snap();
  const data = { type: $('f-type').value, day: +$('f-day').value, title: $('f-title').value.trim(), start: s, end: en, venue: $('f-venue').value, place: $('f-place').value.trim(), person: $('f-person').value.trim(), note: $('f-note').value.trim(), agenda: $('f-agenda').value.trim() };
  const it = editing.id ? { ...items.find((i) => i.id === editing.id), ...data } : { id: newId(), ...data };
  $('dlg').close();
  if (editing.id) items = items.map((i) => (i.id === it.id ? it : i)); else items.push(it);
  render();
  commit(before, () => store.upsert(it));
});
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : 'n' + Date.now() + Math.random().toString(36).slice(2, 6));
$('f-cancel').onclick = () => $('dlg').close();
$('f-del').onclick = () => { if (!editing || !editing.id) return; const s = snap(), id = editing.id; $('dlg').close(); items = items.filter((i) => i.id !== id); render(); commit(s, () => store.remove(id)); };
$('addMeet').onclick = () => newItem('meet');
$('addRoom').onclick = () => newItem('room');
$('undo').onclick = async () => {
  const s = history.pop(); $('undo').disabled = !history.length; if (!s) return;
  document.body.classList.add('busy');
  try { items = await store.replaceAll(JSON.parse(s)); } catch (e) { fail(e); } finally { document.body.classList.remove('busy'); render(); }
};
let resetArmed = 0;
$('reset').onclick = () => {
  if (Date.now() - resetArmed > 4000) { resetArmed = Date.now(); $('reset').textContent = '한 번 더 누르면 초기화'; setTimeout(() => { $('reset').textContent = '처음 상태로'; }, 4000); return; }
  resetArmed = 0; $('reset').textContent = '처음 상태로';
  commit(snap(), () => store.replaceAll(SEED));
};
$('copy').onclick = () => {
  const rows = [['날짜', '시작', '종료', '구분', '제목', '상대 담당자', '행사장', '세부 장소', '메모', 'Agenda']].concat(items.slice().sort((a, b) => a.day - b.day || a.start - b.start).map((it) =>
    [dayLabel(it.day), hm(it.start), hm(it.end), it.type === 'room' ? '회의실 예약' : '미팅', it.title, it.person, (V[it.venue] || V.tbd).name, it.place, it.note, it.agenda]));
  const text = rows.map((r) => r.map((c) => String(c || '').replace(/[\t\n]/g, ' ')).join('\t')).join('\n');
  const fallback = () => { $('copyBox').value = text; $('copyDlg').showModal(); $('copyBox').select(); };
  try { navigator.clipboard.writeText(text).then(() => { $('copy').textContent = '복사 완료'; setTimeout(() => { $('copy').textContent = '표로 복사'; }, 1800); }, fallback); } catch (e) { fallback(); }
};
$('copyClose').onclick = () => $('copyDlg').close();

/* ---------- 보기 대화상자 ---------- */
function showView(it) {
  const v = V[it.venue] || V.tbd; $('v-title').textContent = it.title + (it.agenda ? ' · ' + it.agenda : '');
  $('v-body').innerHTML = '<div>' + dayLabel(it.day) + ' ' + hm(it.start) + '–' + hm(it.end) + '</div><div>' + esc([v.id === 'tbd' ? '' : v.name, it.place].filter(Boolean).join(' · ') || '장소 미정') + '</div>'
    + (it.note ? '<div style="margin-top:10px;white-space:pre-line">' + esc(it.note) + '</div>' : (it.person ? '<div style="margin-top:10px">참석자: ' + esc(it.person) + '</div>' : '<div style="margin-top:10px;color:var(--muted)">등록된 참석자가 없습니다.</div>'))
    + (it.updatedAt ? '<div class="hint" style="margin-top:10px">마지막 수정: ' + new Date(it.updatedAt).toLocaleString('ko-KR') + (it.updatedBy ? ' · ' + esc(it.updatedBy) : '') + '</div>' : '');
  $('viewDlg').showModal();
}
$('v-close').onclick = () => $('viewDlg').close();

/* ---------- 약도 ---------- */
function drawMap(id, b, o) {
  const W = 520, k = Math.cos(((b.s + b.n) / 2) * Math.PI / 180), sc = W / ((b.e - b.w) * k), H = Math.round((b.n - b.s) * sc);
  const X = (lng) => ((lng - b.w) * k * sc).toFixed(1), Y = (lat) => ((b.n - lat) * sc).toFixed(1), P = (a) => X(a[1]) + ',' + Y(a[0]);
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.alt) + '"><defs><marker id="arr-' + id + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--accent)"/></marker></defs><polygon class="land" points="' + LAND.map(P).join(' ') + '"/>';
  (o.roads || []).forEach((r) => { s += '<polyline class="road" points="' + r.map(P).join(' ') + '"/>'; });
  (o.arcs || []).forEach((a) => {
    const x1 = +X(a.a[1]), y1 = +Y(a.a[0]), x2 = +X(a.b[1]), y2 = +Y(a.b[0]), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, g = a.bulge < 0 ? -1 : 1, px = (dy / L) * g, py = (-dx / L) * g, off = Math.abs(a.bulge) * L;
    const cx = (x1 + x2) / 2 + px * off, cy = (y1 + y2) / 2 + py * off, mx = (x1 + x2) / 2 + px * (off / 2 + 9), my = (y1 + y2) / 2 + py * (off / 2 + 9) + 4;
    s += '<path class="arc" d="M' + x1 + ' ' + y1 + ' Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + x2 + ' ' + y2 + '"/><text class="arcl" x="' + mx.toFixed(1) + '" y="' + my.toFixed(1) + '" text-anchor="' + (a.anchor || 'middle') + '">' + esc(a.t) + '</text>';
  });
  (o.texts || []).forEach((t) => { s += '<text class="' + (t.cls || 'geo') + '" x="' + X(t.lng) + '" y="' + Y(t.lat) + '"' + (t.rot ? ' transform="rotate(' + t.rot + ' ' + X(t.lng) + ' ' + Y(t.lat) + ')"' : '') + ' text-anchor="' + (t.anchor || 'middle') + '">' + esc(t.t) + '</text>'; });
  if (o.route && o.route.length > 1) {
    const pts = o.route.map((r) => [+X(r.lng), +Y(r.lat)]);
    s += '<polyline class="rline" points="' + pts.map((q) => q.join(',')).join(' ') + '" marker-end="url(#arr-' + id + ')"/>';
  }
  o.pins.forEach((p) => {
    const x = +X(p.lng), y = +Y(p.lat), z = p.size || 8;
    s += '<polygon class="pin" points="' + (x - z) + ',' + (y - z * 1.7) + ' ' + (x + z) + ',' + (y - z * 1.7) + ' ' + x + ',' + y + '"/>';
    if (p.label) s += '<text class="pl" x="' + (p.left ? x - z - 4 : x + z + 4) + '" y="' + (y - z * 1.7 + 10) + '" text-anchor="' + (p.left ? 'end' : 'start') + '">' + esc(p.label) + '</text>';
    if (p.sub) s += '<text class="sub" x="' + (p.left ? x - z - 4 : x + z + 4) + '" y="' + (y - z * 1.7 + 24) + '" text-anchor="' + (p.left ? 'end' : 'start') + '">' + esc(p.sub) + '</text>';
  });
  if (o.route && o.route.length > 1) o.route.forEach((r, i) => { const x = +X(r.lng), y = +Y(r.lat) - 9; s += '<circle class="rnum" cx="' + x + '" cy="' + y + '" r="7.5"/><text class="rnumt" x="' + x + '" y="' + (y + 3.5) + '">' + (i + 1) + '</text>'; });
  $(id).innerHTML = s + '</svg>';
}
function drawMaps() {
  const cap = document.querySelector('#mapVenues')?.closest('figure')?.querySelector('figcaption');
  if (cap && !cap.dataset.base) cap.dataset.base = cap.textContent;
  if (cap) cap.textContent = cap.dataset.base + ' 파란 실선과 번호는 ' + dayLabel(selDay) + ' 이동 동선입니다.';
  const co = (ids) => { const n = []; items.filter((i) => i.type === 'meet' && ids.includes(i.venue)).sort((a, b) => a.day - b.day || a.start - b.start).forEach((i) => { if (i.title && !n.includes(i.title)) n.push(i.title); }); return n.length ? '(' + n.join(', ') + ')' : ''; };
  const hp = [V.hilton.lat, V.hilton.lng], arc = (id, bulge, anchor) => ({ a: hp, b: [V[id].lat, V[id].lng], bulge, anchor, t: '도보 ' + walk('hilton', id) + '분' });
  const rstops = routeForDay(selDay).filter((st) => V[st.venue] && V[st.venue].lat != null).map((st) => ({ lat: V[st.venue].lat, lng: V[st.venue].lng }));
  drawMap('mapVenues', { w: -122.426, e: -122.386, s: 37.7785, n: 37.8005 }, {
    alt: '샌프란시스코 도심 행사장 약도', roads: [MARKET], route: rstops,
    texts: [{ t: 'Market St', lat: 37.7806, lng: -122.4138, rot: -45 }, { t: 'Ferry Building', lat: 37.7968, lng: -122.3975, anchor: 'end' }, { t: 'San Francisco Bay', lat: 37.7985, lng: -122.3915, cls: 'sea' }],
    arcs: [arc('intercon', -0.25, 'end'), arc('palace', 0.25, 'middle'), arc('hyatt', -0.3, 'end'), arc('marriott', 0.08, 'middle')],
    pins: [{ lat: V.hilton.lat, lng: V.hilton.lng, label: 'Hilton / Cityscape', left: true, sub: co(['hilton', 'cityscape']) }, { lat: V.intercon.lat, lng: V.intercon.lng, label: 'InterContinental', sub: co(['intercon']) }, { lat: V.palace.lat, lng: V.palace.lng, label: 'Palace Hotel', sub: co(['palace']) }, { lat: V.hyatt.lat, lng: V.hyatt.lng, label: 'Grand Hyatt', left: true, sub: co(['hyatt']) }, { lat: V.marriott.lat, lng: V.marriott.lng, label: 'Marriott Marquis', sub: co(['marriott']) }, { lat: V.parc55.lat, lng: V.parc55.lng, size: 6, label: 'Parc 55', sub: co(['parc55']) }],
  });
  drawMap('mapStay', { w: -122.53, e: -122.36, s: 37.672, n: 37.815 }, {
    alt: '숙소(Daly City)와 행사장 위치 약도', roads: [MARKET],
    arcs: [{ a: [STAY.lat, STAY.lng], b: hp, bulge: -0.15, anchor: 'start', t: 'Hilton까지 차량 약 18분' }],
    texts: [{ t: 'San Francisco', lat: 37.757, lng: -122.452 }, { t: 'Daly City', lat: 37.676, lng: -122.468 }, { t: 'Pacific Ocean', lat: 37.74, lng: -122.52, rot: -90, cls: 'sea' }, { t: 'Bay', lat: 37.765, lng: -122.372, cls: 'sea' }],
    pins: [{ lat: STAY.lat, lng: STAY.lng, label: '숙소', size: 9 }, { lat: V.palace.lat, lng: V.palace.lng, size: 6 }, { lat: V.hyatt.lat, lng: V.hyatt.lng, size: 6 }, { lat: V.marriott.lat, lng: V.marriott.lng, size: 6 }, { lat: V.intercon.lat, lng: V.intercon.lng, size: 6 }, { lat: V.hilton.lat, lng: V.hilton.lng, size: 6, label: '행사장', left: true }],
  });
}

/* ---------- 잠금 / 로그인 ---------- */
const LOCK_KEY = 'jpm2027-lock';
function applyLock() {
  if (locked === false && store.auth.enabled && (!store.auth.canEdit() || store.auth.mustChangePassword())) locked = true;
  document.body.classList.toggle('locked', locked);
  $('lock').textContent = locked ? '편집 잠금 해제' : '편집 잠그기';
  const u = store.auth.user();
  $('authState').hidden = !u;
  $('signOut').hidden = !u;
  $('changePw').hidden = !u;
  if (u) $('authState').textContent = (store.auth.canEdit() ? '편집자' : '읽기 전용') + ' · ' + store.auth.displayName();
}
$('lock').onclick = () => {
  if (locked && store.auth.enabled) {
    if (!store.auth.user()) { $('l-err').textContent = ''; $('loginDlg').showModal(); $('l-name').focus(); return; }
    if (!store.auth.canEdit()) { toast('이 계정은 편집자 목록에 없습니다. 관리자에게 등록을 요청하십시오.', true); return; }
    if (store.auth.mustChangePassword()) { openPwDlg(true); return; }
  }
  locked = !locked; try { localStorage.setItem(LOCK_KEY, locked ? '1' : '0'); } catch (e) { /* ignore */ }
  applyLock();
};
$('signOut').onclick = async () => { await store.auth.signOut(); locked = true; applyLock(); toast('로그아웃했습니다.'); };
$('l-cancel').onclick = () => $('loginDlg').close();
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault(); const name = $('l-name').value.trim(), pw = $('l-pw').value; $('l-err').textContent = ''; $('l-send').disabled = true;
  try { await store.auth.signIn(name, pw); $('loginDlg').close(); $('l-pw').value = ''; }
  catch (err) { $('l-err').textContent = /invalid login credentials/i.test(err.message) ? '비밀번호가 맞지 않습니다.' : (err.message || String(err)); }
  finally { $('l-send').disabled = false; }
});
let pwForced = false;
function openPwDlg(forced) {
  pwForced = !!forced; $('p-pw').value = ''; $('p-pw2').value = ''; $('p-err').textContent = '';
  $('p-hint').hidden = !forced; $('p-cancel').hidden = !!forced; $('p-head').textContent = forced ? '새 비밀번호 설정' : '비밀번호 변경';
  if (!$('pwDlg').open) $('pwDlg').showModal(); $('p-pw').focus();
}
$('changePw').onclick = () => openPwDlg(false);
$('p-cancel').onclick = () => $('pwDlg').close();
$('pwDlg').addEventListener('cancel', (e) => { if (pwForced) e.preventDefault(); });
$('pwForm').addEventListener('submit', async (e) => {
  e.preventDefault(); const a = $('p-pw').value, b = $('p-pw2').value; $('p-err').textContent = '';
  if (a !== b) { $('p-err').textContent = '두 비밀번호가 서로 다릅니다.'; return; }
  if (a === '0000') { $('p-err').textContent = '기본 비밀번호와 다른 값을 입력하십시오.'; return; }
  $('p-save').disabled = true;
  try {
    await store.auth.updatePassword(a); $('pwDlg').close();
    if (pwForced) { pwForced = false; locked = false; try { localStorage.setItem(LOCK_KEY, '0'); } catch (e) { /* ignore */ } applyLock(); toast('비밀번호를 설정했습니다. 이제 편집할 수 있습니다.'); }
    else toast('비밀번호를 변경했습니다.');
  }
  catch (err) { $('p-err').textContent = /different from the old/i.test(err.message) ? '기존 비밀번호와 다른 값을 입력하십시오.' : (err.message || String(err)); }
  finally { $('p-save').disabled = false; }
});
let wasUser = false;
store.auth.onChange(({ canEdit }) => {
  const u = store.auth.user();
  if (u && !wasUser) {
    if (canEdit && store.auth.mustChangePassword()) { applyLock(); openPwDlg(true); wasUser = true; return; }
    if (canEdit) { locked = false; try { localStorage.setItem(LOCK_KEY, '0'); } catch (e) { /* ignore */ } toast('로그인되었습니다. 편집할 수 있습니다.'); }
    else toast('로그인은 되었지만 이 계정은 편집자 목록에 없어 읽기만 가능합니다.', true);
  }
  wasUser = !!u; applyLock();
});
store.onChange((list) => { if (drag) return; items = list; render(); });

/* ---------- 시작 ---------- */
buildGrid(); renderStatic(); applyView(); applyNarrow();
try { locked = localStorage.getItem(LOCK_KEY) !== '0'; } catch (e) { /* ignore */ }
$('foot').textContent = store.mode === 'supabase' ? '변경 사항은 Supabase에 저장되어 모든 사용자에게 실시간으로 반영됩니다.' : '로컬 모드: Supabase 환경 변수가 없어 이 브라우저에만 저장됩니다.';
store.init().then((list) => { items = list; wasUser = !!store.auth.user(); applyLock(); render(); }).catch((e) => {
  console.error(e);
  $('status').innerHTML = '<span class="pill warn">데이터를 불러오지 못했습니다: ' + esc(e.message || e) + '</span>';
});
