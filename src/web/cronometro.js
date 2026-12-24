// Motor do cronômetro. O tempo sai sempre do relógio, nunca da contagem de "tiques".
import { D, S, save, addPomo, lenOf, modoDe, task, aviso } from './nucleo.js';
import * as som from './som.js';
const novo = () => ({ phase: 'work', status: 'idle', mode: S().modoNovo, acc: 0, since: 0, rec: 0, base: 0, reg: '', len: S().work * 60, taskId: '', cycle: 0, seen: 0 });
export const T = () => D.timer || (D.timer = novo());
export const ev = { change: () => { }, late: () => { }, tick: () => { } };
export const elapsed = (now = Date.now()) => { const t = T(); return (t.acc + (t.status === 'running' ? Math.max(0, now - t.since) : 0)) / 1000; };
export const up = () => T().phase === 'work' && T().mode === 'up';
export const shown = () => up() ? elapsed() : Math.max(0, T().len - elapsed());
export const clock = s => { s = up() ? Math.floor(s) : Math.ceil(s); const h = Math.floor(s / 3600), p = n => String(n).padStart(2, '0'); return (h ? h + ':' : '') + p(Math.floor(s / 60) % 60) + ':' + p(s % 60); };
const changed = () => { som.ruido(T().status === 'running' && T().phase === 'work' ? S().noise : 'nenhum'); save(); ev.change(); };

export function refresh() { // preferências ou tarefa mudaram com o relógio parado
  const t = T(); if (t.status !== 'idle') return;
  if (t.phase === 'work') { t.mode = modoDe(task(t.taskId)); t.len = lenOf(task(t.taskId)); }
  else t.len = breakLen() * 60;
}
const breakLen = () => T().cycle > 0 && T().cycle % S().cycle === 0 ? S().long : S().short;
/// O modo da tarefa mudou: troca entre pomodoro e cronômetro mesmo no meio da contagem, sem perder nem repetir tempo.
export function trocaModo() {
  const t = T(), m = modoDe(task(t.taskId)); if (ev.waiting) return;
  if (t.phase === 'work' && t.status !== 'idle' && t.mode !== m) {
    const n = Date.now(); if (t.status === 'running') { t.acc += Math.max(0, n - t.since); t.since = t.seen = n; }
    if (m === 'down') { cheios(n); t.reg = ''; t.base = t.rec; t.acc -= t.rec * 1000; t.rec = 0; } // o que já foi registrado fica guardado em base
    else { t.rec += t.base || 0; t.acc += (t.base || 0) * 1000; t.base = 0; }
    t.mode = m; changed();
  } else refresh();
}
/// O cronômetro vira um registro só, que cresce enquanto a contagem não é pausada e não vale como pomodoro.
function grava(end, sec) {
  const t = T(), id = task(t.taskId) ? t.taskId : '', p = up() && t.reg && D.pomodoros.find(x => x.id === t.reg && x.taskId === id);
  if (p) { p.end = end; p.sec += sec; } else { const n = addPomo({ taskId: id, end, sec, len: t.len, mode: t.mode }); t.reg = up() ? n.id : ''; }
  t.rec += sec;
}
/// No cronômetro, o tempo vai para os registros a cada bloco, sem alarme, para não se perder se o PC desligar.
function cheios(now) {
  const t = T(); let n = 0;
  while (elapsed(now) - t.rec >= t.len) { grava(now - Math.round((elapsed(now) - t.rec - t.len) * 1000), t.len); n++; }
  return n;
}
/// Quanto falta no pomodoro se a pessoa trocar agora.
export const falta = () => { const t = T(); return Math.max(0, t.len - (up() ? (elapsed() - t.rec) % t.len : elapsed())); };
export const corrido = () => elapsed() + (up() ? 0 : T().base || 0);
export function start(taskId) {
  const t = T();
  if (taskId !== undefined && taskId !== t.taskId) {
    // Trocar de tarefa no meio guarda na tarefa anterior o que já foi estudado nela.
    if (t.phase === 'work' && t.status !== 'idle') { bank(); t.status = 'idle'; t.acc = 0; t.rec = 0; t.base = 0; t.reg = ''; }
    t.taskId = taskId;
  }
  if (taskId !== undefined && t.phase === 'break') { t.phase = 'work'; t.status = 'idle'; t.acc = 0; }
  if (t.status === 'running') return changed();
  if (t.status === 'idle') { t.acc = 0; t.rec = 0; t.base = 0; t.reg = ''; refresh(); }
  t.status = 'running'; t.since = t.seen = Date.now(); changed();
}
export function pause() { const t = T(); if (t.status !== 'running') return; const n = Date.now(); t.acc += n - t.since; t.status = 'paused'; t.reg = ''; changed(); }
/// Registra o tempo ainda não registrado. Menos de 1 minuto não conta.
function bank(end = Date.now()) {
  const t = T(), sec = Math.round((up() ? elapsed(end) : Math.min(elapsed(end), t.len)) - t.rec);
  if (sec < 60) return 0;
  grava(end, sec); return sec;
}
function toIdle(phase) { const t = T(); t.phase = phase; t.status = 'idle'; t.acc = 0; t.rec = 0; t.base = 0; t.reg = ''; refresh(); }
export function reset() { toIdle('work'); changed(); }
export function finish(end = Date.now(), natural = false) {
  const t = T();
  if (t.phase === 'break') {
    toIdle('work');
    if (natural) { som.alarme(S().alarmBreak); aviso('A pausa terminou', 'Hora de voltar ao estudo.'); if (S().autoWork) return start(); }
    changed(); return 0;
  }
  const livre = up(), antes = t.rec + (t.base || 0), resto = bank(end), sec = antes + resto; if (resto && !livre) t.cycle++;
  toIdle(S().noBreak || !sec || livre ? 'work' : 'break');
  if (natural) {
    som.alarme(S().alarmWork); aviso('O pomodoro terminou', S().noBreak ? 'Pronto para o próximo.' : 'Hora de fazer uma pausa.');
    if (T().phase === 'break' ? S().autoBreak : S().autoWork) { start(); return sec; }
  }
  changed(); return sec;
}
export function skipBreak() { toIdle('work'); changed(); }
export function forget(id) { const t = T(); if (t.taskId === id) { t.taskId = ''; if (t.phase === 'work') toIdle('work'); changed(); } }

export function resolveLate(contar) {
  const t = T(), fim = t.since + t.len * 1000 - t.acc; ev.waiting = false;
  if (contar) { t.seen = Date.now(); finish(fim); } else reset();
}
let lastSave = 0;
export function tick() {
  const t = T(), now = Date.now(); if (t.status !== 'running' || ev.waiting) return;
  const gap = now - (t.seen || now);
  if (gap > 12e4) { // programa fechado ou PC suspenso
    if (up()) { t.acc += Math.max(0, t.seen - t.since); t.status = 'paused'; t.reg = ''; changed(); return; }
    if (elapsed(now) >= t.len) {
      if (t.phase === 'break') { t.seen = now; toIdle('work'); changed(); return; }
      ev.waiting = true; ev.late(); return;
    }
  }
  t.seen = now;
  if (up()) { if (cheios(now)) ev.change(); } else if (elapsed(now) >= t.len) { finish(t.since + t.len * 1000 - t.acc, true); return; }
  if (now - lastSave > 30e3) { lastSave = now; save(); }
  ev.tick();
}
