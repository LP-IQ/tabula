// Dados 3D na mesa: liga/desliga (cada aparelho decide) e o editor "🎨 Meus dados".
// O three.js e o desenho dos dados (dice3d.js) só são baixados quando o primeiro dado vai cair.
import { app, emit } from './core.js';
import { h, toast, openModal } from './util.js';
import { diceFromRoll, rattle, soundOn, setSoundOn, soundVolume, setSoundVolume } from './dice-sound.js';

export { soundOn, setSoundOn };

let mod = null;
const load = () => (mod ||= import('./dice3d.js').catch((e) => { mod = null; throw e; }));

export function dice3dOn() {
  try {
    const v = localStorage.getItem('tabula.dice3d');
    if (v !== null) return v === '1';
  } catch { /* ok */ }
  return !matchMedia('(prefers-reduced-motion: reduce)').matches;
}
export function setDice3d(on) {
  try { localStorage.setItem('tabula.dice3d', on ? '1' : '0'); } catch { /* ok */ }
}

const styleOf = (userId, fallbackColor) => {
  const u = app.user(userId);
  return { dice: u?.dice || null, color: u?.color || fallbackColor };
};

// Uma rolagem chegou: joga os dados e diz (em ms) quando eles param, para o cartão aparecer depois.
// Devolve 0 se não há dados para mostrar (desligado, aba escondida, fórmula sem dados conhecidos).
export async function throwFor(m) {
  if (document.hidden || m.type !== 'roll') return 0;
  if (!dice3dOn()) {
    // sem os dados 3D, ainda dá para ouvir o chacoalhar
    const list = diceFromRoll(m.roll);
    if (list.length) rattle(list, app.user(m.userId)?.dice?.mat);
    return 0;
  }
  try {
    const d3 = await load();
    const list = d3.diceFromRoll(m.roll);
    if (!list.length) return 0;
    const s = styleOf(m.userId, m.color);
    return await d3.throwDice(list, d3.resolveStyle(s.dice, s.color));
  } catch (e) {
    console.warn('Dados 3D indisponíveis:', e);
    return 0;
  }
}

// ------------------------------------------------------------------ editor
export async function openDiceEditor() {
  let d3;
  try { d3 = await load(); } catch { return toast('Não consegui carregar os dados 3D neste navegador', 'error'); }
  const me = app.user(app.me.id);
  const saved = me?.dice || {};
  let cur = { body: saved.body || null, ink: saved.ink || null, mat: saved.mat || 'plastico' };
  const resolved = () => d3.resolveStyle(cur, me?.color);

  const stage = h('div', { class: 'dice-preview' });
  const body = h('input', { type: 'color', 'aria-label': 'Cor do dado' });
  const ink = h('input', { type: 'color', 'aria-label': 'Cor dos números' });
  const matSeg = h('div', { class: 'seg wide', role: 'radiogroup', 'aria-label': 'Material' },
    d3.MATERIALS.map(([k, l]) => h('button', {
      class: 'seg-btn', type: 'button', role: 'radio', dataset: { mat: k },
      onclick: () => { cur.mat = k; refresh(); },
    }, l)));
  const presets = h('div', { class: 'dice-presets' }, d3.PRESETS.map((p) => {
    const st = d3.resolveStyle({ body: p.body, ink: p.ink, mat: p.mat }, me?.color);
    return h('button', {
      class: 'dice-preset', type: 'button', title: p.name,
      onclick: () => { cur = { body: p.body, ink: p.ink, mat: p.mat }; refresh(); },
    }, h('span', { class: 'swatch', style: { background: st.body, color: st.ink } }, '20'), h('span', {}, p.name));
  }));
  body.addEventListener('input', () => { cur.body = body.value; refresh(); });
  ink.addEventListener('input', () => { cur.ink = ink.value; refresh(); });

  let pv = null;
  function refresh() {
    const st = resolved();
    body.value = st.body; ink.value = st.ink;
    matSeg.querySelectorAll('[data-mat]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mat === st.mat)));
    matSeg.querySelectorAll('[data-mat]').forEach((b) => b.classList.toggle('on', b.dataset.mat === st.mat));
    pv?.update(st);
  }
  const test = () => {
    const pick = (n) => 1 + Math.floor(Math.random() * n);
    const sys = app.state?.campaign?.system === 'deepspace';
    const list = sys ? [{ sides: 10, value: pick(10) }, { sides: 10, value: pick(10) }] : [{ sides: 20, value: pick(20) }, { sides: 6, value: pick(6) }, { sides: 4, value: pick(4) }];
    d3.throwDice(list, resolved());
  };
  const save = async () => {
    const st = resolved();
    if (await emit('user:dice', { body: cur.body ? st.body : null, ink: cur.ink ? st.ink : null, mat: st.mat })) {
      toast('Dados salvos: todos veem os seus dados assim', 'ok');
      m.close();
    }
  };
  const vol = h('input', {
    type: 'range', min: 0, max: 1, step: 0.05, value: soundVolume(), 'aria-label': 'Volume do som dos dados',
    oninput: (e) => setSoundVolume(+e.target.value),
    onchange: () => { if (!soundOn()) setSoundOn(true); test(); },
  });
  const content = h('div', { class: 'stack dice-editor' },
    stage,
    h('div', { class: 'muted small' }, 'Todos na mesa veem os seus dados com esta aparência.'),
    presets,
    h('div', { class: 'row gap wrap' },
      h('label', { class: 'mini' }, 'Dado', body),
      h('label', { class: 'mini' }, 'Números', ink)),
    matSeg,
    h('label', { class: 'mini dice-vol', title: 'Vale só neste aparelho' }, '🔊 Volume do som (neste aparelho)', vol),
    h('div', { class: 'row gap' },
      h('button', { class: 'btn', type: 'button', onclick: test }, '🎲 Testar'),
      h('span', { class: 'grow' }),
      h('button', { class: 'btn primary', type: 'button', onclick: save }, 'Salvar')));
  const m = openModal('🎨 Meus dados', content, { onClose: () => pv?.stop() });
  pv = d3.preview(stage, resolved());
  refresh();
}
