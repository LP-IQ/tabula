// Efeitos de ataques e magias no mapa: escolher o alvo (ou a área), a animação que todos veem
// (flecha, raio, explosão, cone, golpe, cura) e, para o mestre, a lista de dano/cura para aplicar.
// As rolagens e o acerto são feitos no servidor (fx:attack, fx:spell); aqui é só mira e desenho.
import { icon } from './icons.js';
import { app, emit } from './core.js';
import { $, h, setKids, toast, openModal } from './util.js';
import { getScene, toMapPoint, leave3d } from './map.js';
import { inArea, spellPlan, breathPlan } from './dnd5e.mjs';

const vp = $('#map-viewport');
const fxLayer = $('#map-fx');
const tokensEl = $('#map-tokens');

const COLOR = {
  fogo: '#ff7a2a', frio: '#7fd6ff', 'elétrico': '#ffe34d', 'ácido': '#9be24a', veneno: '#6ccf5a', 'necrótico': '#a46bff',
  radiante: '#ffe9a6', energia: '#ff6ad5', 'psíquico': '#ff8fc8', trovejante: '#8fa8ff', cortante: '#f2f2f2',
  perfurante: '#f2f2f2', 'concussão': '#d9c3a0',
};
const colorOf = (type, heal) => (heal ? '#7dff9a' : COLOR[String(type || '').split(/\s+e\s+/)[0]] || '#ffd27a');
const grid = () => getScene()?.gridSize || 70;
function tokenAt(id) {
  const t = getScene()?.tokens.find((x) => x.id === id);
  if (!t) return null;
  const g = grid();
  return { t, x: t.x + ((t.size || 1) * g) / 2, y: t.y + ((t.size || 1) * g) / 2, r: ((t.size || 1) * g) / 2 };
}
const px = (m) => (m / 1.5) * grid();

// ------------------------------------------------------------------ desenho
function el(cls, x, y, style = {}) {
  const e = h('div', { class: 'fx ' + cls, style: { left: x + 'px', top: y + 'px', ...style } });
  fxLayer.append(e);
  return e;
}
const gone = (e, ms) => setTimeout(() => e.remove(), ms);
function floatText(x, y, text, cls) {
  const e = el('fx-text ' + cls, x, y);
  e.textContent = text;
  gone(e, 1600);
}
function shake(id) {
  const tok = tokensEl.querySelector(`.token[data-id="${CSS.escape(id)}"]`);
  if (!tok) return;
  tok.classList.remove('fx-hit');
  void tok.offsetWidth;
  tok.classList.add('fx-hit');
  setTimeout(() => tok.classList.remove('fx-hit'), 600);
}
function projectile(a, b, color, kind, delay) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const ang = Math.atan2(dy, dx) * 180 / Math.PI;
  const dist = Math.hypot(dx, dy);
  const dur = Math.min(700, 220 + dist * 0.35);
  if (kind === 'beam') {
    const e = el('fx-beam', a.x, a.y, { width: dist + 'px', '--c': color, transform: `rotate(${ang}deg)` });
    e.animate([{ transform: `rotate(${ang}deg) scaleX(0)`, opacity: 1 }, { transform: `rotate(${ang}deg) scaleX(1)`, opacity: 1, offset: 0.35 }, { transform: `rotate(${ang}deg) scaleX(1)`, opacity: 0 }],
      { duration: 650, delay, easing: 'ease-out', fill: 'both' });
    gone(e, 700 + delay);
    return 200 + delay;
  }
  const e = el(kind === 'ranged' ? 'fx-arrow' : 'fx-orb', a.x, a.y, { '--c': color });
  e.animate([
    { transform: `translate(-50%, -50%) translate(0, 0) rotate(${ang}deg)`, opacity: 0.2 },
    { transform: `translate(-50%, -50%) translate(0, 0) rotate(${ang}deg)`, opacity: 1, offset: 0.05 },
    { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) rotate(${ang}deg)`, opacity: 1 },
  ], { duration: dur, delay, easing: kind === 'ranged' ? 'linear' : 'ease-in', fill: 'both' });
  gone(e, dur + delay + 30);
  return dur + delay;
}
function burst(x, y, r, color, delay = 0) {
  const e = el('fx-burst', x, y, { width: r * 2 + 'px', height: r * 2 + 'px', '--c': color });
  e.animate([{ transform: 'translate(-50%, -50%) scale(.15)', opacity: 0.95 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 0.8, offset: 0.45 }, { transform: 'translate(-50%, -50%) scale(1.08)', opacity: 0 }],
    { duration: 900, delay, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
  gone(e, 950 + delay);
}
function pillar(x, y, r, color, delay = 0) {
  const e = el('fx-pillar', x, y, { width: r * 1.6 + 'px', height: r * 5 + 'px', '--c': color });
  e.animate([{ transform: 'translate(-50%, -100%) scaleY(0)', opacity: 0 }, { transform: 'translate(-50%, -100%) scaleY(1)', opacity: 1, offset: 0.3 }, { transform: 'translate(-50%, -100%) scaleY(1)', opacity: 0 }],
    { duration: 900, delay, easing: 'ease-out', fill: 'both' });
  gone(e, 950 + delay);
}
function slash(x, y, r, color, delay = 0) {
  for (const [i, rot] of [[0, -35], [1, 25]]) {
    const e = el('fx-slash', x, y, { width: r * 2.4 + 'px', height: r * 2.4 + 'px', '--c': color });
    e.animate([{ transform: `translate(-50%, -50%) rotate(${rot - 70}deg)`, opacity: 0 }, { transform: `translate(-50%, -50%) rotate(${rot - 20}deg)`, opacity: 1, offset: 0.4 }, { transform: `translate(-50%, -50%) rotate(${rot + 20}deg)`, opacity: 0 }],
      { duration: 380, delay: delay + i * 140, easing: 'ease-out', fill: 'both' });
    gone(e, 560 + delay);
  }
}
function heal(x, y, r, delay = 0) {
  burst(x, y, r * 1.2, '#7dff9a', delay);
  for (let i = 0; i < 7; i++) {
    const e = el('fx-spark', x + (Math.random() - 0.5) * r * 1.4, y + r * 0.4);
    e.textContent = '✚';
    e.animate([{ transform: 'translate(-50%, 0) scale(.6)', opacity: 0 }, { transform: `translate(-50%, ${-r * 1.6}px) scale(1)`, opacity: 1, offset: 0.4 }, { transform: `translate(-50%, ${-r * 2.4}px) scale(.8)`, opacity: 0 }],
      { duration: 1100, delay: delay + i * 70, easing: 'ease-out', fill: 'both' });
    gone(e, 1300 + delay + i * 70);
  }
}
// cone e linha saem do conjurador na direção do ponto
function shapeFlash(kind, from, point, area, color) {
  const L = px(area.size);
  const ang = Math.atan2(point.y - from.y, point.x - from.x) * 180 / Math.PI;
  const w = kind === 'line' ? px(area.width || 1.5) : L;
  const e = el('fx-' + kind, from.x, from.y, { width: L + 'px', height: w + 'px', '--c': color, transform: `translateY(-50%) rotate(${ang}deg)` });
  e.animate([{ opacity: 0, transform: `translateY(-50%) rotate(${ang}deg) scaleX(.2)` }, { opacity: 0.9, transform: `translateY(-50%) rotate(${ang}deg) scaleX(1)`, offset: 0.3 }, { opacity: 0, transform: `translateY(-50%) rotate(${ang}deg) scaleX(1.05)` }],
    { duration: 900, easing: 'ease-out', fill: 'both' });
  gone(e, 950);
}

export function playFx(ev) {
  if (!getScene() || !fxLayer) return;
  const color = colorOf(ev.dmgType, ev.heal);
  if (ev.kind === 'number') {
    for (const tg of ev.targets || []) {
      const p = tokenAt(tg.to);
      if (p) { floatText(p.x, p.y - p.r, ev.text, ev.heal ? 'heal' : 'dmg'); if (!ev.heal && ev.text !== '0') shake(tg.to); }
    }
    return;
  }
  const from = ev.from ? tokenAt(ev.from) : null;
  const outcome = (tg, at) => setTimeout(() => {
    const p = tokenAt(tg.to);
    if (!p) return;
    if (tg.save === 'pass') floatText(p.x, p.y - p.r, 'Resistiu', 'miss');
    else if (tg.hit === false) floatText(p.x, p.y - p.r, 'Errou', 'miss');
    else if (tg.crit) floatText(p.x, p.y - p.r, 'Crítico!', 'crit');
    if (tg.hit !== false || tg.save === 'fail') shake(tg.to);
  }, at);
  const targets = ev.targets || [];
  if (ev.kind === 'burst' || ev.kind === 'cone' || ev.kind === 'line' || (ev.area && ev.point)) {
    if (ev.kind === 'cone' || ev.kind === 'line') { if (from) shapeFlash(ev.kind, from, ev.point, ev.area, color); }
    else if (ev.area?.shape === 'cube') { const s = px(ev.area.size); const e = el('fx-cube', ev.point.x, ev.point.y, { width: s + 'px', height: s + 'px', '--c': color }); gone(e, 950); }
    else if (ev.kind === 'pillar') pillar(ev.point.x, ev.point.y + px(ev.area.size), px(ev.area.size), color);
    else burst(ev.point.x, ev.point.y, px(ev.area?.size || 3), color, from ? 250 : 0);
    if (from && ev.kind === 'burst') projectile(from, ev.point, color, 'bolt', 0);
    targets.forEach((tg) => outcome(tg, 600));
    return;
  }
  targets.forEach((tg, i) => {
    const p = tokenAt(tg.to);
    if (!p) return;
    const delay = i * 160;
    if (ev.kind === 'melee') { slash(p.x, p.y, p.r, color, delay); outcome(tg, delay + 250); return; }
    if (ev.kind === 'heal') { heal(p.x, p.y, p.r, delay); return; }
    if (ev.kind === 'pillar') { pillar(p.x, p.y + p.r, p.r, color, delay); outcome(tg, delay + 400); return; }
    // à distância: o projétil sai do atacante (sem atacante no mapa, cai do alto)
    const a = from || { x: p.x, y: p.y - 6 * p.r };
    const at = projectile(a, p, color, ev.kind === 'ranged' ? 'ranged' : ev.kind === 'beam' ? 'beam' : 'bolt', delay);
    if (tg.hit !== false && ev.kind !== 'ranged') burst(p.x, p.y, p.r * 0.9, color, at);
    outcome(tg, at);
  });
}

// ------------------------------------------------------------------ mira
let aiming = null;
// opts: { title, count (alvos; 1 = um clique), area: { shape, size, width }, from: tokenId, allowSelf }
export function pickTarget(opts) {
  if (aiming) aiming.cancel();
  if (!getScene()) { toast('Nenhuma cena aberta no mapa', 'error'); return Promise.resolve(null); }
  document.body.dispatchEvent(new CustomEvent('show-map'));
  if (leave3d()) toast('A mira usa a vista 2D do mapa', 'info', 2500);
  return new Promise((resolve) => {
    const chosen = [];
    const count = Math.max(1, opts.count || 1);
    const overlay = h('div', { class: 'fx-aim' + (opts.area ? ' area' : '') });
    const info = h('span', {});
    const done = h('button', { class: 'btn sm primary', type: 'button', hidden: true }, 'Pronto');
    const banner = h('div', { class: 'fx-banner' }, icon('alvo', 'fx-banner-ic'), info, done,
      h('button', { class: 'btn sm ghost', type: 'button', onclick: () => finish(null) }, 'Cancelar'));
    const preview = h('div', { class: 'fx-preview' });
    fxLayer.append(preview);
    vp.append(overlay, banner);
    const marks = new Map();
    const draw = () => {
      info.textContent = opts.area ? `${opts.title}: clique onde a área vai cair` : count > 1
        ? `${opts.title}: escolha até ${count} alvo${count > 1 ? 's' : ''} (${chosen.length}/${count})`
        : `${opts.title}: clique no alvo`;
      done.hidden = !(count > 1 && chosen.length);
      for (const [id, n] of marks) {
        const tok = tokensEl.querySelector(`.token[data-id="${CSS.escape(id)}"]`);
        if (tok) tok.dataset.aimed = String(n);
      }
    };
    const clearMarks = () => tokensEl.querySelectorAll('.token[data-aimed], .token.fx-in').forEach((t) => { delete t.dataset.aimed; t.classList.remove('fx-in'); });
    const finish = (res) => {
      overlay.remove(); banner.remove(); preview.remove(); clearMarks();
      document.removeEventListener('keydown', onKey, true);
      aiming = null;
      resolve(res);
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); finish(null); } };
    document.addEventListener('keydown', onKey, true);
    aiming = { cancel: () => finish(null) };
    const hit = (pt) => {
      let best = null;
      for (const t of getScene().tokens) {
        const p = tokenAt(t.id);
        const d = Math.hypot(pt.x - p.x, pt.y - p.y);
        if (d <= p.r * 1.05 && (!best || d < best.d)) best = { id: t.id, d };
      }
      return best?.id || null;
    };
    const origin = () => (opts.from ? tokenAt(opts.from) : null);
    const showArea = (pt) => {
      const a = opts.area;
      const o = origin() || pt;
      const L = px(a.size);
      preview.className = 'fx-preview ' + a.shape;
      if (a.shape === 'cone' || a.shape === 'line') {
        const ang = Math.atan2(pt.y - o.y, pt.x - o.x) * 180 / Math.PI;
        Object.assign(preview.style, { left: o.x + 'px', top: o.y + 'px', width: L + 'px', height: (a.shape === 'line' ? px(a.width || 1.5) : L) + 'px', transform: `translateY(-50%) rotate(${ang}deg)` });
      } else if (a.shape === 'cube') Object.assign(preview.style, { left: pt.x + 'px', top: pt.y + 'px', width: L + 'px', height: L + 'px', transform: 'translate(-50%, -50%)' });
      else Object.assign(preview.style, { left: pt.x + 'px', top: pt.y + 'px', width: 2 * L + 'px', height: 2 * L + 'px', transform: 'translate(-50%, -50%)' });
      for (const t of getScene().tokens) {
        const p = tokenAt(t.id);
        const inside = (t.id !== opts.from || ['sphere', 'cylinder', 'cube'].includes(a.shape)) && inArea(a, o, pt, p, p.r, grid());
        tokensEl.querySelector(`.token[data-id="${CSS.escape(t.id)}"]`)?.classList.toggle('fx-in', inside);
      }
    };
    overlay.addEventListener('pointermove', (e) => { if (opts.area) showArea(toMapPoint(e.clientX, e.clientY)); });
    overlay.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); });
    overlay.addEventListener('click', (e) => {
      e.stopPropagation();
      const pt = toMapPoint(e.clientX, e.clientY);
      if (opts.area) { showArea(pt); setTimeout(() => finish({ point: pt, targets: [] }), 60); return; }
      const id = hit(pt);
      if (!id) return;
      if (id === opts.from && !opts.allowSelf) return toast('Escolha outro alvo', 'info', 1500);
      chosen.push(id);
      marks.set(id, (marks.get(id) || 0) + 1);
      if (chosen.length >= count) return finish({ targets: chosen });
      draw();
    });
    done.addEventListener('click', () => finish({ targets: chosen }));
    draw();
  });
}

// ------------------------------------------------------------------ jogador: atacar e conjurar com alvo
const myToken = (c) => getScene()?.tokens.find((t) => t.characterId === c.id) || null;
export async function aimAttack(c, a) {
  const pick = await pickTarget({ title: a.name, count: 1, from: myToken(c)?.id });
  if (!pick) return;
  const adv = app.advMode;
  const r = await emit('fx:attack', { charId: c.id, name: a.name, toHit: a.toHit, damage: a.damage, dmgType: a.dmgType || '', melee: !!a.melee, targets: pick.targets, adv });
  if (r) import('./core.js').then((m) => m.setAdv('normal'));
}
export async function aimMonsterAttack(tokenId, a, priv) {
  const pick = await pickTarget({ title: a.name, count: 1, from: tokenId });
  if (!pick) return;
  await emit('fx:attack', { tokenId, name: a.name, toHit: a.toHit ?? 0, damage: a.damage || '', dmgType: a.damageType || '', melee: /corpo a corpo|melee/i.test(a.text || ''), targets: pick.targets, private: !!priv, adv: app.advMode });
}

// escolher o círculo (magias de 1º círculo ou mais)
function chooseSlot(c, level, name) {
  return new Promise((resolve) => {
    const slots = (c.slots || []).map((s, i) => ({ lv: i + 1, left: s.max - s.used, max: s.max })).filter((s) => s.lv >= level && s.max > 0);
    if (!slots.length) { toast(`Sem espaços de ${level}º círculo ou maior (marque os espaços em Magias)`, 'error', 5000); return resolve(null); }
    let done = false;
    const m = openModal(`${name}: círculo`, h('div', { class: 'stack' },
      h('p', { class: 'muted small' }, 'Num círculo maior, a magia fica mais forte.'),
      h('div', { class: 'row gap wrap' }, slots.map((s) => h('button', {
        class: 'btn' + (s.lv === level ? ' primary' : ''), type: 'button', disabled: s.left <= 0,
        onclick: () => { done = true; m.close(); resolve(s.lv); },
      }, `${s.lv}º círculo`, h('small', { class: 'muted' }, ` · ${s.left}/${s.max}`))))),
    { onClose: () => { if (!done) resolve(null); } });
  });
}

export async function aimSpell(c, sp) {
  let slot = 0;
  if (sp.level > 0) { slot = await chooseSlot(c, sp.level, sp.name); if (!slot) return; }
  const plan = spellPlan(c, sp.id, slot, sp.level);
  if (!plan) return;
  const from = myToken(c)?.id;
  const pick = await pickTarget({
    title: sp.name, from, area: plan.area,
    count: plan.targets, allowSelf: plan.kind === 'heal',
  });
  if (!pick) return;
  const r = await emit('fx:spell', { charId: c.id, spellId: sp.id, slot, targets: pick.targets, point: pick.point, adv: app.advMode });
  if (r) import('./core.js').then((m) => m.setAdv('normal'));
}
export async function aimAction(c, action) {
  const plan = action === 'sopro' ? breathPlan(c) : spellPlan(c, 'hellish-rebuke', 2, 1);
  if (!plan) return;
  const pick = await pickTarget({ title: action === 'sopro' ? 'Arma de Sopro' : 'Repreensão Infernal', from: myToken(c)?.id, area: plan.area, count: 1 });
  if (!pick) return;
  await emit('fx:spell', { charId: c.id, action, targets: pick.targets, point: pick.point });
}

// ------------------------------------------------------------------ mestre: dano e cura para aplicar
const MODE = { full: 'Aplicar', half: 'Metade', double: 'Dobro', skip: 'Ignorar' };
let pendKey = '';
export function renderFxPending(state) {
  let box = $('#fx-pending');
  const list = app.isGM ? state.fxPending || [] : [];
  const key = JSON.stringify([list.map((e) => e.id), state.rules?.fxAuto]);
  if (key === pendKey) return;
  pendKey = key;
  if (!list.length) { box?.remove(); return; }
  if (!box) { box = h('div', { id: 'fx-pending', class: 'fx-pending', role: 'region', 'aria-label': 'Efeitos para aplicar' }); vp.parentElement.append(box); }
  setKids(box,
    h('div', { class: 'fxp-head' },
      h('b', {}, `Efeitos para aplicar (${list.length})`), h('span', { class: 'grow' }),
      h('button', { class: 'btn sm primary', type: 'button', title: 'Aplica cada um com a sugestão (resistência = metade, imunidade = nada)', onclick: () => emit('fx:apply', { id: 'all' }) }, 'Aplicar tudo')),
    h('div', { class: 'fxp-list' }, list.map((e) => h('div', { class: 'fxp-row ' + e.kind },
      h('div', { class: 'fxp-text' },
        h('b', {}, e.target), e.kind === 'heal' ? ` recupera ${e.amount} PV` : ` sofre ${e.amount}${e.type ? ' de ' + e.type : ''}`,
        h('small', { class: 'muted' }, ` · ${e.source}${e.note ? ' · ' + e.note : ''}`)),
      h('div', { class: 'fxp-btns' },
        ['full', 'half', 'double', 'skip'].filter((m) => e.kind === 'damage' || m === 'full' || m === 'skip').map((m) => h('button', {
          type: 'button', class: 'btn sm' + (m === e.suggest ? ' primary' : m === 'skip' ? ' ghost' : ''),
          title: m === e.suggest && e.note ? `Sugestão: ${e.note}` : MODE[m],
          onclick: () => emit('fx:apply', { id: e.id, mode: m }),
        }, m === 'full' ? 'Aplicar' : m === 'half' ? '½' : m === 'double' ? '×2' : '✕'))))) ));
}
