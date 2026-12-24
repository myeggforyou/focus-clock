// Dados e regras. Não conhece a tela.
export const DIA = 864e5;
export const uid = () => crypto.randomUUID();
export const sod = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; };
export const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return +d; };
export const sow = (t = Date.now()) => addDays(sod(t), -new Date(t).getDay());
export const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const p2 = n => String(n).padStart(2, '0');
export const hm = t => { const d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
export const isoDay = t => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return +new Date(y, m - 1, d); };
export const fmtDay = t => {
  const diff = Math.round((sod(t) - sod()) / DIA), d = new Date(t);
  if (diff === 0) return 'Hoje'; if (diff === 1) return 'Amanhã'; if (diff === -1) return 'Ontem';
  return `${SEM[d.getDay()]}, ${d.getDate()} ${MES[d.getMonth()]}` + (d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : '');
};
export const dur = s => { const m = Math.round(s / 60), h = Math.floor(m / 60); return h ? (m % 60 ? `${h}h ${m % 60}min` : `${h}h`) : `${m}min`; };
export const CORES = ['#e5534b', '#f0883e', '#e3b341', '#57ab5a', '#2ea893', '#3b9bd9', '#5468d4', '#986ee2', '#d864a9', '#8a6d5b', '#768390', '#4d5661'];

const PADRAO = {
  work: 25, short: 5, long: 15, cycle: 4, autoWork: false, autoBreak: false, noBreak: false,
  modoNovo: 'down', alarmWork: 'timer', alarmBreak: 'sino', noise: 'nenhum', volAlarm: 80, volNoise: 50,
  doneSound: true, newOnTop: true, theme: 'auto', bg: 'noite', sideW: 280, goal: 2, defDeadline: 'hoje', showDone: false, notify: true
};
const vazio = () => {
  const p = uid();
  return { versao: 1, projects: [{ id: p, kind: 'project', name: 'Tarefas', color: CORES[5], order: 0, parent: '', sort: 'custom', isDefault: true, done: false }],
    tags: [], tasks: [], subtasks: [], pomodoros: [], schedules: [], logins: [], settings: { ...PADRAO }, timer: null };
};

export let D = vazio();
export const S = () => D.settings;
const token = location.hash.slice(1);
history.replaceState(null, '', location.pathname + '#' + token);
export const api = (path, opt = {}) => fetch('/api/' + path, { ...opt, headers: { 'X-Token': token } })
  .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });

export function adopt(raw) {
  const v = vazio();
  const bom = raw && Array.isArray(raw.tasks) && Array.isArray(raw.projects) && raw.projects.some(p => p.kind === 'project');
  if (!bom) { D = v; return false; }
  D = { ...v, ...raw, settings: { ...PADRAO, ...(raw.settings || {}) } };
  if (!D.projects.some(p => p.isDefault)) D.projects.find(p => p.kind === 'project').isDefault = true;
  return true;
}
export async function load() { adopt(await api('dados')); }

// Gravação em fila: nunca duas ao mesmo tempo, sempre termina com o estado mais novo.
let timer = 0, busy = false, dirty = false;
export const onSaveState = { fn: () => { } };
export function save() { dirty = true; clearTimeout(timer); timer = setTimeout(flush, 80); }
async function flush() {
  if (busy) return; busy = true;
  while (dirty) {
    dirty = false;
    try { await api('dados', { method: 'POST', body: JSON.stringify(D) }); onSaveState.fn(true); }
    catch { dirty = true; onSaveState.fn(false); await new Promise(r => setTimeout(r, 2000)); }
  }
  busy = false;
}
export const aviso = (titulo, texto) => { if (S().notify) api('aviso', { method: 'POST', body: JSON.stringify({ titulo, texto }) }).catch(() => { }); };

// --- consultas
export const task = id => D.tasks.find(t => t.id === id);
export const proj = id => D.projects.find(p => p.id === id && p.kind === 'project');
export const tag = id => D.tags.find(t => t.id === id);
export const defProj = () => D.projects.find(p => p.isDefault);
export const subs = id => D.subtasks.filter(s => s.taskId === id).sort((a, b) => a.order - b.order);
export const lenOf = t => (t?.len || S().work) * 60;
export const modoDe = t => t?.mode || S().modoNovo; // 'down' é pomodoro, 'up' é cronômetro
export const pomoCount = p => p.mode === 'up' ? 0 : Math.min(p.sec / p.len, 1);
export const focoDe = id => D.pomodoros.reduce((s, p) => p.taskId === id ? s + p.sec : s, 0);
export const actual = id => D.pomodoros.reduce((a, p) => p.taskId === id ? a + pomoCount(p) : a, 0);
export const remaining = t => t.done || modoDe(t) === 'up' ? 0 : Math.max(t.est - actual(t.id), 0) * lenOf(t);

/// Segundos de foco dentro de [a, b), repartindo pomodoros que cruzam o limite.
export const secIn = (p, a, b) => Math.max(0, (Math.min(p.end, b) - Math.max(p.end - p.sec * 1000, a)) / 1000);
export const focusIn = (a, b, f = () => true) => D.pomodoros.reduce((s, p) => f(p) ? s + secIn(p, a, b) : s, 0);

export const PRESETS = [
  ['hoje', 'Hoje', '#57ab5a'], ['amanha', 'Amanhã', '#e3964b'], ['semana', 'Próximos 7 dias', '#5468d4'], ['atrasada', 'Atrasadas', '#e5534b'],
  ['planejado', 'Planejado', '#2ea893'], ['algumdia', 'Algum dia', '#986ee2'], ['tudo', 'Tudo', '#768390'],
  ['calendario', 'Calendário', '#3b9bd9'], ['concluido', 'Concluído', '#57ab5a']];
const oculto = t => proj(t.projectId)?.done;
export function inView(t, v) {
  const [k, id] = v.split(':'), h = sod(), d = t.deadline;
  if (k !== 'p' && oculto(t)) return false;
  switch (k) {
    case 'hoje': return !!d && d >= h && d < addDays(h, 1);
    case 'amanha': return !!d && d >= addDays(h, 1) && d < addDays(h, 2);
    case 'semana': return !!d && d >= h && d < addDays(h, 7);
    case 'atrasada': return !!d && d < h;
    case 'planejado': return !!d;
    case 'algumdia': return !d;
    case 'tudo': return true;
    case 'p': return t.projectId === id;
    case 'f': return proj(t.projectId)?.parent === id;
    case 't': return t.tags.includes(id);
  }
  return false;
}
export function viewName(v) {
  const [k, id] = v.split(':');
  if (k === 'p' || k === 'f') return D.projects.find(p => p.id === id)?.name ?? '';
  if (k === 't') return tag(id)?.name ?? '';
  return PRESETS.find(p => p[0] === k)?.[1] ?? '';
}
export function sortTasks(list, how) {
  const po = id => proj(id)?.order ?? 0, dl = t => t.deadline || Infinity;
  const f = { custom: () => 0, project: (a, b) => po(a.projectId) - po(b.projectId), priority: (a, b) => b.priority - a.priority, deadline: (a, b) => dl(a) < dl(b) ? -1 : dl(a) > dl(b) ? 1 : 0 }[how] || (() => 0);
  return [...list].sort((a, b) => f(a, b) || a.order - b.order);
}

// --- alterações
export function addTask(o) {
  const ord = D.tasks.map(t => t.order), top = S().newOnTop;
  const t = { id: uid(), name: '', created: Date.now(), done: false, doneAt: 0, mode: S().modoNovo, est: 0, len: 0, projectId: defProj().id, deadline: 0, reminder: 0, reminded: false,
    repeat: null, note: '', priority: 0, tags: [], order: ord.length ? (top ? Math.min(...ord) - 1 : Math.max(...ord) + 1) : 0, ...o };
  D.tasks.push(t); save(); return t;
}
export function nextDate(from, r, min) {
  const base = new Date(from), h = d => sod(+d);
  let n = 0, cur = h(base);
  const ok = t => t > h(base) && t >= min;
  if (r.unit === 'week' && r.days?.length) {
    const w0 = sow(base);
    for (let i = 1; i < 5000; i++) {
      const t = addDays(h(base), i), sem = Math.round((sow(t) - w0) / (7 * DIA));
      if (sem % r.every === 0 && r.days.includes(new Date(t).getDay()) && ok(t)) return t;
    }
  }
  while (!ok(cur) && n < 5000) {
    n++;
    if (r.unit === 'day') cur = addDays(h(base), n * r.every);
    else if (r.unit === 'week') cur = addDays(h(base), 7 * n * r.every);
    else {
      // Dia 31 cai no último dia dos meses curtos, sem perder o dia original.
      const m = base.getMonth() + n * r.every * (r.unit === 'year' ? 12 : 1), dia = r.day || base.getDate();
      cur = +new Date(base.getFullYear(), m, Math.min(dia, new Date(base.getFullYear(), m + 1, 0).getDate()));
    }
  }
  return cur;
}
export function complete(id, done = true) {
  const t = task(id); if (!t || t.done === done) return null;
  t.done = done; t.doneAt = done ? Date.now() : 0;
  let nova = null;
  if (done && t.repeat && t.deadline) { nova = spawnNext(t); t.repeat = null; }
  save(); return nova;
}
function spawnNext(t) {
  const deadline = nextDate(t.deadline, t.repeat, sod());
  const n = addTask({ name: t.name, mode: modoDe(t), est: t.est, len: t.len, projectId: t.projectId, note: t.note, priority: t.priority, tags: [...t.tags], order: t.order, repeat: t.repeat, deadline,
    reminder: t.reminder ? deadline + (t.reminder - sod(t.deadline)) : 0 });
  subs(t.id).forEach((s, i) => D.subtasks.push({ ...s, id: uid(), taskId: n.id, done: false, order: i }));
  return n;
}
export function delTask(id, comSerie = true) {
  const t = task(id); if (!t) return;
  if (!comSerie && t.repeat && t.deadline) spawnNext(t);
  drop([id]); save();
}
function drop(ids) {
  const s = new Set(ids);
  D.tasks = D.tasks.filter(t => !s.has(t.id));
  for (const k of ['subtasks', 'pomodoros', 'schedules']) D[k] = D[k].filter(x => !s.has(x.taskId));
}
export function delProject(id) {
  const p = D.projects.find(x => x.id === id);
  if (p.kind === 'folder') D.projects.forEach(x => { if (x.parent === id) x.parent = ''; });
  else drop(D.tasks.filter(t => t.projectId === id).map(t => t.id));
  D.projects = D.projects.filter(x => x.id !== id); save();
}
export function delTag(id) { D.tags = D.tags.filter(t => t.id !== id); D.tasks.forEach(t => t.tags = t.tags.filter(x => x !== id)); save(); }
export function addPomo(o) { const p = { id: uid(), taskId: '', end: Date.now(), sec: 0, len: S().work * 60, manual: false, ...o }; D.pomodoros.push(p); save(); return p; }

// Floresta: pontos de sol calculados a partir do que já está registrado.
export const sol = () => Math.floor(D.pomodoros.reduce((a, p) => a + (p.manual ? 0 : 25 * p.sec / 1500), 0)) + D.tasks.filter(t => t.done).length * 5 + D.logins.length * 30;
