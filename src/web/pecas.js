// Peças de tela: ícones próprios, camadas flutuantes, diálogos e calendário de escolha.
import { sod, addDays, MESES, SEM, isoDay, CORES } from './nucleo.js';
export const $ = (q, r = document) => r.querySelector(q);
export const $$ = (q, r = document) => [...r.querySelectorAll(q)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const I = {
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>',
  amanha: '<path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 5v4M9.500 7 12 4.500 14.500 7"/>',
  semana: '<rect x="4" y="5" width="16" height="15" rx="2.500"/><path d="M4 10h16M8 3v3M16 3v3M9 15h6"/>',
  atrasada: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500v5.500M12 16.200v.1"/>',
  planejado: '<path d="M5 6h14M5 12h14M5 18h8"/>', algumdia: '<path d="M5 13v4.500A1.500 1.500 0 0 0 6.500 19h11a1.500 1.500 0 0 0 1.500-1.500V13M5 13l2.500-7h9L19 13M5 13h4l1 2h4l1-2h4"/>',
  tudo: '<rect x="4" y="4" width="7" height="7" rx="1.500"/><rect x="13" y="4" width="7" height="7" rx="1.500"/><rect x="4" y="13" width="7" height="7" rx="1.500"/><rect x="13" y="13" width="7" height="7" rx="1.500"/>',
  calendario: '<rect x="4" y="5" width="16" height="15" rx="2.500"/><path d="M4 10h16M8 3v3M16 3v3M10 10v10M15 10v10M4 15h16"/>',
  concluido: '<circle cx="12" cy="12" r="8.500"/><path d="m8.300 12.300 2.600 2.500 4.800-5.300"/>',
  pasta: '<path d="M4 7.500A1.500 1.500 0 0 1 5.500 6H10l2 2h6.500A1.500 1.500 0 0 1 20 9.500v8a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500z"/>',
  tag: '<path d="M4 5.500A1.500 1.500 0 0 1 5.500 4H12l8 8-7.500 7.500L4 12z"/><circle cx="8.300" cy="8.300" r="1.100"/>',
  mais: '<path d="M12 5v14M5 12h14"/>', menos: '<path d="M5 12h14"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', pontos: '<path d="M6 12h.1M12 12h.1M18 12h.1" stroke-width="3"/>',
  busca: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4 4"/>', grafico: '<path d="M5 20v-7M12 20V4M19 20V9"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  arvore: '<path d="M12 21v-6M12 3 6.500 10H9l-4 5.500h14L15 10h2.500z"/>', ordem: '<path d="M7 5v14M4 16l3 3 3-3M13 7h7M13 12h5M13 17h3"/>',
  tocar: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>', pausar: '<path d="M8.500 6v12M15.500 6v12" stroke-width="3"/>', parar: '<rect x="7" y="7" width="10" height="10" rx="1.500" fill="currentColor"/>',
  cronometro: '<circle cx="12" cy="13.500" r="7.500"/><path d="M12 13.500V9.500M10 3h4M12 3v3M17.500 7l1.500-1.500"/>', relogio: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', sino: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4"/>',
  repetir: '<path d="M5 11a5 5 0 0 1 5-5h8M15.500 3 18.500 6l-3 3M19 13a5 5 0 0 1-5 5H6M8.500 21l-3-3 3-3"/>', nota: '<path d="M6 4h12v11l-5 5H6zM9 9h6M9 13h3"/>',
  bandeira: '<path d="M6 21V4h11l-2.500 4L17 12H6"/>', lixo: '<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13M10 11v5M14 11v5"/>', abaixo: '<path d="m7 10 5 5 5-5"/>', direita: '<path d="m10 7 5 5-5 5"/>', esquerda: '<path d="m14 7-5 5 5 5"/>',
  expandir: '<path d="M14 5h5v5M10 19H5v-5M19 5l-6 6M5 19l6-6"/>', recolher: '<path d="M19 10h-5V5M5 14h5v5M14 10l6-6M10 14l-6 6"/>', janela: '<rect x="3.500" y="5" width="17" height="14" rx="2"/><rect x="12" y="12" width="6" height="4.500" rx="1" fill="currentColor"/>',
  nota_musical: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>', ampulheta: '<path d="M7 4h10M7 20h10M8 4c0 5 8 6 8 16M16 4c0 5-8 6-8 16"/>', imagem: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="m4 16 5-5 5 5 2-2 4 4"/>',
  tela: '<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>', passo: '<circle cx="6" cy="7" r="2"/><path d="M11 7h8M11 16h8"/><circle cx="6" cy="16" r="2"/>', dados: '<ellipse cx="12" cy="6.500" rx="7" ry="2.500"/><path d="M5 6.500v11C5 19 8 20 12 20s7-1 7-2.500v-11M5 12c0 1.500 3 2.500 7 2.500s7-1 7-2.500"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5.500M12 7.800v.1"/>', lua: '<path d="M19 14.500A8 8 0 0 1 9.500 5a8 8 0 1 0 9.500 9.500z"/>', tabela: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M4 14.500h16M10 5v14"/>'
};
export const ic = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`;
/// Marcador de pomodoro: disco que se enche conforme o progresso (0 a 1).
export const disco = (f = 1, s = 13) => { const r = 3.1, c = 2 * Math.PI * r; return `<svg class="disco" width="${s}" height="${s}" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6.200" class="d0"/>${f > 0 ? `<circle cx="7" cy="7" r="${r}" class="d1" stroke-dasharray="${(c * f).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 7 7)"/>` : ''}</svg>`; };

const camadas = $('#camadas');
let popState = null;
export function closePop() { popState?.el.remove(); popState = null; }
/// draw() devolve o HTML; cb(valor, elemento) recebe cliques em [data-v]. Devolver true mantém aberto e redesenha.
export function pop(anchor, draw, cb, cls = '') {
  closePop();
  const r = anchor instanceof Element ? anchor.getBoundingClientRect() : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y };
  const el = document.createElement('div'); el.className = 'popfundo'; el.innerHTML = `<div class="pop ${cls}" role="menu"></div>`; camadas.append(el);
  const box = el.firstChild, paint = () => {
    box.innerHTML = draw(); const w = box.offsetWidth, h = box.offsetHeight;
    box.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px';
    box.style.top = (r.bottom + 4 + h > innerHeight ? Math.max(8, r.top - h - 4 < 8 ? innerHeight - h - 8 : r.top - h - 4) : r.bottom + 4) + 'px';
  };
  popState = { el, cb, paint }; paint();
  el.addEventListener('mousedown', e => { if (e.target === el) closePop(); });
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; e.stopPropagation(); const s = popState; if (cb(b.dataset.v, b)) s.paint(); else if (popState === s) closePop(); });
  el.addEventListener('change', e => { if (e.target.dataset.ch) cb(e.target.dataset.ch, e.target); });
  return box;
}
export const item = (v, label, icon = '', extra = '') => `<button class="mi ${extra}" role="menuitem" data-v="${esc(v)}">${icon}<span>${esc(label)}</span></button>`;
export const menu = (a, items, cb) => pop(a, () => items.join(''), cb, 'menu');

export function escolherData(anchor, atual, cb, { limpar = true } = {}) {
  let m = new Date(atual || Date.now()); m = new Date(m.getFullYear(), m.getMonth(), 1);
  const h = sod();
  pop(anchor, () => {
    const ini = addDays(+m, -m.getDay()); let g = '';
    for (let i = 0; i < 42; i++) { const d = addDays(ini, i), x = new Date(d); g += `<button data-v="${isoDay(d)}" class="${x.getMonth() !== m.getMonth() ? 'fora' : ''} ${d === h ? 'hoje' : ''} ${atual && d === sod(atual) ? 'sel' : ''}">${x.getDate()}</button>`; }
    return `<div class="atalhos">${[[h, 'Hoje', 'sol'], [addDays(h, 1), 'Amanhã', 'amanha'], [addDays(h, 7), 'Próx. semana', 'semana']].map(([d, n, i]) => `<button data-v="${isoDay(d)}">${ic(i)}<span>${n}</span></button>`).join('')}${limpar ? `<button data-v="0">${ic('algumdia')}<span>Sem data</span></button>` : ''}</div>
    <div class="calcab"><button class="ib" data-v="-" aria-label="Mês anterior">${ic('esquerda')}</button><b>${MESES[m.getMonth()]} ${m.getFullYear()}</b><button class="ib" data-v="+" aria-label="Próximo mês">${ic('direita')}</button></div>
    <div class="calgrid">${SEM.map(s => `<i>${s[0]}</i>`).join('')}${g}</div>`;
  }, v => {
    if (v === '-' || v === '+') { m = new Date(m.getFullYear(), m.getMonth() + (v === '+' ? 1 : -1), 1); return true; }
    if (v === '0') cb(0); else { const [y, a, d] = v.split('-').map(Number); cb(+new Date(y, a - 1, d)); }
  }, 'datas');
}

export function dialogo({ titulo, corpo = '', botoes = [['ok', 'Confirmar', 'pri']], cls = '', valida }) {
  closePop();
  return new Promise(res => {
    const antes = document.activeElement, el = document.createElement('div'); el.className = 'fundo';
    el.innerHTML = `<form class="dlg ${cls}" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><h3>${esc(titulo)}</h3><div class="dcorpo">${corpo}</div><p class="erro" role="alert"></p><div class="dbt">${botoes.map(([v, l, k]) => `<button type="${k === 'pri' || k === 'perigo' ? 'submit' : 'button'}" class="bt ${k || ''}" data-r="${v}">${esc(l)}</button>`).join('')}</div></form>`;
    camadas.append(el); const f = el.firstChild;
    const fim = v => { if (v) { const d = Object.fromEntries(new FormData(f)), e = valida?.(d); if (e) { $('.erro', el).textContent = e; return; } el.remove(); res({ v, d }); } else { el.remove(); res(null); } antes?.focus?.(); };
    f.addEventListener('submit', e => { e.preventDefault(); fim((e.submitter || $('[type=submit]', f))?.dataset.r); });
    f.addEventListener('click', e => { const b = e.target.closest('button[data-r][type=button]'); if (b) fim(b.dataset.r === 'nao' ? '' : b.dataset.r); });
    el.addEventListener('mousedown', e => { if (e.target === el) fim(''); });
    el.fecha = () => fim('');
    ($('[autofocus]', f) || $('input,textarea,select', f) || $('[type=submit]', f))?.focus();
  });
}
export const confirmar = (titulo, texto, ok = 'Confirmar', perigo = true) => dialogo({ titulo, corpo: `<p>${esc(texto)}</p>`, botoes: [['nao', 'Cancelar'], ['ok', ok, perigo ? 'perigo' : 'pri']] }).then(r => !!r);
export const cores = (sel, nome = 'color') => `<div class="cores">${CORES.map(c => `<label style="--c:${c}"><input type="radio" name="${nome}" value="${c}" aria-label="Cor ${c}" ${c === sel ? 'checked' : ''}><i></i></label>`).join('')}</div>`;
export const opt = (v, l, s) => `<option value="${esc(v)}" ${String(v) === String(s) ? 'selected' : ''}>${esc(l)}</option>`;
export function brinde(txt, desfazer) {
  $('.brinde')?.remove(); const e = document.createElement('div'); e.className = 'brinde'; e.setAttribute('role', 'status');
  e.innerHTML = `<span>${esc(txt)}</span>${desfazer ? '<button>Desfazer</button>' : ''}`; camadas.append(e);
  if (desfazer) $('button', e).onclick = () => { e.remove(); desfazer(); }; setTimeout(() => e.remove(), 5000);
}
// Dica ao passar o mouse, usada nos gráficos e ícones.
const dica = $('#dica');
document.addEventListener('mousemove', e => { const t = e.target.closest?.('[data-tip]'); if (!t) { dica.hidden = true; return; } dica.hidden = false; dica.textContent = t.dataset.tip; dica.style.left = Math.min(e.clientX + 12, innerWidth - dica.offsetWidth - 8) + 'px'; dica.style.top = Math.max(4, e.clientY - dica.offsetHeight - 10) + 'px'; });
