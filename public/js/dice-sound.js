// Som dos dados: o barulho de cada quique e de cada aresta batendo na mesa, sintetizado na hora
// (Web Audio), sem arquivos de áudio. Com os dados 3D, os sons seguem a animação: cada dado bate
// quando encosta na mesa, mais forte na queda e mais fraco no fim. Sem os dados 3D, toca um
// chacoalhar parecido quando a rolagem chega. O material escolhido em "Meus dados" muda o timbre
// (o metal tine, o cristal soa como vidro, a pedra é mais grave). Liga/desliga e volume valem só
// neste aparelho.

export const SUPPORTED = [4, 6, 8, 10, 12, 20, 100];

// ------------------------------------------------------------------ preferências (neste aparelho)
export function soundOn() {
  try { return localStorage.getItem('tabula.diceSound') !== '0'; } catch { return true; }
}
export function setSoundOn(on) {
  try { localStorage.setItem('tabula.diceSound', on ? '1' : '0'); } catch { /* ok */ }
  if (on) { ensure(); click(); }
}
export function soundVolume() {
  try {
    const v = parseFloat(localStorage.getItem('tabula.diceVol'));
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.7;
  } catch { return 0.7; }
}
export function setSoundVolume(v) {
  try { localStorage.setItem('tabula.diceVol', String(v)); } catch { /* ok */ }
  if (master) master.gain.value = v;
}

// ------------------------------------------------------------------ os dados de uma rolagem
// As partes "dice" da fórmula. O d100 vira dois d10 (dezenas e unidades).
export function diceFromRoll(roll) {
  const out = [];
  for (const p of roll?.parts || []) {
    if (p.type !== 'dice') continue;
    for (const r of p.rolls) {
      if (p.sides === 100) {
        const v = r.v % 100;
        out.push({ sides: 10, value: Math.floor(v / 10) || 10, kind: 'tens', kept: r.kept }, { sides: 10, value: v % 10 || 10, kind: 'units', kept: r.kept });
      } else if (SUPPORTED.includes(p.sides)) out.push({ sides: p.sides, value: r.v, kept: r.kept });
    }
  }
  return out;
}

// ------------------------------------------------------------------ quando cada dado bate na mesa
// Os mesmos números da animação (dice3d.js): o dado cai de "hop" de altura e quica três vezes
// (altura = hop·(1−t)^1,7·|cos 3,5πt|), enquanto rola "dist" até parar (easeOut cúbico).
const easeOut = (t) => 1 - (1 - t) ** 3;
const STEP = { 4: 2.0, 6: Math.PI / 2, 8: 1.25, 10: 1.05, 12: 0.95, 20: 0.75 };
export function dieEvents({ sides, delay, dur, hop, dist, r }) {
  const ev = [];
  const hopN = Math.min(1.2, hop / 4);
  for (let k = 0; k < 3; k++) {
    const t = (k + 0.5) / 3.5;
    const i = hopN * (1 - t) ** 1.7;
    if (i > 0.05) ev.push({ at: delay + t * dur, i: Math.min(1, i), kind: 'hit', sides });
  }
  // rolando: um estalo a cada aresta que passa, só quando o dado está encostado na mesa
  const step = STEP[sides] || 1;
  let last = null;
  for (let j = 0; j <= 240; j++) {
    const t = j / 240;
    const ang = (dist * (1 - easeOut(t))) / r;
    const n = Math.floor(ang / step);
    const height = (1 - t) ** 1.7 * Math.abs(Math.cos(Math.PI * 3.5 * t));
    if (last !== null && n !== last && height < 0.3) {
      ev.push({ at: delay + t * dur, i: 0.08 + 0.55 * (1 - t) ** 1.4, kind: 'roll', sides });
    }
    last = n;
  }
  // depois do último quique, o dado ainda balança um pouco antes de assentar na face
  const settle = sides <= 6 ? [[0.8, 0.12], [0.9, 0.07]] : [[0.79, 0.13], [0.88, 0.09], [0.95, 0.055]];
  for (const [t, i] of settle) ev.push({ at: delay + (t + (Math.random() - 0.5) * 0.03) * dur, i, kind: 'roll', sides });
  return ev;
}

// Modo destaque: o dado gira no ar (estalinhos cada vez mais espaçados) e "assenta" no fim
export function spinEvents({ sides, delay, dur, ang }) {
  const ev = [];
  let last = null;
  for (let j = 0; j <= 200; j++) {
    const t = j / 200;
    const a = ang * (1 - (1 - (1 - t) ** 4));
    const n = Math.floor(a / 1.6);
    if (last !== null && n !== last && t > 0.08) ev.push({ at: delay + t * dur, i: 0.05 + 0.18 * (1 - t), kind: 'roll', sides });
    last = n;
  }
  ev.push({ at: delay + dur * 0.97, i: 0.55, kind: 'hit', sides });
  return ev;
}

// ------------------------------------------------------------------ síntese
let ctx = null, master = null, noise = null;
const stats = { throws: 0, hits: 0 };
export { stats };

function makeNoise(c) {
  const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch { return null; }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.002; comp.release.value = 0.12;
    master = ctx.createGain();
    master.gain.value = soundVolume();
    master.connect(comp).connect(ctx.destination);
    noise = makeNoise(ctx);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
// o navegador só deixa tocar som depois de um toque ou tecla: aproveita o primeiro
for (const ev of ['pointerdown', 'keydown', 'touchend']) {
  addEventListener(ev, () => { if (soundOn()) ensure(); }, { capture: true, passive: true });
}

// timbre de cada material: f = ressonâncias do estalo, ring = parciais que continuam soando
const MAT = {
  plastico: { f: [2300, 3900], q: 9, dec: 0.045, thump: 1, click: 1 },
  pedra: { f: [1350, 2500], q: 6, dec: 0.04, thump: 1.45, click: 1.15 },
  metal: { f: [2700, 4600], q: 11, dec: 0.05, thump: 1.25, click: 0.75, ring: [[3170, 0.5], [5290, 0.32], [8030, 0.18]], rdec: 0.38 },
  cristal: { f: [3300, 5400], q: 12, dec: 0.04, thump: 0.75, click: 0.85, ring: [[4210, 0.42], [6950, 0.26]], rdec: 0.24 },
  neon: { f: [2300, 3900], q: 9, dec: 0.045, thump: 1, click: 1, blip: true },
};
const PITCH = { 4: 1.28, 6: 1, 8: 1.12, 10: 1.06, 12: 0.95, 20: 0.88 };
const jit = (x, a) => x * (1 + (Math.random() - 0.5) * a);

function env(c, dest, t, peak, decay) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.0015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  g.connect(dest);
  return g;
}
function noiseBurst(c, buf, t, len) {
  const s = c.createBufferSource();
  s.buffer = buf;
  s.start(t, Math.random() * 0.8, len);
  return s;
}

// Um toque do dado na mesa. Funciona em qualquer AudioContext (o de verdade ou um offline, nos testes).
export function strike(c, dest, buf, t, { i, kind, sides }, mat = 'plastico') {
  const m = MAT[mat] || MAT.plastico;
  const p = PITCH[sides] || 1;
  const roll = kind === 'roll';
  const dec = m.dec * (roll ? 0.6 : 0.7 + 0.6 * i);
  // o estalo do dado: ruído passando por duas ressonâncias
  const src = noiseBurst(c, buf, t, dec + 0.02);
  for (const [k, f] of m.f.entries()) {
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = jit(f * p, 0.16); bp.Q.value = m.q;
    src.connect(bp).connect(env(c, dest, t, i * m.click * (roll ? 0.55 : 0.9) * (k ? 0.7 : 1), dec));
  }
  if (!roll) {
    // a mesa: um toc de madeira e um baque grave
    const knock = noiseBurst(c, buf, t, 0.08);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = jit(560, 0.2); bp.Q.value = 2.5;
    knock.connect(bp).connect(env(c, dest, t, i * 0.55 * m.thump, 0.06));
    const o = c.createOscillator();
    o.frequency.setValueAtTime(jit(150, 0.15), t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.09);
    o.connect(env(c, dest, t, i * 0.45 * m.thump, 0.1));
    o.start(t); o.stop(t + 0.12);
  }
  if (m.ring) {
    for (const [f, a] of m.ring) {
      const o = c.createOscillator();
      o.frequency.value = jit(f * p, 0.04);
      const len = m.rdec * (roll ? 0.5 : 0.6 + 0.5 * i);
      o.connect(env(c, dest, t, i * a * (roll ? 0.06 : 0.11), len));
      o.start(t); o.stop(t + len + 0.02);
    }
  }
  if (m.blip && !roll) {
    // o neon dá um bipe curtinho de painel de nave
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(jit(1900 * p, 0.1), t);
    o.frequency.exponentialRampToValueAtTime(950 * p, t + 0.05);
    o.connect(env(c, dest, t, i * 0.07, 0.06));
    o.start(t); o.stop(t + 0.08);
  }
}

// Agenda os toques de um lance; "events" em ms a partir de agora
const MAX_EVENTS = 90;
export function scheduleOn(c, dest, buf, events, mat, t0, nDice) {
  let list = events;
  if (list.length > MAX_EVENTS) {
    // muitos dados: guarda os quiques e os estalos mais fortes
    list = [...list].sort((a, b) => (b.kind === 'hit') - (a.kind === 'hit') || b.i - a.i).slice(0, MAX_EVENTS);
  }
  const bus = c.createGain();
  bus.gain.value = 1 / (1 + 0.12 * Math.max(0, nDice - 1));
  bus.connect(dest);
  for (const e of list) strike(c, bus, buf, t0 + e.at / 1000, e, mat);
  return list.length;
}

export function playEvents(events, mat, nDice = 1) {
  if (!soundOn() || document.hidden || !events.length) return 0;
  const c = ensure();
  if (!c || c.state !== 'running') return 0;
  const n = scheduleOn(c, master, noise, events, mat, c.currentTime + 0.01, nDice);
  stats.throws++; stats.hits += n;
  return n;
}

// Sem os dados 3D: o mesmo tipo de lance, com números sorteados como os da animação
export function rattle(list, mat) {
  const dice = list.slice(0, 14);
  const ev = dice.flatMap((d, k) => dieEvents({
    sides: d.sides, delay: k * 55 + Math.random() * 40, dur: 900 + Math.random() * 300,
    hop: 3.2 + Math.random() * 1.5, dist: 15 + Math.random() * 4, r: 0.95,
  }));
  return playEvents(ev, mat, dice.length);
}

// um estalinho, para confirmar que o som ligou
function click() {
  const c = ensure();
  if (!c) return;
  const go = () => scheduleOn(c, master, noise, [{ at: 0, i: 0.6, kind: 'hit', sides: 20 }, { at: 140, i: 0.3, kind: 'roll', sides: 20 }], 'plastico', c.currentTime + 0.02, 1);
  if (c.state === 'running') go(); else c.resume().then(go).catch(() => {});
}
