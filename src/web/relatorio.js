// Relatórios, calendário, histórico e floresta.
import { D, S, DIA, sod, sow, addDays, MES, MESES, SEM, hm, dur, fmtDay, isoDay, task, proj, tag, pomoCount, focusIn, secIn, inView, sol } from './nucleo.js';
import { esc, ic } from './pecas.js';
export const R = { per: 'semana', off: 0, by: 'projeto', goalOff: 0, tab: false, tper: 'semana', toff: 0, rev: 0 };
export const C = { modo: 'mes', ref: Date.now() };

export function faixa(per, off) {
  const n = new Date();
  if (per === 'dia') { const a = addDays(sod(), off), d = new Date(a); return { a, b: addDays(a, 1), nome: fmtDay(a), partes: Array.from({ length: 24 }, (_, i) => [+new Date(d.getFullYear(), d.getMonth(), d.getDate(), i), +new Date(d.getFullYear(), d.getMonth(), d.getDate(), i + 1), i % 3 ? '' : i + 'h', i + 'h às ' + (i + 1) + 'h']) }; }
  if (per === 'semana') { const a = addDays(sow(), off * 7), f = addDays(a, 6), x = t => new Date(t).getDate() + ' ' + MES[new Date(t).getMonth()]; return { a, b: addDays(a, 7), nome: `${x(a)} a ${x(f)}`, partes: Array.from({ length: 7 }, (_, i) => [addDays(a, i), addDays(a, i + 1), SEM[i], fmtDay(addDays(a, i))]) }; }
  if (per === 'mes') { const d = new Date(n.getFullYear(), n.getMonth() + off, 1), q = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return { a: +d, b: addDays(+d, q), nome: `${MESES[d.getMonth()]} ${d.getFullYear()}`, partes: Array.from({ length: q }, (_, i) => [addDays(+d, i), addDays(+d, i + 1), i % 5 ? '' : i + 1, fmtDay(addDays(+d, i))]) }; }
  const y = n.getFullYear() + off; return { a: +new Date(y, 0, 1), b: +new Date(y + 1, 0, 1), nome: String(y), partes: MES.map((m, i) => [+new Date(y, i, 1), +new Date(y, i + 1, 1), m, MESES[i]]) };
}
export function barras(dados, fmt, cor, un) { // dados: [rótulo curto, nome, valor]
  const max = Math.max(...dados.map(d => d[2]));
  if (!max) return `<div class="semdados">Sem dados neste período</div>`;
  const pas = un === 'h' ? [300, 900, 1800, 3600, 7200, 10800, 18e3, 36e3, 72e3, 18e4, 36e4, 72e4, 36e5] : [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000], p = pas.find(x => x * 4 >= max) || max / 4, n = Math.ceil(max / p), topo = n * p;
  if (R.tab) return `<table class="tab"><tr><th>Período</th><th>Valor</th></tr>${dados.filter(d => d[2]).map(d => `<tr><td>${esc(d[1])}</td><td>${fmt(d[2])}</td></tr>`).join('')}</table>`;
  return `<div class="graf"><div class="eixo">${Array.from({ length: n + 1 }, (_, i) => `<span style="bottom:${i / n * 100}%">${i ? fmt(i * p) : '0'}</span>`).join('')}</div><div class="plot">${Array.from({ length: n + 1 }, (_, i) => `<hr style="bottom:${i / n * 100}%">`).join('')}
  <div class="cols">${dados.map(d => `<div class="col" tabindex="0" aria-label="${esc(d[1])}: ${fmt(d[2])}" data-tip="${esc(d[1])}: ${fmt(d[2])}"><i style="height:${d[2] / topo * 100}%;background:${cor}"></i><b>${d[0]}</b></div>`).join('')}</div></div></div>`;
}
const seg = (act, ops, v) => `<div class="seg">${ops.map(([k, n]) => `<button data-act="${act}" data-v="${k}" aria-pressed="${k === v}">${n}</button>`).join('')}</div>`;
const nav = (act, nome, fim) => `<div class="navp"><button class="ib" data-act="${act}" data-v="-1" aria-label="Anterior">${ic('esquerda', 18)}</button><span>${esc(nome)}</span><button class="ib" data-act="${act}" data-v="1" ${fim ? 'disabled' : ''} aria-label="Próximo">${ic('direita', 18)}</button></div>`;
const PERS = [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']];

function distrib(a, b) {
  const m = new Map(), add = (k, nome, cor, s) => { const e = m.get(k) || { nome, cor, s: 0 }; e.s += s; m.set(k, e); };
  for (const p of D.pomodoros) {
    const s = secIn(p, a, b); if (!s) continue; const t = task(p.taskId), j = t && proj(t.projectId);
    if (R.by === 'projeto') add(j?.id || '', j?.name || 'Sem tarefa', j?.color || '#8b8b93', s);
    else if (R.by === 'tarefa') add(t?.id || '', t?.name || 'Sem tarefa', j?.color || '#8b8b93', s);
    else if (t?.tags.length) t.tags.forEach(g => tag(g) && add(g, tag(g).name, tag(g).color, s)); else add('', 'Sem etiqueta', '#8b8b93', s);
  }
  let l = [...m.values()].sort((x, y) => y.s - x.s); if (l.length > 8) l = [...l.slice(0, 7), { nome: 'Outros', cor: '#8b8b93', s: l.slice(7).reduce((x, y) => x + y.s, 0) }];
  const tot = focusIn(a, b); if (!l.length) return `<div class="semdados">Sem dados neste período</div>`;
  return `<div class="dist">${l.map(e => `<div data-tip="${esc(e.nome)}: ${dur(e.s)}"><span>${esc(e.nome)}</span><em>${dur(e.s)} · ${Math.round(e.s / tot * 100)}%</em><div><i style="width:${e.s / l[0].s * 100}%;background:${e.cor}"></i></div></div>`).join('')}</div>`;
}
export function relatorio() {
  const h = sod(), w = sow(), am = addDays(h, 1), done = (a, b) => D.tasks.filter(t => t.done && t.doneAt >= a && t.doneAt < b).length, pc = (a, b) => { const n = D.pomodoros.filter(p => p.end >= a && p.end < b).reduce((x, p) => x + pomoCount(p), 0); return n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }); };
  const f = faixa(R.per, R.off), g = faixa(R.tper, R.toff), v = f.partes.map(p => [p[2], p[3], focusIn(p[0], p[1])]), tk = g.partes.map(p => [p[2], p[3], done(p[0], p[1])]);
  const ativos = v.filter(x => x[2]), best = Math.max(0, ...v.map(x => x[2]));
  const card = (r, x, c = '') => `<div class="rc ${c}"><b>${x}</b><span>${r}</span></div>`;
  // Registros por hora: uma linha por dia, blocos na posição do relógio.
  const dias = Array.from({ length: 7 }, (_, i) => addDays(h, R.rev * 7 - i));
  const linhas = dias.map(d => `<div class="rl"><span>${esc(fmtDay(d))}</span><div>${D.pomodoros.filter(p => secIn(p, d, addDays(d, 1))).map(p => { const a = Math.max(p.end - p.sec * 1000, d), s = secIn(p, d, addDays(d, 1)), t = task(p.taskId); return `<i style="left:${(a - d) / DIA * 100}%;width:${s / 864}%;background:${proj(t?.projectId)?.color || '#8b8b93'}" data-tip="${hm(a)} a ${hm(p.end)} · ${esc(t?.name || 'Sem tarefa')} · ${dur(s)}"></i>`; }).join('')}</div></div>`).join('');
  const gm = faixa('mes', R.goalOff), meta = S().goal * 3600, gd = gm.partes.map(p => focusIn(p[0], p[1])), foc = gd.filter(x => x > 0).length, ok = gd.filter(x => x >= meta).length;
  return `<div class="rel"><header><h1>Relatório</h1><button class="bt" data-act="rtab" aria-pressed="${R.tab}">${ic(R.tab ? 'grafico' : 'tabela', 18)}${R.tab ? 'Ver gráficos' : 'Ver tabelas'}</button><button class="ib" data-act="fechar" aria-label="Fechar relatório">${ic('x', 24)}</button></header>
  <div class="rcs">${card('Tempo de foco total', dur(focusIn(0, Infinity)))}${card('Foco nesta semana', dur(focusIn(w, addDays(w, 7))))}${card('Foco hoje', dur(focusIn(h, am)))}${card('Pomodoros no total', pc(0, Infinity))}${card('Pomodoros na semana', pc(w, addDays(w, 7)))}${card('Pomodoros hoje', pc(h, am))}${card('Tarefas concluídas', done(0, Infinity), 'az')}${card('Tarefas na semana', done(w, addDays(w, 7)), 'az')}${card('Tarefas hoje', done(h, am), 'az')}</div>
  <section><div class="sc"><h2>Tempo de foco</h2>${nav('rnav', f.nome, R.off >= 0)}${seg('rper', PERS, R.per)}</div>${barras(v, dur, 'var(--red)', 'h')}<p class="sub">${ativos.length ? `Total: ${dur(focusIn(f.a, f.b))}. Melhor: ${dur(best)}. Média dos períodos com foco: ${dur(ativos.reduce((a, x) => a + x[2], 0) / ativos.length)}.` : ''}</p>
  <div class="sc"><h3>Distribuição</h3>${seg('rby', [['projeto', 'Projetos'], ['tarefa', 'Tarefas'], ['tag', 'Etiquetas']], R.by)}</div>${distrib(f.a, f.b)}</section>
  <section><div class="sc"><h2>Registros de pomodoro</h2>${nav('rrev', `${fmtDay(dias[6])} a ${fmtDay(dias[0])}`, R.rev >= 0)}<button class="bt" data-act="novopomo">${ic('mais', 16)}Registrar</button></div><div class="rev"><div class="rl rh"><span></span><div>${[0, 6, 12, 18].map(x => `<em style="left:${x / 24 * 100}%">${x}h</em>`).join('')}</div></div>${linhas}</div></section>
  <div class="duas"><section><div class="sc"><h2>Tarefas concluídas</h2></div><div class="sc">${nav('rtnav', g.nome, R.toff >= 0)}${seg('rtper', PERS.slice(1), R.tper)}</div>${barras(tk, x => String(Math.round(x * 10) / 10), 'var(--blue)', 'n')}</section>
  <section><div class="sc"><h2>Meta diária</h2><button class="bt" data-act="meta">Meta: ${String(S().goal).replace('.', ',')}h</button></div><div class="sc">${nav('rgoal', gm.nome, R.goalOff >= 0)}</div><div class="metas">${SEM.map(s => `<u>${s}</u>`).join('')}${'<span></span>'.repeat(new Date(gm.a).getDay())}${gd.map((x, i) => { const q = Math.min(1, x / meta); return `<span data-tip="${esc(gm.partes[i][3])}: ${dur(x)}" class="${q >= 1 ? 'ok' : ''}"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15"/>${q ? `<circle class="p" cx="18" cy="18" r="15" stroke-dasharray="${q * 94.25} 94.25" transform="rotate(-90 18 18)"/>` : ''}</svg>${i + 1}</span>`; }).join('')}</div><p class="sub">Dias com foco: ${foc}. Metas cumpridas: ${ok}. Taxa: ${foc ? Math.round(ok / foc * 100) : 0}%.</p></section></div></div>`;
}

const chip = t => `<button class="chip ${t.done ? 'ok' : ''}" draggable="${!t.done}" data-drag="${t.id}" data-act="abrir" data-id="${t.id}" style="--c:${proj(t.projectId)?.color}">${esc(t.name)}</button>`;
export function calendario() {
  const r = new Date(C.ref), h = sod(); let nome, corpo;
  if (C.modo === 'mes') {
    nome = `${MESES[r.getMonth()]} ${r.getFullYear()}`; const m1 = +new Date(r.getFullYear(), r.getMonth(), 1), ini = sow(m1), q = Math.ceil((new Date(m1).getDay() + new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate()) / 7);
    corpo = `<div class="cmes"><div class="cs">${SEM.map(s => `<span>${s}</span>`).join('')}</div><div class="cg" style="grid-template-rows:repeat(${q},minmax(104px,1fr))">${Array.from({ length: q * 7 }, (_, i) => { const d = addDays(ini, i), f = addDays(d, 1), l = D.tasks.filter(t => t.deadline >= d && t.deadline < f && t.deadline && inView(t, 'tudo')).sort((a, b) => a.done - b.done), s = focusIn(d, f); return `<div class="cd ${new Date(d).getMonth() !== r.getMonth() ? 'fora' : ''} ${d === h ? 'hoje' : ''}" data-dia="${d}" data-act="caldia"><header><b>${new Date(d).getDate()}</b>${s ? `<em>${dur(s)}</em>` : ''}</header>${l.slice(0, 3).map(chip).join('')}${l.length > 3 ? `<button class="mais" data-act="irdia" data-d="${d}">mais ${l.length - 3}</button>` : ''}</div>`; }).join('')}</div></div>`;
  } else {
    const a = C.modo === 'semana' ? sow(C.ref) : sod(C.ref), n = C.modo === 'semana' ? 7 : 1, ds = Array.from({ length: n }, (_, i) => addDays(a, i));
    nome = n === 1 ? fmtDay(a) : `${new Date(a).getDate()} ${MES[new Date(a).getMonth()]} a ${new Date(addDays(a, 6)).getDate()} ${MES[new Date(addDays(a, 6)).getMonth()]}`;
    const bl = (ini, seg, d, cls, t, tip, attr) => `<button class="bl ${cls}" ${attr} style="top:${(ini - d) / 36e5 * 56}px;height:${Math.max(16, seg / 3600 * 56 - 2)}px;--c:${proj(t?.projectId)?.color || '#8b8b93'}" data-tip="${esc(tip)}">${esc(t?.name || 'Sem tarefa')}</button>`;
    corpo = `<div class="csem" style="--n:${n}"><div class="cst"><span></span>${ds.map(d => `<div class="${d === h ? 'hoje' : ''}" data-dia="${d}"><b>${SEM[new Date(d).getDay()]} ${new Date(d).getDate()}</b>${D.tasks.filter(t => t.deadline && sod(t.deadline) === d && inView(t, 'tudo')).map(chip).join('')}</div>`).join('')}</div>
    <div class="csr" id="horas"><div class="chs">${Array.from({ length: 24 }, (_, i) => `<span>${i ? i + 'h' : ''}</span>`).join('')}</div>${ds.map(d => { const f = addDays(d, 1); return `<div class="cc" data-act="slot" data-d="${d}">${D.schedules.filter(s => s.start >= d && s.start < f && task(s.taskId)).map(s => bl(s.start, s.min * 60, d, 'ag', task(s.taskId), `Agendado ${hm(s.start)} · ${dur(s.min * 60)} · ${task(s.taskId).name}`, `data-act="agenda" data-id="${s.id}"`)).join('')}${D.pomodoros.filter(p => secIn(p, d, f)).map(p => bl(Math.max(d, p.end - p.sec * 1000), secIn(p, d, f), d, 're', task(p.taskId), `Foco ${hm(p.end - p.sec * 1000)} a ${hm(p.end)} · ${task(p.taskId)?.name || 'Sem tarefa'}`, p.taskId ? `data-act="abrir" data-id="${p.taskId}"` : 'data-act="nada"')).join('')}${d === h ? `<hr style="top:${(Date.now() - d) / 36e5 * 56}px">` : ''}</div>`; }).join('')}</div><p class="sub">À esquerda de cada dia, o que foi agendado. À direita, o foco registrado. Clique em um horário para agendar.</p></div>`;
  }
  return `<div class="cal"><div class="sc"><button class="ib" data-act="calnav" data-v="-1" aria-label="Anterior">${ic('esquerda')}</button><h1>${esc(nome)}</h1><button class="ib" data-act="calnav" data-v="1" aria-label="Próximo">${ic('direita')}</button><button class="bt" data-act="calhoje">Hoje</button><span class="esp"></span>${seg('calmodo', [['mes', 'Mês'], ['semana', 'Semana'], ['dia', 'Dia']], C.modo)}</div>${corpo}</div>`;
}

export function historico(lim) {
  const m = new Map(), add = (t, x) => { const d = sod(t); (m.get(d) || m.set(d, []).get(d)).push([t, x]); };
  D.tasks.filter(t => t.done).forEach(t => add(t.doneAt, `<div class="hi"><button class="ck ok" data-act="feita" data-id="${t.id}" aria-label="Marcar como não concluída">${ic('concluido')}</button><button class="hn" data-act="sel" data-id="${t.id}"><s>${esc(t.name)}</s><small>${esc(proj(t.projectId)?.name)}</small></button><time>${hm(t.doneAt)}</time></div>`));
  D.pomodoros.forEach(p => { const t = task(p.taskId); add(p.end, `<div class="hi"><span class="hp">${ic('relogio')}</span><button class="hn" data-act="editpomo" data-id="${p.id}">${esc(t?.name || 'Sem tarefa')}<small>${dur(p.sec)} de foco${p.manual ? ', registro manual' : ''}</small></button><time>${hm(p.end - p.sec * 1000)} a ${hm(p.end)}</time><button class="ib" data-act="delpomo" data-id="${p.id}" aria-label="Excluir pomodoro">${ic('lixo', 18)}</button></div>`); });
  const ds = [...m.keys()].sort((a, b) => b - a); if (!ds.length) return `<div class="vazio">${ic('concluido', 56)}<p>Tarefas concluídas e pomodoros aparecem aqui.</p></div>`;
  return ds.slice(0, lim).map(d => `<h4 class="grupo">${esc(fmtDay(d))}<span>${dur(focusIn(d, addDays(d, 1)))} de foco</span></h4>${m.get(d).sort((a, b) => b[0] - a[0]).map(x => x[1]).join('')}`).join('') + (ds.length > lim ? `<button class="bt centro" data-act="maishist">Mostrar mais dias</button>` : '');
}
export function floresta() {
  const s = sol(), POR = 800, n = Math.floor(s / POR), q = (s % POR) / POR, tam = .25 + q * .75;
  const arv = (x, y, e, c) => `<g transform="translate(${x} ${y}) scale(${e})"><rect x="-3" y="-14" width="6" height="16" rx="2" fill="#7a5a42"/><path d="M0-78-22-40h9L-28-12h56L13-40h9z" fill="${c}"/></g>`;
  const v = ['#3f8f55', '#4fa064', '#2f7a4a', '#5bb072']; let t = '';
  for (let i = 0; i < Math.min(n, 36); i++) { const f = i % 3; t += arv(28 + (i * 47) % 545, 168 + f * 22, .55 + f * .14, v[i % 4]); }
  return `<svg class="flo" viewBox="0 0 600 260" role="img" aria-label="Floresta com ${n} árvores"><rect width="600" height="260" fill="#d6ecf2"/><circle cx="520" cy="50" r="24" fill="#f5c84c"/><path d="M0 150q150-46 300-8t300-12v130H0z" fill="#a9d6a5"/><path d="M0 190q200-30 330 0t270-8v78H0z" fill="#86c183"/>${t}${arv(300, 246, tam * 1.25, '#63b96f')}</svg>
  <p><b>${s.toLocaleString('pt-BR')} g de sol</b>, ${n} ${n === 1 ? 'árvore crescida' : 'árvores crescidas'}. Faltam ${POR - s % POR} g para a próxima.</p><p class="sub">Um pomodoro de 25 minutos rende 25 g, uma tarefa concluída 5 g e cada dia de uso 30 g. Registros manuais de foco não contam.</p>`;
}
