// Todos os sons são gerados aqui por síntese. Não há arquivos de áudio.
import { S } from './nucleo.js';
let ac, atual = null, nomeAtual = 'nenhum';
const ctx = () => { ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); return ac; };
export const ALARMES = { nenhum: 'Nenhum', timer: 'Cronômetro', bipes: 'Bipes', sino: 'Sino', sino2: 'Sino grave', escola: 'Sinal de escola', caixinha: 'Caixinha de música', piano: 'Piano', vitoria: 'Vitória', cuco: 'Cuco', passaro: 'Pássaro', madeira: 'Bloco de madeira' };
export const RUIDOS = { nenhum: 'Nenhum', tictac: 'Tique-taque', rapido: 'Tique-taque rápido', metronomo: 'Metrônomo', marrom: 'Ruído marrom', branco: 'Ruído branco', chuva: 'Chuva', mar: 'Beira da praia', riacho: 'Riacho', vento: 'Vento', lareira: 'Lareira', grilos: 'Grilos ao vento', sapos: 'Sapos à noite' };

function nota(c, out, f, t, d, v = .4, type = 'sine') {
  const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); return o;
}
const sino = (c, o, f, t, v = .35) => [[1, 2.2], [2.01, 1.5], [2.76, 1], [5.4, .5]].forEach(([m, d], i) => nota(c, o, f * m, t, d, v / (i + 1)));
export function alarme(n, vol = S().volAlarm) {
  if (n === 'nenhum') return; const c = ctx(), o = c.createGain(); o.gain.value = vol / 100; o.connect(c.destination); const t = c.currentTime + .05;
  const seq = (fs, dt, f) => fs.forEach((x, i) => x && f(x, t + i * dt));
  ({
    timer: () => { for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) nota(c, o, i % 2 ? 1900 : 2300, t + r * .8 + i * .06, .07, .3, 'triangle'); },
    bipes: () => seq([880, 880, 880, 0, 880, 880, 880], .2, (f, x) => nota(c, o, f, x, .14, .4, 'square')),
    sino: () => seq([880, 0, 880], .55, (f, x) => sino(c, o, f, x)), sino2: () => seq([330, 0, 0, 330], .5, (f, x) => sino(c, o, f, x, .5)),
    escola: () => { for (let i = 0; i < 40; i++) nota(c, o, 1250 + (i % 2) * 180, t + i * .05, .09, .22, 'square'); },
    caixinha: () => seq([1047, 1319, 1568, 2093, 1568, 1319, 1047], .2, (f, x) => nota(c, o, f, x, .9, .3)),
    piano: () => seq([262, 330, 392, 523, 392, 523], .26, (f, x) => { nota(c, o, f, x, 1.4, .35, 'triangle'); nota(c, o, f * 2, x, .7, .1); }),
    vitoria: () => seq([523, 523, 523, 698, 880, 1047], .17, (f, x) => nota(c, o, f, x, .4, .2, 'sawtooth')),
    cuco: () => seq([784, 622, 0, 784, 622], .38, (f, x) => nota(c, o, f, x, .4, .4)),
    passaro: () => { for (let i = 0; i < 9; i++) { const x = t + i * .19 + (i > 4 ? .3 : 0), s = nota(c, o, 2600, x, .13, .25); s.frequency.setValueAtTime(2500 + (i % 3) * 300, x); s.frequency.linearRampToValueAtTime(3700, x + .1); } },
    madeira: () => seq([900, 0, 900, 700, 0, 900], .16, (f, x) => nota(c, o, f, x, .07, .7, 'triangle')),
  })[n]?.();
}
export function concluida() { const c = ctx(), o = c.createGain(); o.gain.value = S().volAlarm / 100; o.connect(c.destination); const t = c.currentTime + .02; nota(c, o, 988, t, .25, .25); nota(c, o, 1319, t + .1, .5, .25); }

function buffer(c, tipo, seg = 6) {
  const n = c.sampleRate * seg, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (tipo === 'marrom') { l = (l + .02 * w) / 1.02; d[i] = l * 3.2; } else d[i] = w * .35; }
  const f = 2000; for (let i = 0; i < f; i++) { const a = i / f; d[i] = d[i] * a + d[n - f + i] * (1 - a); } // emenda suave
  const r = c.createBuffer(1, n - f, c.sampleRate); r.copyToChannel(d.subarray(0, n - f), 0); return r;
}
export function ruido(n) {
  if (n === nomeAtual) return; parar(); nomeAtual = n; if (n === 'nenhum') return;
  const c = ctx(), g = c.createGain(), nos = [], ts = []; g.gain.value = 0; g.connect(c.destination); g.gain.linearRampToValueAtTime(S().volNoise / 100, c.currentTime + .6);
  const base = (tipo, filtro, fr, q, v) => { const s = c.createBufferSource(); s.buffer = buffer(c, tipo); s.loop = true; const f = c.createBiquadFilter(); f.type = filtro; f.frequency.value = fr; f.Q.value = q; const a = c.createGain(); a.gain.value = v; s.connect(f).connect(a).connect(g); s.start(); nos.push(s); return { f, a }; };
  const lfo = (p, hz, amp) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = hz; a.gain.value = amp; o.connect(a).connect(p); o.start(); nos.push(o); };
  // Batidas agendadas com folga no relógio do áudio, para não tremer.
  const passo = (dt, fn) => { let x = c.currentTime + .1, i = 0; const go = () => { while (x < c.currentTime + 1.5) { fn(x, i++); x += typeof dt === 'function' ? dt() : dt; } }; go(); ts.push(setInterval(go, 400)); };
  const est = (min, max) => () => min + Math.random() * (max - min);
  ({
    tictac: () => passo(1, (x, i) => nota(c, g, i % 2 ? 1500 : 1900, x, .04, .5, 'triangle')),
    rapido: () => passo(.5, (x, i) => nota(c, g, i % 2 ? 1700 : 2100, x, .035, .45, 'triangle')),
    metronomo: () => passo(1, (x, i) => nota(c, g, i % 4 ? 800 : 1200, x, .06, .6)),
    marrom: () => base('marrom', 'lowpass', 900, .3, 1), branco: () => base('branco', 'lowpass', 9000, .3, .6),
    chuva: () => { base('branco', 'highpass', 1200, .3, .4); base('marrom', 'lowpass', 500, .3, .5); passo(est(.02, .12), x => nota(c, g, 2500 + Math.random() * 3500, x, .02, .06)); },
    mar: () => { const m = base('branco', 'lowpass', 700, .4, .6); lfo(m.a.gain, .11, .45); lfo(m.f.frequency, .11, 420); base('marrom', 'lowpass', 300, .3, .4); },
    riacho: () => { base('branco', 'bandpass', 1100, .7, .5); passo(est(.04, .16), x => { const f = 500 + Math.random() * 900, o = nota(c, g, f, x, .09, .09); o.frequency.linearRampToValueAtTime(f * 1.5, x + .08); }); },
    vento: () => { const v = base('marrom', 'bandpass', 420, .8, 1.6); lfo(v.f.frequency, .07, 220); lfo(v.a.gain, .13, .6); },
    lareira: () => { base('marrom', 'lowpass', 260, .3, .9); passo(est(.03, .35), x => nota(c, g, 900 + Math.random() * 2600, x, .015 + Math.random() * .02, Math.random() * .4, 'square')); },
    grilos: () => { base('marrom', 'bandpass', 400, .5, .5); passo(est(.7, 1.3), x => { for (let i = 0; i < 4; i++) nota(c, g, 4300, x + i * .055, .045, .1); }); },
    sapos: () => { base('marrom', 'lowpass', 350, .3, .4); passo(est(.5, 1.7), x => { const f = 150 + Math.random() * 130; for (let i = 0; i < 5; i++) nota(c, g, f, x + i * .035, .04, .3, 'sawtooth'); }); },
  })[n]?.();
  atual = { g, nos, ts };
}
function parar() { if (!atual) return; const { g, nos, ts } = atual, c = ac; ts.forEach(clearInterval); g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, .1); setTimeout(() => { nos.forEach(n => n.stop()); g.disconnect(); }, 600); atual = null; }
export function volumeRuido() { if (atual) atual.g.gain.setTargetAtTime(S().volNoise / 100, ac.currentTime, .05); }
let prova; export function provar(n) { clearTimeout(prova); const volta = nomeAtual; ruido(n); prova = setTimeout(() => ruido(document.body.dataset.foco === '1' ? S().noise : 'nenhum'), 5000); return volta; }
