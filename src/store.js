/* 데이터 저장소.
   - Supabase 모드: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY 가 있으면 DB에 저장하고 실시간 동기화.
   - 로컬 모드: 환경 변수가 없으면 localStorage 에만 저장 (개발/미리보기용). */
import { createClient } from '@supabase/supabase-js';
import { SEED } from './data.js';

const KEY = 'jpm2027-v2';
const URL = import.meta.env.VITE_SUPABASE_URL;
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY;

const toRow = (it) => ({
  id: it.id, type: it.type, day_idx: it.day, start_min: it.start, end_min: it.end,
  title: it.title || '', agenda: it.agenda || '', venue: it.venue || 'tbd',
  place: it.place || '', person: it.person || '', note: it.note || '',
});
const fromRow = (r) => ({
  id: r.id, type: r.type, day: r.day_idx, start: r.start_min, end: r.end_min,
  title: r.title, agenda: r.agenda, venue: r.venue, place: r.place, person: r.person, note: r.note,
  updatedBy: r.updated_by, updatedAt: r.updated_at,
});
const clone = (a) => JSON.parse(JSON.stringify(a));

/* ---------- 로컬 모드 ---------- */
function localStore() {
  let items = (() => {
    try { const s = localStorage.getItem(KEY); if (s) { const a = JSON.parse(s); if (Array.isArray(a)) return a; } } catch (e) { /* ignore */ }
    return clone(SEED);
  })();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(items)); } catch (e) { /* ignore */ } };
  return {
    mode: 'local',
    async init() { return items; },
    getItems: () => items,
    async upsert(it) { const k = items.findIndex((i) => i.id === it.id); if (k >= 0) items[k] = { ...items[k], ...it }; else items.push({ ...it }); persist(); return items; },
    async remove(id) { items = items.filter((i) => i.id !== id); persist(); return items; },
    async replaceAll(list) { items = clone(list); persist(); return items; },
    onChange() { /* 로컬 모드에는 외부 변경 없음 */ },
    auth: {
      enabled: false,
      canEdit: () => true,
      user: () => null,
      displayName: () => '',
      async signIn() { throw new Error('로컬 모드에서는 로그인이 필요 없습니다.'); },
      async signInWithLink() { throw new Error('로컬 모드에서는 로그인이 필요 없습니다.'); },
      async updatePassword() {},
      mustChangePassword: () => false,
      async signOut() {},
      onChange() {},
    },
  };
}

/* ---------- Supabase 모드 ---------- */
function supabaseStore() {
  const sb = createClient(URL, ANON, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  let items = [];
  let session = null;
  let editor = false;
  let editorName = '';
  const changeCbs = [];
  const authCbs = [];

  async function fetchAll() {
    const { data, error } = await sb.from('schedule_items').select('*').order('day_idx').order('start_min');
    if (error) throw error;
    items = data.map(fromRow);
    return items;
  }
  async function refreshEditor() {
    editorName = '';
    if (!session) { editor = false; return; }
    const { data, error } = await sb.rpc('is_editor');
    editor = !error && data === true;
    if (editor) { const { data: rows } = await sb.from('editors').select('name').limit(1); editorName = rows?.[0]?.name || ''; }
  }
  const notifyAuth = () => authCbs.forEach((f) => f({ user: session?.user || null, canEdit: editor }));

  return {
    mode: 'supabase',
    async init() {
      const { data: { session: s } } = await sb.auth.getSession();
      session = s;
      await refreshEditor();
      await fetchAll();
      sb.auth.onAuthStateChange(async (_evt, s2) => {
        session = s2;
        await refreshEditor();
        notifyAuth();
      });
      sb.channel('schedule_items')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'schedule_items' }, async () => {
          try { await fetchAll(); changeCbs.forEach((f) => f(items)); } catch (e) { console.error(e); }
        })
        .subscribe();
      return items;
    },
    getItems: () => items,
    async upsert(it) {
      const { error } = await sb.from('schedule_items').upsert(toRow(it));
      if (error) throw error;
      return fetchAll();
    },
    async remove(id) {
      const { error } = await sb.from('schedule_items').delete().eq('id', id);
      if (error) throw error;
      return fetchAll();
    },
    /* 되돌리기/초기화: 목표 상태와 현재 DB 상태의 차이만 반영 */
    async replaceAll(list) {
      const cur = await fetchAll();
      const want = new Map(list.map((i) => [i.id, i]));
      const gone = cur.filter((i) => !want.has(i.id)).map((i) => i.id);
      if (gone.length) { const { error } = await sb.from('schedule_items').delete().in('id', gone); if (error) throw error; }
      const rows = list.map(toRow);
      if (rows.length) { const { error } = await sb.from('schedule_items').upsert(rows); if (error) throw error; }
      return fetchAll();
    },
    onChange(f) { changeCbs.push(f); },
    auth: {
      enabled: true,
      canEdit: () => !!session && editor,
      user: () => session?.user || null,
      displayName: () => editorName || session?.user?.email || '',
      /* 이름 → editors 표에서 계정 이메일을 찾아 비밀번호로 로그인 */
      async signIn(name, password) {
        const { data: email, error: e1 } = await sb.rpc('login_email', { p_name: name });
        if (e1) throw e1;
        if (!email) throw new Error('등록되지 않은 이름입니다. 관리자에게 편집자 등록을 요청하십시오.');
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      },
      async signInWithLink(email) {
        const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + window.location.pathname } });
        if (error) throw error;
      },
      async updatePassword(password) {
        const { error } = await sb.auth.updateUser({ password, data: { pw_set: true } });
        if (error) throw error;
        const { data: { session: s2 } } = await sb.auth.getSession(); session = s2;
      },
      /* 첫 로그인(기본 비밀번호 상태)이면 true */
      mustChangePassword: () => !!session && session.user?.user_metadata?.pw_set !== true,
      async signOut() { await sb.auth.signOut(); },
      onChange(f) { authCbs.push(f); },
    },
  };
}

export function createStore() {
  if (URL && ANON) return supabaseStore();
  return localStore();
}
