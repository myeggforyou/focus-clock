import * as N from './nucleo.js';
import { S, sod, addDays, dur, hm, fmtDay, task, proj, tag, subs, actual, isoDay, parseDay, CORES } from './nucleo.js';
import { $, $$, esc, ic, disco, pop, item, menu, closePop, escolherData, dialogo, confirmar, cores, opt, brinde } from './pecas.js';
import * as Q from './cronometro.js';
import * as som from './som.js';
import { R, C, relatorio, calendario, historico, floresta } from './relatorio.js';

const U = { view: 'hoje', sel: '', q: '', full: '', feitas: false, hist: 14, novo: null, flut: false, ouvindo: false, foco: false, ajuste: 'pomodoro' };
const PRI = ['Sem prioridade', 'Baixa prioridade', 'Média prioridade', 'Alta prioridade'], PC = ['var(--desc)', '#3b9bd9', '#e3964b', '#e5534b'];
const FUNDOS = { noite: 'Noite', aurora: 'Aurora', mar: 'Mar', floresta: 'Floresta', deserto: 'Deserto', cidade: 'Entardecer', liso: 'Liso' };
const SORT = { custom: 'Personalizado', project: 'Por projeto', priority: 'Por prioridade', deadline: 'Por data limite' };
const num = n => (Math.round(n * 10) / 10).toLocaleString('pt-BR');
const novoRasc = () => {
  const [k, id] = U.view.split(':'), h = sod(), alvo = k === 'p' ? id : k === 'f' ? N.D.projects.find(p => p.parent === id && !p.done)?.id : '';
  const base = { hoje: h, amanha: addDays(h, 1), semana: h, planejado: h }[k];
  return { mode: S().modoNovo, est: 0, len: 0, projectId: alvo || N.defProj().id, deadline: base ?? (k === 'algumdia' || S().defDeadline === 'nenhuma' ? 0 : h), priority: 0, tags: k === 't' ? [id] : [] };
};

// ---------- telas
function lateral() {
  const D = N.D, pend = D.tasks.filter(t => !t.done), linha = (v, nome, icone, cor, { menu: m, filho, arr } = {}) => {
    const l = pend.filter(t => N.inView(t, v)), s = l.reduce((a, t) => a + N.remaining(t), 0), sem = v === 'calendario' || v === 'concluido';
    return `<div class="pi ${filho ? 'filho' : ''} ${U.view === v && !U.q ? 'on' : ''}" data-act="ver" data-v="${v}" role="button" tabindex="0" ${arr ? `draggable="true" data-proj="${arr}"` : ''} ${v[1] === ':' && v[0] !== 't' && v[0] !== 'f' || v === 'hoje' || v === 'amanha' || v === 'algumdia' ? `data-solta="${v}"` : ''}><span class="pic" style="color:${cor}">${icone}</span><span class="pn">${esc(nome)}</span>${sem ? '' : `<span class="pt">${s ? dur(s) : ''}</span><span class="pq">${l.length || ''}</span>`}${m ? `<button class="ib pm" data-act="${m}" data-id="${v.slice(2)}" aria-label="Opções de ${esc(nome)}">${ic('pontos', 18)}</button>` : ''}</div>`;
  };
  const ord = (a, b) => a.order - b.order, ps = D.projects.filter(p => p.kind === 'project' && !p.done).sort(ord), bola = p => linha('p:' + p.id, p.name, '<i class="bola"></i>', p.color, { menu: 'menuproj', filho: !!p.parent, arr: p.id });
  const atras = pend.some(t => N.inView(t, 'atrasada'));
  return `<nav class="lat" style="width:${S().sideW}px"><div class="rola">
    ${N.PRESETS.filter(p => p[0] !== 'atrasada' || atras).map(([k, n, c]) => linha(k, n, ic({ hoje: 'sol' }[k] || k), c)).join('')}<hr>
    ${D.tags.map(t => linha('t:' + t.id, t.name, ic('tag'), t.color, { menu: 'menutag' })).join('')}${D.tags.length ? '<hr>' : ''}
    ${D.projects.filter(p => p.kind === 'folder').sort(ord).map(f => `${linha('f:' + f.id, f.name, `<span data-act="dobra" data-id="${f.id}" class="${f.fechada ? 'fechada' : ''}">${ic('pasta')}</span>`, f.color || '#768390', { menu: 'menupasta' })}${f.fechada ? '' : ps.filter(p => p.parent === f.id).map(bola).join('') || '<p class="dicaf">Arraste projetos para cá em Editar projeto</p>'}`).join('')}
    ${ps.filter(p => !p.parent).map(bola).join('')}</div>
    <footer><button data-act="novoproj">${ic('mais')}Criar projeto</button><span></span><button class="ib" data-act="novatag" data-tip="Nova etiqueta" aria-label="Nova etiqueta">${ic('tag')}</button><button class="ib" data-act="novapasta" data-tip="Nova pasta" aria-label="Nova pasta">${ic('pasta')}</button></footer><div class="alca" id="alca"></div></nav>`;
}
const bolas = (t, s = 13) => { if (N.modoDe(t) === 'up') { const f = N.focoDe(t.id); return f >= 60 ? `<span class="pomos" data-tip="Tempo estudado">${dur(f)}</span>` : ''; } const a = actual(t.id), n = Math.max(t.est, Math.ceil(a - .001)); if (!n) return ''; if (n > 8) return `<span class="pomos">${disco(1, s)}<b>${num(a)}${t.est ? '/' + t.est : ''}</b></span>`; return `<span class="pomos" data-tip="${num(a)} de ${t.est} pomodoros">${Array.from({ length: n }, (_, i) => disco(Math.max(0, Math.min(1, a - i)), s)).join('')}</span>`; };
const prazo = t => t.deadline ? `<span class="${!t.done && t.deadline < sod() ? 'venc' : sod(t.deadline) === sod() ? 'hj' : ''}">${ic('semana', 14)}${esc(fmtDay(t.deadline))}</span>` : '';
function linhaTarefa(t, v) {
  const tm = Q.T(), rod = tm.taskId === t.id && tm.phase === 'work' && tm.status === 'running', sb = subs(t.id), j = proj(t.projectId);
  const info = [N.modoDe(t) === 'up' ? `<span>${ic('cronometro', 14)}Cronômetro</span>` : '', bolas(t), !v.startsWith('p:') && j ? `<span><i class="bola" style="color:${j.color}"></i>${esc(j.name)}</span>` : '', v === 'hoje' || v === 'amanha' ? '' : prazo(t), t.reminder && !t.reminded ? `<span>${ic('sino', 14)}${hm(t.reminder)}</span>` : '', t.repeat ? `<span>${ic('repetir', 14)}</span>` : '', sb.length ? `<span>${ic('passo', 14)}${sb.filter(s => s.done).length}/${sb.length}</span>` : '', t.note ? `<span>${ic('nota', 14)}</span>` : '', ...t.tags.map(tag).filter(Boolean).map(g => `<span class="et" style="--c:${g.color}">${esc(g.name)}</span>`)].filter(Boolean).join('');
  return `<div class="tk ${t.done ? 'feita' : ''} ${U.sel === t.id ? 'on' : ''} ${rod ? 'rod' : ''}" draggable="${!t.done}" data-drag="${t.id}" data-act="sel" data-id="${t.id}"><button class="ck" style="color:${PC[t.priority]}" data-act="feita" data-id="${t.id}" aria-label="${t.done ? 'Marcar como não concluída' : 'Concluir'}: ${esc(t.name)}">${t.done ? ic('concluido', 22) : '<i></i>'}</button>${t.done ? '' : `<button class="go" data-act="${rod ? 'pausar' : 'iniciar'}" data-id="${t.id}" aria-label="${rod ? 'Pausar' : 'Começar foco em'} ${esc(t.name)}">${ic(rod ? 'pausar' : 'tocar', 18)}</button>`}<div class="tn"><button class="nome" data-act="sel" data-id="${t.id}">${esc(t.name)}</button>${info ? `<div class="ti">${info}</div>` : ''}</div>${t.done ? `<time>${esc(fmtDay(t.doneAt))}</time>` : ''}</div>`;
}
function chaveSort() { const [k, id] = U.view.split(':'); return k === 'p' || k === 'f' ? N.D.projects.find(p => p.id === id)?.sort || 'custom' : S()['sort_' + k] || 'custom'; }
function visiveis() { const q = U.q.toLocaleLowerCase('pt-BR'); return N.D.tasks.filter(t => U.q ? t.name.toLocaleLowerCase('pt-BR').includes(q) || t.note.toLocaleLowerCase('pt-BR').includes(q) || subs(t.id).some(s => s.name.toLocaleLowerCase('pt-BR').includes(q)) : N.inView(t, U.view)); }
function principal() {
  const v = U.view, D = N.D;
  if (!U.q && v === 'calendario') return `<main class="meio larga">${calendario()}</main>`;
  if (!U.q && v === 'concluido') return `<main class="meio"><div class="cont"><div class="sc"><h1>Concluído</h1><button class="bt" data-act="novopomo">${ic('mais', 16)}Registrar pomodoro</button></div>${historico(U.hist)}</div></main>`;
  const todas = visiveis(), pend = N.sortTasks(todas.filter(t => !t.done), chaveSort()), h = sod(), am = addDays(h, 1), feitas = todas.filter(t => t.done).sort((a, b) => b.doneAt - a.doneAt);
  const fh = v === 'hoje' ? D.tasks.filter(t => t.done && t.doneAt >= h && t.doneAt < am) : feitas, ids = new Set(todas.map(t => t.id));
  const gasto = v === 'hoje' ? N.focusIn(h, am) : D.pomodoros.reduce((a, p) => ids.has(p.taskId) ? a + p.sec : a, 0), est = pend.reduce((a, t) => a + N.remaining(t), 0);
  const tempo = s => { const m = Math.round(s / 60), a = Math.floor(m / 60); return `${a ? `<b>${a}</b><i>h</i>` : ''}<b>${m % 60}</b><i>min</i>`; };
  const card = (n, x) => `<div><span>${n}</span><p>${x}</p></div>`;
  let lista = '', grupos = new Map();
  if (!U.q && ['semana', 'planejado'].includes(v)) { [...pend].sort((a, b) => sod(a.deadline) - sod(b.deadline)).forEach(t => { const k = t.deadline < h ? 'Atrasadas' : fmtDay(t.deadline); (grupos.get(k) || grupos.set(k, []).get(k)).push(t); }); }
  else if (!U.q && ['tudo', 'f', 't'].includes(v.split(':')[0]) && chaveSort() === 'custom') [...pend].sort((a, b) => proj(a.projectId).order - proj(b.projectId).order).forEach(t => { const k = proj(t.projectId).name; (grupos.get(k) || grupos.set(k, []).get(k)).push(t); });
  if (grupos.size) lista = [...grupos].map(([k, l]) => `<h4 class="grupo">${esc(k)}<span>${l.length}</span></h4>${l.map(t => linhaTarefa(t, v)).join('')}`).join(''); else lista = pend.map(t => linhaTarefa(t, v)).join('');
  const r = U.novo ||= novoRasc(), nome = U.q ? 'Resultados da pesquisa' : N.viewName(v), mostra = S().showDone || U.q;
  return `<main class="meio"><div class="cont"><div class="sc"><h1>${esc(nome)}</h1><button class="ib" data-act="ordenar" data-tip="Ordenar: ${SORT[chaveSort()]}" aria-label="Ordenar tarefas">${ic('ordem')}</button></div>
  ${U.q ? '' : `<div class="stats">${card('Tempo previsto', tempo(est))}${card('Tarefas pendentes', `<b>${pend.length}</b>`)}${card(v === 'hoje' ? 'Foco hoje' : 'Tempo de foco', tempo(gasto))}${card(v === 'hoje' ? 'Concluídas hoje' : 'Tarefas concluídas', `<b>${fh.length}</b>`)}</div>
  ${v === 'atrasada' ? '' : `<form class="nova" data-sub="nova"><span>${ic('mais')}</span><input data-f="nova" name="n" maxlength="300" autocomplete="off" placeholder="Adicionar tarefa em “${esc(nome)}”. Enter para salvar" aria-label="Nova tarefa"><div class="nop"><button type="button" data-act="nmodo" data-tip="Modo de estudo" aria-label="Modo de estudo: ${MODOS[r.mode]}">${ic(MODI[r.mode])}<span>${MODOS[r.mode]}</span></button>${r.mode === 'up' ? '' : `<button type="button" data-act="npomo" class="${r.est ? 'set' : ''}" data-tip="Pomodoros previstos" aria-label="Pomodoros previstos">${ic('relogio')}${r.est || ''}</button>`}<button type="button" data-act="ndata" class="${r.deadline ? 'set' : ''}" data-tip="Data limite" aria-label="Data limite">${ic('semana')}${r.deadline ? esc(fmtDay(r.deadline)) : ''}</button><button type="button" data-act="npri" data-tip="${PRI[r.priority]}" aria-label="Prioridade" style="${r.priority ? 'color:' + PC[r.priority] : ''}">${ic('bandeira')}</button><button type="button" data-act="nproj" data-tip="Projeto" aria-label="Projeto"><i class="bola" style="color:${proj(r.projectId)?.color}"></i><span>${esc(proj(r.projectId)?.name)}</span></button></div></form>`}`}
  <div class="lista">${lista}</div>${!pend.length && !(mostra && feitas.length) ? `<div class="vazio">${ic(U.q ? 'busca' : 'planejado', 56)}<p>${U.q ? 'Nenhuma tarefa encontrada' : 'Nada pendente aqui. Escreva acima para adicionar uma tarefa.'}</p></div>` : ''}
  ${feitas.length && !U.q ? `<button class="tog" data-act="vefeitas">${S().showDone ? 'Ocultar' : 'Exibir'} tarefas concluídas (${feitas.length}) ${ic('abaixo', 16)}</button>` : ''}${mostra ? feitas.slice(0, 100).map(t => linhaTarefa(t, v)).join('') : ''}</div></main>`;
}
const UN = { day: ['dia', 'dias'], week: ['semana', 'semanas'], month: ['mês', 'meses'], year: ['ano', 'anos'] };
const repTxt = r => !r ? 'Não repete' : (r.every === 1 ? { day: 'Todo dia', week: 'Toda semana', month: 'Todo mês', year: 'Todo ano' }[r.unit] : `A cada ${r.every} ${UN[r.unit][1]}`) + (r.unit === 'week' && r.days?.length ? ': ' + r.days.map(d => N.SEM[d]).join(', ') : '');
function detalhe() {
  const t = task(U.sel); if (!t) return '';
  const l = (a, i, n, v, on, cor) => `<button class="dl ${on ? 'on' : ''}" data-act="${a}" data-id="${t.id}"><span style="${cor ? 'color:' + cor : ''}">${ic(i)}</span><b>${n}</b><em>${v}</em></button>`, a = actual(t.id), foco = N.focoDe(t.id), livre = N.modoDe(t) === 'up';
  return `<aside class="det"><div class="rola"><div class="dt"><button class="ck" style="color:${PC[t.priority]}" data-act="feita" data-id="${t.id}" aria-label="Concluir ou reabrir">${t.done ? ic('concluido', 22) : '<i></i>'}</button><textarea rows="1" data-f="nome${t.id}" data-c="nome" maxlength="300" aria-label="Nome da tarefa">${esc(t.name)}</textarea>${t.done ? '' : `<button class="go" data-act="iniciar" data-id="${t.id}" aria-label="Começar foco">${ic('tocar')}</button>`}</div>
  <div class="dtags">${t.tags.map(tag).filter(Boolean).map(g => `<button class="et" style="--c:${g.color}" data-act="dtags">${esc(g.name)}</button>`).join('')}<button class="et add" data-act="dtags">${ic('tag', 14)}Etiquetas</button></div>
  <div class="bloco">${l('dmodo', MODI[N.modoDe(t)], 'Modo de estudo', MODOS[N.modoDe(t)], 1)}${livre ? '' : l('dpomo', 'relogio', 'Pomodoros', `${num(a)}${t.est ? ' de ' + t.est : ''} · ${t.len || S().work}min`, t.est || a)}${foco ? `<p class="linhaf">${dur(foco)} de foco nesta tarefa</p>` : ''}${l('ddata', 'semana', 'Data limite', t.deadline ? esc(fmtDay(t.deadline)) : 'Nenhuma', t.deadline)}${l('dproj', 'planejado', 'Projeto', esc(proj(t.projectId)?.name), 1, proj(t.projectId)?.color)}${l('dpri', 'bandeira', 'Prioridade', PRI[t.priority], t.priority, t.priority ? PC[t.priority] : '')}${l('dlem', 'sino', 'Lembrete', t.reminder ? `${esc(fmtDay(t.reminder))}, ${hm(t.reminder)}` : 'Nenhum', t.reminder)}${l('drep', 'repetir', 'Repetir', repTxt(t.repeat), t.repeat)}</div>
  <div class="bloco">${subs(t.id).map(s => `<div class="sb ${s.done ? 'feita' : ''}"><button class="ck p" data-act="sbok" data-id="${s.id}" aria-label="Concluir etapa">${s.done ? ic('concluido', 18) : '<i></i>'}</button><input data-f="s${s.id}" data-c="sub" data-id="${s.id}" value="${esc(s.name)}" aria-label="Etapa"><button class="ib" data-act="sbdel" data-id="${s.id}" aria-label="Excluir etapa">${ic('x', 16)}</button></div>`).join('')}<form class="sb" data-sub="etapa">${ic('mais', 18)}<input name="n" data-f="ns${t.id}" autocomplete="off" placeholder="Adicionar etapa" aria-label="Nova etapa"></form></div>
  <textarea class="bloco nota" data-f="nota${t.id}" data-c="nota" placeholder="Adicionar nota" aria-label="Nota">${esc(t.note)}</textarea></div>
  <footer><button class="ib" data-act="fdet" aria-label="Fechar detalhes">${ic('direita')}</button><span>${t.done ? 'Concluída' : 'Criada'} ${esc(fmtDay(t.done ? t.doneAt : t.created).toLowerCase())}</span><button class="ib" data-act="registrar" data-tip="${livre ? 'Registrar tempo' : 'Registrar pomodoro'}" aria-label="${livre ? 'Registrar tempo' : 'Registrar pomodoro'}">${ic('ampulheta')}</button><button class="ib" data-act="excluir" data-id="${t.id}" aria-label="Excluir tarefa">${ic('lixo')}</button></footer></aside>`;
}
const anel = (r, w) => { const c = 2 * Math.PI * r; return `<svg viewBox="0 0 ${2 * (r + w)} ${2 * (r + w)}" class="anel"><circle cx="${r + w}" cy="${r + w}" r="${r}" stroke-width="${w}"/><circle class="prog" data-c="${c}" cx="${r + w}" cy="${r + w}" r="${r}" stroke-width="${w}" stroke-dasharray="0 ${c}" transform="rotate(-90 ${r + w} ${r + w})"/></svg>`; };
const alvoNome = () => { const t = Q.T(); return t.phase === 'break' ? 'Pausa' : task(t.taskId)?.name || 'Sem tarefa selecionada'; };
const MODOS = { down: 'Pomodoro', up: 'Cronômetro' }, MODI = { down: 'ampulheta', up: 'cronometro' };
const botoes = () => {
  const t = Q.T(), b = (a, n, i, c = '') => `<button class="acao ${c}" data-act="${a}">${ic(i, 20)}${n}</button>`;
  if (t.phase === 'break') return t.status === 'running' ? b('pularpausa', 'Pular pausa', 'direita', 'v') : b('play', t.status === 'paused' ? 'Continuar' : 'Começar pausa', 'tocar') + b('pularpausa', 'Pular pausa', 'direita', 'v');
  if (t.status === 'idle') return b('play', 'Começar foco', 'tocar');
  return t.status === 'running' ? b('pausar', 'Pausar', 'pausar') : b('play', 'Continuar', 'tocar') + b('encerrar', 'Concluir', 'concluido', 'v') + b('reiniciar', 'Reiniciar', 'parar', 'v');
};
function pilula() {
  const t = Q.T(), run = t.status === 'running';
  return `<div class="pil ${t.phase}"><button class="pdial" data-act="${run ? 'pausar' : 'play'}" aria-label="${run ? 'Pausar' : 'Começar'}">${anel(19, 3)}${ic(run ? 'pausar' : 'tocar', 18)}</button><button class="pinfo" data-act="tela" aria-label="Abrir o cronômetro em tela cheia"><span>${esc(alvoNome())}</span><b class="rel-txt"></b></button>${t.status === 'paused' && t.phase === 'work' ? `<button class="ib" data-act="encerrar" data-tip="Concluir e registrar o tempo" aria-label="Concluir">${ic('concluido')}</button><button class="ib" data-act="reiniciar" data-tip="Reiniciar" aria-label="Reiniciar">${ic('parar')}</button>` : ''}${t.phase === 'break' ? `<button class="ib" data-act="pularpausa" data-tip="Pular pausa" aria-label="Pular pausa">${ic('direita')}</button>` : ''}<button class="ib" data-act="mini" data-tip="Janela flutuante" aria-label="Janela flutuante">${ic('janela')}</button><button class="ib" data-act="tela" data-tip="Tela cheia" aria-label="Tela cheia">${ic('expandir')}</button></div>`;
}
function telaFoco() {
  const t = Q.T(), h = sod(), am = addDays(h, 1), hoje = N.D.tasks.filter(x => !x.done && N.inView(x, 'hoje') && x.id !== t.taskId), ps = N.D.pomodoros.filter(p => p.end >= h).sort((a, b) => b.end - a.end);
  let tr = ''; for (let i = 0; i < 60; i++) tr += `<i style="transform:rotate(${i * 6}deg) translateY(-206px)"></i>`;
  const at = task(t.taskId);
  return `<div class="foco f-${S().bg} ${t.phase}"><div class="ftopo"><button class="ib" data-act="fechar" aria-label="Recolher">${ic('recolher', 24)}</button><span class="esp"></span><button class="ib" data-act="mini" data-tip="Janela flutuante" aria-label="Janela flutuante">${ic('janela', 24)}</button><button class="ib" data-act="cheia" data-tip="Ocupar a tela toda" aria-label="Ocupar a tela toda">${ic('tela', 24)}</button></div>
  <div class="fcorpo"><div class="fmeio"><button class="ftar" data-act="ftarefa">${esc(alvoNome())}${at && t.phase === 'work' ? bolas(at, 15) : ''}${t.phase === 'work' ? ic('abaixo', 18) : ''}</button><div class="dial" aria-hidden="true">${tr}<b class="rel-txt"></b><span>${t.phase === 'break' ? 'Pausa' : `${dur(N.focusIn(h, am))} de foco hoje`}</span></div><div class="acoes">${botoes()}</div>
  <div class="fbar"><button data-act="ruido">${ic('nota_musical', 22)}<span>${som.RUIDOS[S().noise] === 'Nenhum' ? 'Som ambiente' : som.RUIDOS[S().noise]}</span></button><button data-act="fundo">${ic('imagem', 22)}<span>Fundo</span></button></div></div>
  <div class="flado"><section><h3>Hoje</h3><div class="f3"><div><b>${dur(N.focusIn(h, am))}</b>foco</div><div><b>${num(ps.reduce((a, p) => a + N.pomoCount(p), 0))}</b>pomodoros</div><div><b>${N.D.tasks.filter(x => x.done && x.doneAt >= h).length}</b>concluídas</div></div></section><section><h3>Tarefas de hoje</h3>${hoje.slice(0, 12).map(x => `<div class="fl"><button class="ib" data-act="iniciar" data-id="${x.id}" aria-label="Começar ${esc(x.name)}">${ic('tocar', 18)}</button><span>${esc(x.name)}</span>${bolas(x)}</div>`).join('') || '<p>Nenhuma outra tarefa para hoje.</p>'}</section><section><h3>Registros de hoje</h3>${ps.slice(0, 12).map(p => `<div class="fl"><time>${hm(p.end - p.sec * 1000)} a ${hm(p.end)}</time><span>${esc(task(p.taskId)?.name || 'Sem tarefa')}</span><em>${dur(p.sec)}</em></div>`).join('') || '<p>O tempo de foco aparece aqui.</p>'}</section></div></div></div>`;
}

// ---------- desenho
const raiz = $('#app');
function render() {
  const at = document.activeElement, f = at?.dataset?.f, val = f && at.value, a = f && at.selectionStart, b = f && at.selectionEnd, rol = Object.fromEntries(['.lat .rola', '.meio', '.det .rola', '.rel', '#horas'].map(q => [q, $(q)?.scrollTop])), det0 = $('.det')?.dataset.id;
  const cal = $('#horas');
  document.documentElement.dataset.tema = S().theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro') : S().theme;
  raiz.innerHTML = `<header class="topo"><div class="busca">${ic('busca', 18)}<input data-f="busca" data-i="busca" value="${esc(U.q)}" placeholder="Pesquisar" aria-label="Pesquisar tarefas">${U.q ? `<button class="ib" data-act="limpabusca" aria-label="Limpar pesquisa">${ic('x', 16)}</button>` : ''}</div><span class="esp"></span><button class="ib" data-act="floresta" data-tip="Floresta" aria-label="Floresta">${ic('arvore', 24)}</button><button class="ib" data-act="relatorio" data-tip="Relatório" aria-label="Relatório">${ic('grafico', 24)}</button><button class="ib" data-act="ajustes" data-tip="Configurações" aria-label="Configurações">${ic('ajustes', 24)}</button></header>
  <div class="corpo">${lateral()}${principal()}${detalhe()}</div>${U.full ? '' : pilula()}${U.full === 'foco' ? telaFoco() : U.full === 'relatorio' ? relatorio() : ''}`;
  for (const q in rol) if (rol[q] && $(q)) $(q).scrollTop = rol[q];
  if (!cal && $('#horas')) $('#horas').scrollTop = 7 * 56;
  if (f) { const e = $(`[data-f="${CSS.escape(f)}"]`); if (e) { e.focus(); e.value = val; try { e.setSelectionRange(a, b); } catch { } } }
  $$('textarea[rows="1"]').forEach(alt); document.body.dataset.foco = Q.T().status === 'running' && Q.T().phase === 'work' ? '1' : '0';
  miniDesenha(); pinta();
}
const alt = e => { e.style.height = 'auto'; e.style.height = e.scrollHeight + 'px'; };
let ultimo = '';
function pinta() {
  const t = Q.T(), c = Q.clock(Q.shown()), fr = Q.up() ? (Q.elapsed() % 60) / 60 : Math.min(1, Q.elapsed() / t.len);
  for (const d of [document]) {
    d.querySelectorAll('.rel-txt').forEach(e => { if (e.textContent !== c) e.textContent = c; });
    d.querySelectorAll('.prog').forEach(e => e.setAttribute('stroke-dasharray', `${fr * e.dataset.c} ${e.dataset.c}`));
  }
  const n = Math.round(fr * 60) + '|' + ($('.dial') ? 1 : 0); $$('.dial>i').forEach((e, i) => e.classList.toggle('a', i < fr * 60)); ultimo = n;
  document.title = t.status === 'idle' ? 'Foco Estudos' : `${c} · ${alvoNome()}`;
}
// Janela flutuante: quem desenha é a casca nativa. Aqui só vai o estado e voltam os cliques.
function miniDesenha() {
  if (!U.flut) return; const t = Q.T();
  N.api('flutuante', { method: 'POST', body: JSON.stringify({ nome: alvoNome(), fase: t.phase, status: t.status, livre: Q.up(), len: t.len, decorrido: Q.elapsed() }) }).catch(() => { });
}
async function mini() {
  U.flut = !U.flut; if (!U.flut) return N.api('flutuante', { method: 'POST', body: 'null' }).catch(() => { });
  miniDesenha(); if (U.ouvindo) return; U.ouvindo = true;
  while (U.flut) {
    try { const c = await N.api('comandos'); if (c === 'fechar') U.flut = false; else if (c && c !== 'abrir') A[c]?.({}); }
    catch { await new Promise(r => setTimeout(r, 1000)); }
  }
  U.ouvindo = false;
}

// ---------- ações
const muda = (id, o) => { Object.assign(task(id), o); N.save(); Q.refresh(); if (o.mode) Q.trocaModo(); render(); };
const cfg = o => { Object.assign(S(), o); if (o.modoNovo) Q.trocaModo(); Q.refresh(); N.save(); render(); };
const popPri = (a, atual, cb) => menu(a, [3, 2, 1, 0].map(i => item(i, PRI[i], `<span style="color:${PC[i]}">${ic('bandeira')}</span>`, i === atual ? 'on' : '')), v => cb(+v));
const popModo = (a, atual, len, cb, meio) => { // meio: a tarefa está sendo contada, então mostra de onde cada modo continua
  menu(a, [item('down', meio ? `Pomodoro, faltando ${Q.clock(Math.ceil(Q.falta()))}` : `Pomodoro, ${Math.round(len / 60)} min em contagem regressiva`, ic(MODI.down), atual === 'down' ? 'on' : ''), item('up', meio ? `Cronômetro, seguindo de ${Q.clock(Math.floor(Q.corrido()))}` : 'Cronômetro, a partir de 00:00', ic(MODI.up), atual === 'up' ? 'on' : '')], cb).querySelector('.on')?.focus();
};
const popProj = (a, atual, cb) => menu(a, N.D.projects.filter(p => p.kind === 'project' && !p.done).sort((x, y) => x.order - y.order).map(p => item(p.id, p.name, `<i class="bola" style="color:${p.color}"></i>`, p.id === atual ? 'on' : '')), cb);
function popPomo(a, est, len, cb) {
  let e = est, l = len || S().work;
  pop(a, () => `<div class="ppom"><p>Pomodoros previstos</p><div class="pq8">${Array.from({ length: 8 }, (_, i) => `<button data-v="e${i + 1}" aria-label="${i + 1}">${disco(i < e ? 1 : 0, 22)}</button>`).join('')}</div><div class="step"><button data-v="-e" aria-label="Menos">${ic('menos', 16)}</button><b>${e}</b><button data-v="+e" aria-label="Mais">${ic('mais', 16)}</button></div><p>Duração de cada um</p><div class="step"><button data-v="-l" aria-label="Menos">${ic('menos', 16)}</button><b>${l} min</b><button data-v="+l" aria-label="Mais">${ic('mais', 16)}</button></div><p class="sub">Total previsto: ${dur(e * l * 60)}</p></div>`,
    v => { if (v[0] === 'e') e = +v.slice(1) === e ? 0 : +v.slice(1); else if (v === '-e') e = Math.max(0, e - 1); else if (v === '+e') e = Math.min(99, e + 1); else if (v === '-l') l = Math.max(1, l > 5 ? l - 5 : l - 1); else l = Math.min(180, l < 5 ? l + 1 : l + 5); cb(e, l === S().work ? 0 : l); return true; }, 'larga');
}
const pastaOpts = s => opt('', 'Nenhuma', s) + N.D.projects.filter(p => p.kind === 'folder').map(f => opt(f.id, f.name, s)).join('');
const selModo = (n = 'Modo de estudo') => `<label>${n}<select name="modo">${Object.entries(MODOS).map(([k, v]) => opt(k, v, S().modoNovo)).join('')}</select></label>`;
const temNome = d => d.name.trim() ? '' : 'Escreva um nome.';
async function editProj(id) {
  const p = N.D.projects.find(x => x.id === id), r = await dialogo({ titulo: p ? 'Editar projeto' : 'Criar projeto', valida: temNome, corpo: `<label>Nome<input name="name" autofocus maxlength="80" value="${esc(p?.name)}"></label><div class="rot">Cor</div>${cores(p?.color || CORES[N.D.projects.length % CORES.length])}<label>Pasta<select name="parent">${pastaOpts(p?.parent || '')}</select></label>`, botoes: [['nao', 'Cancelar'], ['ok', p ? 'Salvar' : 'Criar', 'pri']] });
  if (!r) return; const o = { name: r.d.name.trim(), color: r.d.color, parent: r.d.parent };
  if (p) Object.assign(p, o); else { const n = { id: N.uid(), kind: 'project', order: Math.max(0, ...N.D.projects.map(x => x.order)) + 1, sort: 'custom', isDefault: false, done: false, ...o }; N.D.projects.push(n); ir('p:' + n.id); }
  N.save(); render();
}
async function editSimples(tipo, id) {
  const tg = tipo === 'tag', p = tg ? tag(id) : N.D.projects.find(x => x.id === id), r = await dialogo({ titulo: `${p ? 'Editar' : tg ? 'Nova' : 'Nova'} ${tg ? 'etiqueta' : 'pasta'}`, valida: temNome, corpo: `<label>Nome<input name="name" autofocus maxlength="60" value="${esc(p?.name)}"></label><div class="rot">Cor</div>${cores(p?.color || CORES[(tg ? N.D.tags.length : 10) % CORES.length])}`, botoes: [['nao', 'Cancelar'], ['ok', p ? 'Salvar' : 'Criar', 'pri']] });
  if (!r) return null; const o = { name: r.d.name.trim(), color: r.d.color }; let n = p;
  if (p) Object.assign(p, o); else if (tg) N.D.tags.push(n = { id: N.uid(), ...o }); else N.D.projects.push(n = { id: N.uid(), kind: 'folder', order: Math.max(0, ...N.D.projects.map(x => x.order)) + 1, ...o });
  N.save(); render(); return n;
}
async function pomoManual(taskId = '', p) {
  const len = p ? Math.round(p.sec / 60) : task(taskId)?.len || S().work, ini = p ? p.end - p.sec * 1000 : Date.now() - len * 6e4, l = N.D.tasks.filter(t => !t.done || t.id === (p?.taskId ?? taskId)).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const r = await dialogo({ titulo: p ? (p.mode === 'up' ? 'Editar registro' : 'Editar pomodoro') : taskId && N.modoDe(task(taskId)) === 'up' ? 'Registrar tempo' : 'Registrar pomodoro', corpo: `<label>Tarefa<select name="t">${opt('', 'Sem tarefa', p?.taskId ?? taskId)}${l.map(t => opt(t.id, t.name, p?.taskId ?? taskId)).join('')}</select></label><div class="lado"><label>Dia<input type="date" name="d" required value="${isoDay(ini)}"></label><label>Início<input type="time" name="h" required value="${hm(ini)}"></label><label>Minutos<input type="number" name="m" min="1" max="600" required value="${len}"></label></div>`, valida: d => { const f = parseDay(d.d) + hms(d.h) + d.m * 6e4; return f > Date.now() + 6e4 ? 'O registro terminaria no futuro. Ajuste o início ou a duração.' : ''; }, botoes: [['nao', 'Cancelar'], ['ok', 'Salvar', 'pri']] });
  if (!r) return; const sec = r.d.m * 60, o = { taskId: r.d.t, end: parseDay(r.d.d) + hms(r.d.h) + sec * 1000, sec };
  if (p) { if (Math.abs(p.end - o.end) < 6e4) o.end = p.end; Object.assign(p, o); N.save(); } else N.addPomo({ ...o, manual: true, mode: r.d.t ? N.modoDe(task(r.d.t)) : 'down', len: Math.max(60, N.lenOf(task(r.d.t))) }); render();
}
const hms = s => { const [h, m] = s.split(':'); return (h * 60 + +m) * 6e4; };
async function agendar(s, ini, taskId = '') {
  const r = await dialogo({ titulo: s ? 'Editar agendamento' : 'Agendar foco', corpo: `<label>Tarefa<select name="t">${s ? '' : opt('', 'Criar tarefa nova', taskId)}${N.D.tasks.filter(t => !t.done || t.id === s?.taskId).map(t => opt(t.id, t.name, s?.taskId ?? taskId)).join('')}</select></label>${s ? '' : `<label>Nome da tarefa nova<input name="name" autofocus maxlength="300"></label>${selModo('Modo da tarefa nova')}`}<div class="lado"><label>Dia<input type="date" name="d" required value="${isoDay(s?.start ?? ini)}"></label><label>Início<input type="time" name="h" required value="${hm(s?.start ?? ini)}"></label><label>Minutos<input type="number" name="m" min="5" max="720" required value="${s?.min ?? 60}"></label></div>`, valida: d => s || d.t || d.name.trim() ? '' : 'Escolha uma tarefa ou escreva o nome de uma nova.', botoes: [['nao', 'Cancelar'], ...(s ? [['del', 'Remover']] : []), ['ok', 'Salvar', 'pri']] });
  if (!r) return; if (r.v === 'del') { N.D.schedules = N.D.schedules.filter(x => x !== s); N.save(); return render(); }
  const start = parseDay(r.d.d) + hms(r.d.h), o = { start, min: +r.d.m, taskId: r.d.t || N.addTask({ name: r.d.name.trim(), deadline: parseDay(r.d.d), mode: r.d.modo }).id };
  if (s) Object.assign(s, o); else N.D.schedules.push({ id: N.uid(), ...o }); N.save(); render();
}
function ir(v) { U.view = v; U.q = ''; U.novo = null; U.sel = ''; U.hist = 14; }
function concluir(id) {
  const t = task(id), d = !t.done; if (d && Q.T().taskId === id && Q.T().phase === 'work' && Q.T().status !== 'idle') Q.finish();
  if (d && Q.T().taskId === id) { Q.T().taskId = ''; Q.refresh(); }
  const rep = t.repeat, n = N.complete(id, d); if (d && S().doneSound) som.concluida(); if (d && U.sel === id) U.sel = '';
  render(); if (d) brinde(n ? `Concluída. Próxima: ${fmtDay(n.deadline).toLowerCase()}` : 'Tarefa concluída', () => { if (n) { N.delTask(n.id); t.repeat = rep; } N.complete(id, false); render(); });
}
async function excluir(id) {
  const t = task(id); if (!t) return; const foco = N.D.pomodoros.some(p => p.taskId === id), txt = foco ? 'As etapas e o tempo de foco registrado nesta tarefa também serão excluídos.' : 'A tarefa e suas etapas serão excluídas.';
  let serie = true;
  if (t.repeat && t.deadline) { const r = await dialogo({ titulo: `Excluir "${t.name}"?`, corpo: `<p>${txt} Esta tarefa se repete.</p>`, botoes: [['nao', 'Cancelar'], ['uma', 'Só esta'], ['todas', 'Esta e as próximas', 'perigo']] }); if (!r) return; serie = r.v === 'todas'; }
  else if (!await confirmar(`Excluir "${t.name}"?`, txt, 'Excluir')) return;
  Q.forget(id); N.delTask(id, serie); if (U.sel === id) U.sel = ''; render();
}
function ctxTarefa(a, id) {
  const t = task(id); if (t.done) return menu(a, [item('ab', 'Marcar como não concluída', ic('concluido')), item('del', 'Excluir', ic('lixo'))], v => v === 'ab' ? concluir(id) : excluir(id));
  const h = sod();
  menu(a, [item('go', 'Começar foco', ic('tocar')), '<hr>', item('d0', 'Hoje', ic('sol')), item('d1', 'Amanhã', ic('amanha')), item('d7', 'Próxima semana', ic('semana')), item('dx', 'Sem data', ic('algumdia')), '<hr>', item('p', 'Mover para projeto', ic('planejado')), item('pri', 'Prioridade', ic('bandeira')), item('ag', 'Agendar horário', ic('calendario')), item('del', 'Excluir', ic('lixo'))], v => {
    if (v === 'go') Q.start(id); else if (v === 'p') popProj(a, t.projectId, x => muda(id, { projectId: x })); else if (v === 'pri') popPri(a, t.priority, x => muda(id, { priority: x })); else if (v === 'del') excluir(id);
    else if (v === 'ag') agendar(null, Math.ceil(Date.now() / 18e5) * 18e5, id); else novaData(id, v === 'dx' ? 0 : addDays(h, +v[1]));
  });
}
const novaData = (id, d) => { const t = task(id), o = { deadline: d }; if (t.reminder && d && t.deadline) { o.reminder = d + (t.reminder - sod(t.deadline)); o.reminded = o.reminder < Date.now(); } if (!d) o.repeat = null; else if (t.repeat) o.repeat = { ...t.repeat, day: new Date(d).getDate() }; muda(id, o); };
async function repetir(id) {
  const t = task(id), r0 = t.repeat, r = await dialogo({ titulo: 'Repetir', corpo: `<div class="lado"><label>A cada<input type="number" name="n" min="1" max="99" required value="${r0?.every || 1}"></label><label>Período<select name="u">${Object.entries(UN).map(([k, v]) => opt(k, v[1], r0?.unit || 'day')).join('')}</select></label></div><div class="rot">Dias da semana (só para semanas)</div><div class="dsem">${N.SEM.map((s, i) => `<label><input type="checkbox" name="s${i}" ${r0?.days?.includes(i) ? 'checked' : ''}><span>${s}</span></label>`).join('')}</div>`, botoes: [['nao', 'Cancelar'], ...(r0 ? [['tirar', 'Não repetir']] : []), ['ok', 'Salvar', 'pri']] });
  if (!r) return; if (r.v === 'tirar') return muda(id, { repeat: null });
  const deadline = t.deadline || sod(); let days = r.d.u === 'week' ? [0, 1, 2, 3, 4, 5, 6].filter(i => r.d['s' + i]) : []; if (r.d.u === 'week' && !days.length) days = [new Date(deadline).getDay()];
  muda(id, { deadline, repeat: { unit: r.d.u, every: +r.d.n, days, day: new Date(deadline).getDate() } });
}
async function lembrar(id) {
  const t = task(id), b = t.reminder || (t.deadline || sod()) + 9 * 36e5, r = await dialogo({ titulo: 'Lembrete', corpo: `<div class="lado"><label>Dia<input type="date" name="d" required value="${isoDay(b)}"></label><label>Hora<input type="time" name="h" required value="${hm(b)}"></label></div><p class="sub">O aviso aparece enquanto o programa estiver aberto.</p>`, botoes: [['nao', 'Cancelar'], ...(t.reminder ? [['tirar', 'Remover']] : []), ['ok', 'Salvar', 'pri']], valida: d => parseDay(d.d) + hms(d.h) <= Date.now() ? 'Escolha um horário futuro.' : '' });
  if (r) muda(id, r.v === 'tirar' ? { reminder: 0 } : { reminder: parseDay(r.d.d) + hms(r.d.h), reminded: false });
}
function etiquetas(a, id) {
  if (!N.D.tags.length) return editSimples('tag').then(n => { if (n) muda(id, { tags: [...task(id).tags, n.id] }); });
  pop(a, () => N.D.tags.map(g => item(g.id, g.name, `<span style="color:${g.color}">${ic('tag')}</span>`, task(id).tags.includes(g.id) ? 'on' : '')).join('') + '<hr>' + item('+', 'Nova etiqueta', ic('mais')), v => {
    if (v === '+') { closePop(); editSimples('tag').then(n => { if (n) muda(id, { tags: [...task(id).tags, n.id] }); }); return; }
    const l = task(id).tags; muda(id, { tags: l.includes(v) ? l.filter(x => x !== v) : [...l, v] }); return true;
  }, 'menu');
}
async function menuProj(a, id, tipo) {
  const p = N.D.projects.find(x => x.id === id);
  menu(a, [item('ed', 'Editar', ic('nota')), ...(tipo === 'p' && !p.isDefault ? [item('ok', 'Concluir projeto', ic('concluido'))] : []), ...(p?.isDefault ? [] : [item('del', 'Excluir', ic('lixo'))])], async v => {
    if (v === 'ed') return tipo === 'p' ? editProj(id) : editSimples(tipo, id);
    if (v === 'ok') { p.done = true; if (U.view === 'p:' + id) ir('hoje'); N.save(); render(); return brinde('Projeto concluído. Ele fica em Configurações, Projetos.', () => { p.done = false; N.save(); render(); }); }
    const nome = tipo === 't' ? tag(id).name : p.name;
    if (await confirmar(`Excluir "${nome}"?`, { p: 'Todas as tarefas e o tempo de foco deste projeto serão excluídos e sairão dos relatórios.', f: 'Os projetos dentro dela serão mantidos, fora da pasta.', t: 'As tarefas serão mantidas, sem esta etiqueta.' }[tipo], 'Excluir')) { if (U.view.endsWith(id)) ir('hoje'); tipo === 't' ? N.delTag(id) : N.delProject(id); if (!task(U.sel)) U.sel = ''; if (Q.T().taskId && !task(Q.T().taskId)) Q.forget(Q.T().taskId); render(); }
  });
}

// ---------- configurações
const ABAS = [['pomodoro', 'Timer Pomodoro', 'relogio'], ['sons', 'Sons', 'nota_musical'], ['aparencia', 'Aparência', 'lua'], ['geral', 'Geral', 'ajustes'], ['projetos', 'Projetos', 'planejado'], ['dados', 'Dados', 'dados'], ['sobre', 'Sobre', 'info']];
function ajustes() {
  $('#aj')?.remove(); const el = document.createElement('div'); el.id = 'aj'; el.className = 'fundo'; $('#camadas').append(el);
  const s = S(), sel = (k, n, ops) => `<label class="cf"><span>${n}</span><select data-k="${k}">${ops.map(([v, l]) => opt(v, l, s[k])).join('')}</select></label>`, sw = (k, n) => `<label class="cf"><span>${n}</span><input type="checkbox" class="sw" data-k="${k}" ${s[k] ? 'checked' : ''}></label>`, nu = (k, n, a, b, u) => `<label class="cf"><span>${n}</span><span><input type="number" data-k="${k}" min="${a}" max="${b}" value="${s[k]}"> ${u}</span></label>`, vol = (k, n) => `<label class="cf"><span>${n}</span><input type="range" data-k="${k}" min="0" max="100" value="${s[k]}"></label>`;
  const T = {
    pomodoro: () => nu('work', 'Duração do pomodoro', 1, 180, 'min') + nu('short', 'Pausa curta', 1, 60, 'min') + nu('long', 'Pausa longa', 1, 120, 'min') + nu('cycle', 'Pomodoros até a pausa longa', 1, 20, '') + '<hr>' + sw('autoWork', 'Iniciar o próximo pomodoro automaticamente') + sw('autoBreak', 'Iniciar a pausa automaticamente') + sw('noBreak', 'Desabilitar pausas') + '<hr>' + sel('modoNovo', 'Modo das tarefas novas', [['down', 'Pomodoro, contagem regressiva'], ['up', 'Cronômetro, a partir de 00:00']]) + '<p class="sub">Cada tarefa tem o seu modo, que você escolhe ao criar e muda nos detalhes dela. O cronômetro não toca alarme nem inicia pausas.</p>',
    sons: () => sel('alarmWork', 'Fim do pomodoro', Object.entries(som.ALARMES)) + sel('alarmBreak', 'Fim da pausa', Object.entries(som.ALARMES)) + vol('volAlarm', 'Volume do alarme') + '<hr>' + sel('noise', 'Som ambiente', Object.entries(som.RUIDOS)) + vol('volNoise', 'Volume do ambiente') + '<hr>' + sw('doneSound', 'Tocar som ao concluir tarefa') + '<p class="sub">Ao escolher um som, você ouve uma amostra.</p>',
    aparencia: () => sel('theme', 'Tema', [['auto', 'Automático, igual ao Windows'], ['claro', 'Claro'], ['escuro', 'Escuro']]) + `<div class="rot">Fundo do cronômetro</div><div class="fundos">${Object.entries(FUNDOS).map(([k, n]) => `<button class="f-${k}" data-bg="${k}" aria-pressed="${s.bg === k}"><span>${n}</span></button>`).join('')}</div>`,
    geral: () => sw('newOnTop', 'Adicionar novas tarefas no topo') + sel('defDeadline', 'Data limite padrão', [['hoje', 'Hoje'], ['nenhuma', 'Sem data']]) + sw('notify', 'Mostrar avisos do Windows') + nu('goal', 'Meta diária de foco', .5, 16, 'h'),
    projetos: () => N.D.projects.filter(p => p.kind === 'project').sort((a, b) => a.done - b.done || a.order - b.order).map(p => `<div class="cf"><span class="${p.done ? 'risc' : ''}"><i class="bola" style="color:${p.color}"></i>${esc(p.name)}</span>${p.isDefault ? '<em>Padrão</em>' : `<button class="bt" data-pj="${p.id}">${p.done ? 'Reativar' : 'Concluir'}</button>`}</div>`).join(''),
    dados: () => `<p>Tudo fica só neste computador, na pasta <b>dados</b> do programa. Uma cópia é guardada por dia de uso, com as 14 mais recentes mantidas.</p><div class="cf"><span>Salvar uma cópia em arquivo</span><button class="bt" data-x="exp">Exportar</button></div><div class="cf"><span>Substituir os dados por uma cópia</span><button class="bt" data-x="imp">Importar</button></div>`,
    sobre: () => `<div class="sobre"><img src="logo.svg" width="64" height="64" alt=""><h3>Foco Estudos</h3><p>Versão 1.0. Programa pessoal e independente, inspirado no funcionamento do Focus To-Do, sem ligação com a Super Element.</p><p><b>Atalhos:</b> Espaço começa ou pausa o cronômetro, N cria tarefa, F abre o cronômetro, / pesquisa e Esc fecha.</p></div>`
  };
  const des = () => {
    el.innerHTML = `<div class="aj" role="dialog" aria-modal="true" aria-label="Configurações"><nav>${ABAS.map(([k, n, i]) => `<button data-aba="${k}" aria-current="${U.ajuste === k}">${ic(i)}${n}</button>`).join('')}</nav><div class="ajc"><header><h2>${ABAS.find(a => a[0] === U.ajuste)[1]}</h2><button class="ib" data-x="fim" aria-label="Fechar configurações">${ic('x')}</button></header><div class="rola">${T[U.ajuste]()}</div></div></div>`;
  };
  const fim = () => { el.remove(); render(); }; des(); $('[aria-current=true]', el).focus();
  el.addEventListener('mousedown', e => { if (e.target === el) fim(); });
  el.fecha = fim;
  el.addEventListener('input', e => { if (e.target.type !== 'range') return; s[e.target.dataset.k] = +e.target.value; som.volumeRuido(); N.save(); });
  el.addEventListener('change', e => {
    const i = e.target, k = i.dataset.k; if (!k) return; let v = i.type === 'checkbox' ? i.checked : i.value;
    if (i.type === 'number') { v = Math.min(+i.max, Math.max(+i.min, +i.value || +i.min)); if (k !== 'goal') v = Math.round(v); i.value = v; } if (i.type === 'range') { v = +v; if (k === 'volAlarm') som.alarme(s.alarmWork); }
    cfg({ [k]: v }); if (k.startsWith('alarm')) som.alarme(v); if (k === 'noise') document.body.dataset.foco === '1' ? som.ruido(v) : som.provar(v);
  });
  el.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.aba) { U.ajuste = d.aba; des(); $('[aria-current=true]', el).focus(); } else if (d.bg) { cfg({ bg: d.bg }); des(); } else if (d.x === 'fim') fim();
    else if (d.pj) { const p = proj(d.pj); p.done = !p.done; if (p.done && U.view === 'p:' + p.id) ir('hoje'); N.save(); render(); des(); }
    else if (d.x === 'exp') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(N.D, null, 1)], { type: 'application/json' })); a.download = `foco-estudos-${isoDay(Date.now())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    else if (d.x === 'imp') { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { let j; try { j = JSON.parse(await i.files[0].text()); } catch { } if (!Array.isArray(j?.tasks) || !Array.isArray(j?.projects) || !Array.isArray(j?.pomodoros)) return brinde('Esse arquivo não é uma cópia do Foco Estudos.'); if (await confirmar('Substituir todos os dados?', `A cópia tem ${j.tasks.length} tarefas e ${j.pomodoros.length} pomodoros. O que está no programa agora será trocado por ela.`, 'Substituir')) { N.adopt(j); som.ruido('nenhum'); if (N.D.timer) N.D.timer.status = 'idle'; ir('hoje'); N.save(); fim(); brinde('Dados importados'); } }; i.click(); }
  });
}

// ---------- mapa de ações
const A = {
  ver: d => { ir(d.v); render(); }, dobra: d => { const f = N.D.projects.find(p => p.id === d.id); f.fechada = !f.fechada; N.save(); render(); },
  novoproj: () => editProj(), novatag: () => editSimples('tag'), novapasta: () => editSimples('pasta'),
  menuproj: (d, e) => menuProj(e, d.id, 'p'), menutag: (d, e) => menuProj(e, d.id, 't'), menupasta: (d, e) => menuProj(e, d.id, 'f'),
  sel: d => { U.sel = U.sel === d.id ? '' : d.id; render(); }, abrir: d => { U.sel = d.id; render(); }, fdet: () => { U.sel = ''; render(); }, nada: () => { },
  feita: d => concluir(d.id), excluir: d => excluir(d.id), vefeitas: () => cfg({ showDone: !S().showDone }), maishist: () => { U.hist += 30; render(); }, limpabusca: () => { U.q = ''; $('[data-f=busca]').value = ''; render(); },
  ordenar: (d, e) => menu(e, Object.entries(SORT).map(([k, n]) => item(k, n, '', chaveSort() === k ? 'on' : '')), v => { const [k, id] = U.view.split(':'); if (k === 'p' || k === 'f') { N.D.projects.find(p => p.id === id).sort = v; N.save(); render(); } else cfg({ ['sort_' + k]: v }); }),
  npomo: (d, e) => popPomo(e, U.novo.est, U.novo.len, (est, len) => { Object.assign(U.novo, { est, len }); render(); }), ndata: (d, e) => escolherData(e, U.novo.deadline, v => { U.novo.deadline = v; render(); $('[data-f=nova]').focus(); }),
  npri: (d, e) => popPri(e, U.novo.priority, v => { U.novo.priority = v; render(); $('[data-f=nova]').focus(); }), nproj: (d, e) => popProj(e, U.novo.projectId, v => { U.novo.projectId = v; render(); $('[data-f=nova]').focus(); }),
  dpomo: (d, e) => popPomo(e, task(d.id).est, task(d.id).len, (est, len) => muda(d.id, { est, len })), ddata: (d, e) => escolherData(e, task(d.id).deadline, v => novaData(d.id, v)), dproj: (d, e) => popProj(e, task(d.id).projectId, v => muda(d.id, { projectId: v })), dpri: (d, e) => popPri(e, task(d.id).priority, v => muda(d.id, { priority: v })),
  dlem: d => lembrar(d.id), drep: d => repetir(d.id), dtags: (d, e) => etiquetas(e, U.sel), registrar: () => pomoManual(U.sel),
  sbok: d => { const s = N.D.subtasks.find(x => x.id === d.id); s.done = !s.done; N.save(); render(); }, sbdel: d => { N.D.subtasks = N.D.subtasks.filter(x => x.id !== d.id); N.save(); render(); },
  iniciar: d => Q.start(d.id), play: () => Q.start(), pausar: () => Q.pause(), pularpausa: () => Q.skipBreak(),
  encerrar: () => { const s = Q.finish(); brinde(s ? `${dur(s)} de foco registrados` : 'Menos de 1 minuto de foco não é registrado'); },
  reiniciar: async () => { if (Q.elapsed() < 60 || await confirmar('Reiniciar a contagem?', `Os ${dur(Q.elapsed() - Q.T().rec)} já estudados não serão registrados. Para guardar esse tempo, use Concluir.`, 'Reiniciar')) Q.reset(); },
  tela: () => { U.full = 'foco'; render(); }, fechar: () => { if (document.fullscreenElement) document.exitFullscreen(); U.full = ''; render(); }, cheia: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(), mini,
  ftarefa: (d, e) => { if (Q.T().phase === 'break') return; const l = N.D.tasks.filter(t => !t.done), h = l.filter(t => N.inView(t, 'hoje')), o = l.filter(t => !h.includes(t)); menu(e, [item('', 'Sem tarefa'), ...[...h, ...o].slice(0, 40).map(t => item(t.id, t.name, `<i class="bola" style="color:${proj(t.projectId)?.color}"></i>`, Q.T().taskId === t.id ? 'on' : ''))], v => { const t = Q.T(); if (t.status === 'idle') { t.taskId = v; Q.refresh(); N.save(); render(); } else Q.start(v); }); },
  ruido: (d, e) => pop(e, () => Object.entries(som.RUIDOS).map(([k, n]) => item(k, n, '', S().noise === k ? 'on' : '')).join('') + `<hr><label class="volp">Volume<input type="range" min="0" max="100" value="${S().volNoise}" data-ch="vol"></label>`, (v, el) => { if (v === 'vol') { S().volNoise = +el.value; som.volumeRuido(); N.save(); return true; } cfg({ noise: v }); document.body.dataset.foco === '1' ? som.ruido(v) : som.provar(v); return true; }, 'menu'),
  nmodo: (d, e) => popModo(e, U.novo.mode, U.novo.len || S().work * 60, v => { U.novo.mode = v; render(); $('[data-f=nova]').focus(); }),
  dmodo: (d, e) => { const t = Q.T(); popModo(e, N.modoDe(task(d.id)), N.lenOf(task(d.id)), v => muda(d.id, { mode: v }), t.taskId === d.id && t.phase === 'work' && t.status !== 'idle'); },
  fundo: (d, e) => menu(e, Object.entries(FUNDOS).map(([k, n]) => item(k, n, `<i class="amostra f-${k}"></i>`, S().bg === k ? 'on' : '')), v => cfg({ bg: v })),
  relatorio: () => { U.full = 'relatorio'; render(); }, ajustes, floresta: () => dialogo({ titulo: 'Floresta', cls: 'larga', corpo: floresta(), botoes: [['nao', 'Fechar']] }),
  rtab: () => { R.tab = !R.tab; render(); }, rper: d => { R.per = d.v; R.off = 0; render(); }, rby: d => { R.by = d.v; render(); }, rnav: d => { R.off += +d.v; render(); }, rtper: d => { R.tper = d.v; R.toff = 0; render(); }, rtnav: d => { R.toff += +d.v; render(); }, rrev: d => { R.rev += +d.v; render(); }, rgoal: d => { R.goalOff += +d.v; render(); },
  meta: async () => { const r = await dialogo({ titulo: 'Meta diária de foco', corpo: `<label>Horas por dia<input type="number" name="g" min="0.5" max="16" step="0.5" required value="${S().goal}"></label>`, botoes: [['nao', 'Cancelar'], ['ok', 'Salvar', 'pri']] }); if (r) cfg({ goal: +r.d.g }); },
  novopomo: () => pomoManual(), editpomo: d => { const p = N.D.pomodoros.find(x => x.id === d.id); pomoManual(p.taskId, p); }, delpomo: async d => { if (await confirmar('Excluir este registro?', 'O tempo dele sai dos relatórios.', 'Excluir')) { N.D.pomodoros = N.D.pomodoros.filter(p => p.id !== d.id); N.save(); render(); } },
  calmodo: d => { C.modo = d.v; render(); }, calhoje: () => { C.ref = Date.now(); render(); }, calnav: d => { const r = new Date(C.ref); C.ref = C.modo === 'mes' ? +new Date(r.getFullYear(), r.getMonth() + +d.v, 1) : addDays(C.ref, C.modo === 'semana' ? 7 * d.v : +d.v); render(); }, irdia: d => { C.modo = 'dia'; C.ref = +d.d; render(); },
  caldia: async d => { const r = await dialogo({ titulo: `Nova tarefa, ${fmtDay(+d.dia).toLowerCase()}`, corpo: '<label>Nome<input name="name" autofocus maxlength="300"></label>' + selModo(), valida: temNome, botoes: [['nao', 'Cancelar'], ['ok', 'Criar', 'pri']] }); if (r) { N.addTask({ name: r.d.name.trim(), deadline: +d.dia, mode: r.d.modo }); render(); } },
  slot: (d, e, ev) => { const y = ev.clientY - e.getBoundingClientRect().top; agendar(null, +d.d + Math.floor(y / 28) * 18e5); }, agenda: d => agendar(N.D.schedules.find(s => s.id === d.id))
};
function clique(e) { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; e.stopPropagation(); A[b.dataset.act]?.(b.dataset, b, e); }
raiz.addEventListener('click', clique);
raiz.addEventListener('contextmenu', e => { const t = e.target.closest('.tk,.chip'); e.preventDefault(); if (t) ctxTarefa({ x: e.clientX, y: e.clientY }, t.dataset.id); });
raiz.addEventListener('submit', e => {
  e.preventDefault(); const i = e.target.elements.n, n = i.value.trim(); if (!n) return; i.value = '';
  if (e.target.dataset.sub === 'nova') { N.addTask({ ...U.novo, name: n, repeat: null }); U.novo = null; } else { const l = subs(U.sel); N.D.subtasks.push({ id: N.uid(), taskId: U.sel, name: n, done: false, order: (l.at(-1)?.order ?? 0) + 1 }); N.save(); }
  render();
});
raiz.addEventListener('input', e => { const d = e.target.dataset; if (d.i === 'busca') { U.q = e.target.value.trimStart(); render(); } if (d.c === 'nota') { task(U.sel).note = e.target.value; N.save(); } if (d.c === 'nome') { alt(e.target); const v = e.target.value.replace(/\n/g, ' ').trim(); if (v) { task(U.sel).name = v; N.save(); } } if (d.c === 'sub' && e.target.value.trim()) { N.D.subtasks.find(s => s.id === d.id).name = e.target.value.trim(); N.save(); } });
raiz.addEventListener('change', e => { if (['nome', 'nota', 'sub'].includes(e.target.dataset.c)) setTimeout(render, 150); });
raiz.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.c === 'nome') { e.preventDefault(); e.target.blur(); } if (e.key === 'Enter' && e.target.matches('.pi')) e.target.click(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('.popfundo')) return closePop(); if ($('.fundo')) return $$('.fundo').at(-1).fecha(); if (U.full) return A.fechar(); if (U.sel) return A.fdet(); }
  if ($('.fundo,.popfundo') || e.ctrlKey || e.altKey || e.metaKey || e.target.closest('input,textarea,select')) return;
  if (e.key === ' ' && !e.target.closest('button,[role=button]')) { e.preventDefault(); Q.T().status === 'running' ? Q.pause() : Q.start(); }
  else if (e.key === 'n' && $('[data-f=nova]')) { e.preventDefault(); $('[data-f=nova]').focus(); } else if (e.key === 'f') A[U.full === 'foco' ? 'fechar' : 'tela'](); else if (e.key === '/') { e.preventDefault(); $('[data-f=busca]').focus(); }
});
// arrastar: reordena, move para projeto ou muda de dia
let arr = null;
raiz.addEventListener('dragstart', e => { const t = e.target.closest?.('[data-drag],[data-proj]'); if (t) { arr = t.dataset.drag ? { t: t.dataset.drag } : { p: t.dataset.proj }; e.dataTransfer.setData('text/plain', ''); e.dataTransfer.effectAllowed = 'move'; } });
const alvo = e => arr?.t ? e.target.closest('[data-solta],[data-dia],.tk[draggable=true]') : arr?.p ? e.target.closest('[data-proj]') : null;
raiz.addEventListener('dragover', e => { $$('.sobre-alvo').forEach(x => x.classList.remove('sobre-alvo')); const a = alvo(e); if (a) { e.preventDefault(); a.classList.add('sobre-alvo'); } });
raiz.addEventListener('dragend', () => { arr = null; $$('.sobre-alvo').forEach(x => x.classList.remove('sobre-alvo')); });
const reordena = (l, de, para) => { const i = l.findIndex(x => x.id === de), j = l.findIndex(x => x.id === para); if (i < 0 || j < 0 || i === j) return; const o = l.map(x => x.order).sort((a, b) => a - b); for (let k = 1; k < o.length; k++) if (o[k] <= o[k - 1]) o[k] = o[k - 1] + 1e-6; l.splice(j, 0, l.splice(i, 1)[0]); l.forEach((x, k) => x.order = o[k]); };
raiz.addEventListener('drop', e => {
  const a = alvo(e), x = arr; arr = null; if (!a) return; e.preventDefault();
  if (x.p) { const q = proj(a.dataset.proj), l = N.D.projects.filter(p => p.kind === 'project').sort((m, n) => m.order - n.order); proj(x.p).parent = q.parent; reordena(l, x.p, q.id); N.save(); return render(); }
  const v = a.dataset.solta, h = sod();
  if (a.dataset.dia) novaData(x.t, +a.dataset.dia); else if (v?.startsWith('p:')) muda(x.t, { projectId: v.slice(2) }); else if (v) novaData(x.t, { hoje: h, amanha: addDays(h, 1), algumdia: 0 }[v]);
  else { if (chaveSort() !== 'custom') return brinde('Para arrastar, use a ordem Personalizado.'); reordena(N.sortTasks(visiveis().filter(t => !t.done), 'custom'), x.t, a.dataset.drag); N.save(); render(); }
});
raiz.addEventListener('pointerdown', e => { if (e.target.id !== 'alca') return; const m = v => { S().sideW = Math.round(Math.min(380, Math.max(180, v.clientX))); $('.lat').style.width = S().sideW + 'px'; }, u = () => { removeEventListener('pointermove', m); removeEventListener('pointerup', u); N.save(); }; addEventListener('pointermove', m); addEventListener('pointerup', u); });

// ---------- partida
N.onSaveState.fn = ok => { $('#falha')?.remove(); if (!ok) { const e = document.createElement('div'); e.id = 'falha'; e.setAttribute('role', 'alert'); e.textContent = 'Não consegui gravar os dados. Tentando de novo. Não feche esta janela.'; document.body.append(e); } };
Q.ev.change = render; Q.ev.tick = pinta;
Q.ev.late = async () => { const t = Q.T(), ok = await dialogo({ titulo: 'O pomodoro terminou enquanto o programa estava parado', corpo: `<p>Você estudou os ${dur(t.len - t.rec)} de “${esc(alvoNome())}”? Se sim, o tempo entra nos relatórios.</p>`, botoes: [['nao', 'Não registrar'], ['ok', 'Registrar', 'pri']] }); Q.resolveLate(!!ok); };
let dia = sod();
setInterval(() => {
  Q.tick();
  if (sod() !== dia) { dia = sod(); if (!N.D.logins.includes(isoDay(dia))) N.D.logins.push(isoDay(dia)); U.novo = null; N.save(); render(); }
  const n = Date.now(), l = N.D.tasks.filter(t => t.reminder && !t.reminded && !t.done && t.reminder <= n);
  if (l.length) { l.forEach(t => { t.reminded = true; N.aviso('Lembrete', t.name); brinde('Lembrete: ' + t.name); }); som.alarme('sino'); N.save(); render(); }
}, 250);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pinta(); });
try {
  await N.load(); N.api('flutuante', { method: 'POST', body: 'null' }).catch(() => { }); const h = isoDay(Date.now()); if (!N.D.logins.includes(h)) { N.D.logins.push(h); N.save(); }
  Q.refresh(); render(); if (Q.T().status === 'running' && Q.T().phase === 'work') som.ruido(S().noise);
} catch { raiz.innerHTML = '<div class="vazio"><p>Não consegui ler os dados. Feche e abra o Foco Estudos de novo.</p></div>'; }
