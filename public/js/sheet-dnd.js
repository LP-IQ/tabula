// Partes da ficha de D&D que usam as regras de dnd5e.mjs: a raça (com bônus e traços), as ações do
// turno, os recursos de classe e raça (Fúria, Ki…) e as caixas de texto extras.
import { icon } from './icons.js';
import { app, emit, doRoll, rollD20 } from './core.js';
import { h, toast, openModal, abilityMod, profBonus, debounce, setKids } from './util.js';
import { openSpellById, loadSpells } from './library.js';
import { aimAction } from './fx.js';
import {
  RACES, DRAGONS, ATTR_SHORT, SKILL_NAME, raceById, raceSummary, raceGrants, resourcesFor,
  BASIC_ACTIONS, classActions, attacksPerAction,
} from './dnd5e.mjs';

const ATTR_LONG = { str: 'Força', dex: 'Destreza', con: 'Constituição', int: 'Inteligência', wis: 'Sabedoria', cha: 'Carisma' };
const SKILL_ATTR = {
  acrobatics: 'dex', animal: 'wis', arcana: 'int', athletics: 'str', performance: 'cha', deception: 'cha', stealth: 'dex',
  history: 'int', intimidation: 'cha', insight: 'wis', investigation: 'int', medicine: 'wis', nature: 'int',
  perception: 'wis', persuasion: 'cha', sleight: 'dex', religion: 'int', survival: 'wis',
};
const skillTotal = (c, k) => abilityMod(c.attrs?.[SKILL_ATTR[k]]) + (c.skills?.[k] || 0) * profBonus(c.level);

// ------------------------------------------------------------------ raça
// Uma lista com as raças do Livro do Jogador (por grupo) e "Outra…" para escrever à mão
export function raceField(c) {
  const sel = h('select', { class: 'race-select', 'data-race': '', 'aria-label': 'Raça', title: 'Raça' });
  const groups = [...new Set(RACES.map((r) => r.base))];
  const fillSel = (cur) => {
    const custom = !cur.raceId && cur.race;
    setKids(sel,
      h('option', { value: '' }, 'Raça…'),
      groups.map((g) => h('optgroup', { label: g }, RACES.filter((r) => r.base === g).map((r) => h('option', { value: r.id }, r.name)))),
      custom ? h('option', { value: '__custom' }, `✎ ${cur.race}`) : null,
      h('option', { value: '__other' }, '✎ Outra (escrever)…'));
    sel.value = cur.raceId || (custom ? '__custom' : '');
  };
  fillSel(c);
  sel.addEventListener('change', () => {
    const cur = app.char(c.id);
    const v = sel.value;
    fillSel(cur);
    if (v === '__other') return otherRace(cur);
    if (v === '__custom' || !v) return;
    openRaceDialog(cur, v);
  });
  const gear = h('button', { class: 'btn ghost sm race-gear', type: 'button', title: 'Escolhas da raça e o que ela dá', 'aria-label': 'Escolhas da raça', onclick: () => {
    const cur = app.char(c.id);
    if (cur.raceId) openRaceDialog(cur, cur.raceId, true); else otherRace(cur);
  } }, icon('engrenagem'));
  const wrap = h('span', { class: 'race-field' }, sel, gear);
  wrap.refresh = (cur) => { if (document.activeElement !== sel) fillSel(cur); gear.hidden = !cur.raceId && !cur.race; };
  wrap.refresh(c);
  return wrap;
}

function otherRace(c) {
  const input = h('input', { value: c.raceId ? '' : c.race || '', placeholder: 'Ex.: Aasimar, Tabaxi, Genasi…', 'aria-label': 'Nome da raça' });
  const save = async () => {
    if (await emit('character:race', { id: c.id, raceId: '', text: input.value.trim() })) m.close();
  };
  const m = openModal('Outra raça', h('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); save(); } },
    h('p', { class: 'muted small' }, 'Para raças fora do Livro do Jogador. Os bônus e traços ficam por sua conta: ajuste os atributos e anote os traços em Características e talentos.'),
    input,
    h('div', { class: 'row gap' }, h('span', { class: 'grow' }), h('button', { class: 'btn primary', type: 'submit' }, 'Salvar'))));
}

function openRaceDialog(c, raceId, editing = false) {
  const race = raceById(raceId);
  const same = c.raceId === raceId;
  const choice = same ? { ...(c.raceChoice || {}) } : {};
  const ch = race.choose || {};
  // a ficha "guardou" os bônus da raça atual? (ficha antiga ligada à lista tem os bônus já somados à mão)
  const prevApplied = Object.keys(c.raceApplied?.abil || {}).length > 0;
  const apply = h('input', { type: 'checkbox', checked: same ? prevApplied || !c.raceApplied : true });
  const sum = h('div', { class: 'race-sum' });
  const abilLabel = h('span');
  const draw = () => {
    const g = raceGrants(race, choice);
    abilLabel.textContent = Object.entries(g.abil).map(([k, v]) => `${ATTR_SHORT[k]} +${v}`).join(', ') || 'nenhum';
    setKids(sum, summaryEl(raceSummary(race, choice)));
  };
  const picks = (n, list, key, label) => {
    const box = h('div', { class: 'race-picks' });
    const redraw = () => setKids(box, list.map(([k, name]) => {
      const on = (choice[key] || []).includes(k);
      return h('button', {
        type: 'button', class: 'chip' + (on ? ' on' : ''), 'aria-pressed': String(on),
        onclick: () => {
          const cur = choice[key] || [];
          choice[key] = on ? cur.filter((x) => x !== k) : [...cur, k].slice(-n);
          redraw(); draw();
        },
      }, name);
    }));
    redraw();
    return h('div', { class: 'stack tight' }, h('small', { class: 'muted' }, label), box);
  };
  const parts = [];
  if (ch.abil) parts.push(picks(ch.abil, Object.keys(ATTR_SHORT).filter((a) => !(ch.abilExcept || []).includes(a)).map((a) => [a, ATTR_LONG[a]]), 'abil', `Escolha ${ch.abil} atributos para +1`));
  if (ch.skills) parts.push(picks(ch.skills, Object.entries(SKILL_NAME), 'skills', `Escolha ${ch.skills === 1 ? '1 perícia' : `${ch.skills} perícias`}`));
  if (ch.dragon) {
    choice.dragon ||= 'vermelho';
    parts.push(h('label', { class: 'mini col' }, 'Ancestral dracônico',
      h('select', { onchange: (e) => { choice.dragon = e.target.value; draw(); } },
        DRAGONS.map(([k, name, dmg, shape]) => h('option', { value: k, selected: k === choice.dragon }, `${name} — ${dmg} (${shape})`)))));
  }
  const save = async () => {
    if (ch.abil && (choice.abil || []).length < ch.abil) return toast(`Escolha ${ch.abil} atributos`, 'error');
    if (ch.skills && (choice.skills || []).length < ch.skills) return toast(`Escolha ${ch.skills === 1 ? 'a perícia' : 'as perícias'}`, 'error');
    if (await emit('character:race', { id: c.id, raceId, choice, applyAbil: apply.checked })) {
      toast(`${race.name}: ficha atualizada`, 'ok');
      m.close();
    }
  };
  const m = openModal(race.name, h('div', { class: 'stack race-dialog' },
    ...parts,
    h('label', { class: 'mini toggle wrap' }, apply, h('span', {}, 'Somar os bônus de atributo (', abilLabel, ')')),
    h('p', { class: 'muted small' }, same && !prevApplied && c.raceApplied
      ? 'Esta ficha já tinha a raça escrita: os atributos provavelmente já incluem os bônus. Marque só se não incluírem.'
      : 'Desmarque se os valores de atributo da ficha já incluem os bônus da raça. Trocar de raça depois desfaz o que esta deu.'),
    sum,
    h('div', { class: 'row gap' }, h('span', { class: 'grow' }),
      h('button', { class: 'btn primary', type: 'button', onclick: save }, editing ? 'Salvar' : 'Escolher esta raça'))), { wide: true });
  draw();
}

function summaryEl(s) {
  if (!s) return null;
  const facts = [
    ['Atributos', s.abil], ['Tamanho', s.size], ['Deslocamento', s.speed], ['Visão no escuro', s.dark],
    ['Resistência', s.resist.join(', ')], ['Perícias', s.skills.join(', ')],
    ['Armas', s.weapons.join(', ')], ['Armaduras', s.armor.join(', ')], ['Ferramentas', s.tools], ['Idiomas', s.langs.join(', ')],
  ].filter(([, v]) => v);
  return h('div', { class: 'stack tight' },
    h('div', { class: 'race-facts' }, facts.map(([k, v]) => h('span', {}, h('b', {}, k + ': '), v))),
    s.traits.length ? h('ul', { class: 'trait-list' }, s.traits.map(([n, t]) => h('li', {}, h('b', {}, n + '. '), t))) : null);
}

// Traços da raça na ficha (dentro de Características e talentos)
export function raceTraitsBox(c) {
  const race = raceById(c.raceId);
  if (!race) return c.race ? h('p', { class: 'muted small' }, `${c.race}: anote os traços da raça abaixo.`) : null;
  return h('details', { class: 'sub race-traits', open: true }, h('summary', {}, `Traços de ${race.name}`), summaryEl(raceSummary(race, c.raceChoice)));
}

// ------------------------------------------------------------------ recursos
const RESET = { short: ['ampulheta', 'descanso curto'], long: ['lua', 'descanso longo'] };
export function resourcesBox(c, { patch }) {
  const defs = [...resourcesFor(c), ...(c.customRes || []).map((r) => ({ ...r, custom: true, src: 'Seu' }))];
  const usedOf = (r) => (r.custom ? r.used || 0 : c.resUsed?.[r.id] || 0);
  const use = (r, n) => emit('character:useRes', { id: c.id, res: r.id, n });
  const row = (r) => {
    const used = usedOf(r);
    const left = r.max === null ? null : r.max - used;
    let meter;
    if (r.max === null) meter = h('span', { class: 'res-inf', title: 'Usos ilimitados' }, '∞');
    else if (r.pool || r.max > 8) {
      meter = h('span', { class: 'res-pool' },
        h('button', { class: 'btn ghost sm', type: 'button', title: 'Gastar 1', 'aria-label': `Gastar 1 de ${r.name}`, disabled: left <= 0, onclick: () => use(r, 1) }, '−'),
        h('b', {}, String(left)), h('small', { class: 'muted' }, ` / ${r.max}`),
        h('button', { class: 'btn ghost sm', type: 'button', title: 'Devolver 1', 'aria-label': `Devolver 1 de ${r.name}`, disabled: used <= 0, onclick: () => use(r, -1) }, '+'));
    } else {
      // bolinhas: cheias = usos que ainda restam
      meter = h('span', { class: 'res-pips' }, Array.from({ length: r.max }, (_, i) => {
        const full = i < left;
        return h('button', {
          type: 'button', class: 'pip' + (full ? ' on' : ''), title: full ? 'Disponível (clique para gastar)' : 'Gasto (clique para recuperar)',
          'aria-label': `${r.name} ${i + 1}: ${full ? 'disponível' : 'gasto'}`, onclick: () => use(r, full ? 1 : -1),
        });
      }));
    }
    const [ico, label] = RESET[r.reset];
    return h('div', { class: 'res-row' },
      h('div', { class: 'res-head' },
        h('b', {}, r.name), r.die ? h('span', { class: 'tag' }, r.die) : null,
        h('small', { class: 'muted' }, ` ${r.src}`),
        h('span', { class: 'grow' }),
        meter,
        h('span', { class: 'res-reset', title: `Volta no ${label}`, 'aria-label': `Volta no ${label}` }, icon(ico)),
        r.custom ? h('button', { class: 'btn ghost sm', type: 'button', title: 'Apagar', 'aria-label': `Apagar ${r.name}`,
          onclick: () => patch(c, { customRes: app.char(c.id).customRes.filter((x) => x.id !== r.id) }) }, '✕') : null),
      r.info ? h('div', { class: 'muted small' }, r.info) : null);
  };
  const addCustom = () => {
    const name = h('input', { placeholder: 'Ex.: Dados de Superioridade', 'aria-label': 'Nome' });
    const max = h('input', { type: 'number', class: 'num', min: '1', max: '999', value: '1', 'aria-label': 'Usos' });
    const reset = h('select', { 'aria-label': 'Volta no' }, h('option', { value: 'short' }, 'descanso curto'), h('option', { value: 'long', selected: true }, 'descanso longo'));
    const ok = async () => {
      if (!name.value.trim()) return name.focus();
      const cur = app.char(c.id);
      if (await patch(c, { customRes: [...(cur.customRes || []), { name: name.value.trim(), max: Number(max.value) || 1, used: 0, reset: reset.value }] })) m.close();
    };
    const m = openModal('Novo recurso', h('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); ok(); } },
      h('p', { class: 'muted small' }, 'Para habilidades de subclasse, talentos ou itens com usos por dia.'),
      h('label', { class: 'mini col' }, 'Nome', name),
      h('div', { class: 'row gap wrap' }, h('label', { class: 'mini' }, 'Usos', max), h('label', { class: 'mini' }, 'Volta no', reset)),
      h('div', { class: 'row gap' }, h('span', { class: 'grow' }), h('button', { class: 'btn primary', type: 'submit' }, 'Criar'))));
  };
  return h('div', { class: 'stack res-box' },
    defs.length ? defs.map(row) : h('p', { class: 'muted small' }, 'Escolha a classe e a raça para aparecerem Fúria, Ki, Inspiração de Bardo, Arma de Sopro e outros usos por descanso.'),
    h('div', { class: 'row gap wrap' },
      h('button', { class: 'btn sm', type: 'button', onclick: addCustom }, icon('mais'), ' Recurso'),
      h('span', { class: 'grow' }),
      h('button', { class: 'btn ghost sm', type: 'button', title: 'Recupera os usos que voltam no descanso curto', onclick: () => emit('character:restRes', { id: c.id, kind: 'short' }).then((r) => r && toast('Recursos do descanso curto recuperados', 'ok')) }, icon('ampulheta'), ' Curto'),
      h('button', { class: 'btn ghost sm', type: 'button', title: 'Recupera todos os usos', onclick: () => emit('character:restRes', { id: c.id, kind: 'long' }).then((r) => r && toast('Todos os recursos recuperados', 'ok')) }, icon('lua'), ' Longo')));
}
export const resourcesKey = (c) => JSON.stringify([c.classes, c.class, c.level, c.attrs, c.raceId, c.raceChoice, c.resUsed, c.customRes]);

// ------------------------------------------------------------------ ações no turno
let spells = null;
let spellsWaiting = null;
function spellsByTime() {
  if (spells) return spells;
  if (!spellsWaiting) spellsWaiting = loadSpells().then((list) => { spells = list; document.dispatchEvent(new CustomEvent('tabula:spells')); }).catch(() => {});
  return null;
}
const KIND = [
  ['action', 'a', 'Ação'], ['bonus', 'b', 'Ação bônus'], ['reaction', 'r', 'Reação'], ['free', null, 'Sem custo de ação'],
];

export function turnBox(c, { patch }) {
  const turn = c.turnUsed || {};
  const all = [...BASIC_ACTIONS, ...classActions(c)];
  const resList = resourcesFor(c);
  const leftOf = (id) => { const r = resList.find((x) => x.id === id); return r ? (r.max === null ? Infinity : r.max - (c.resUsed?.[id] || 0)) : 0; };
  // magias da ficha que se conjuram com ação bônus ou reação
  const book = spellsByTime();
  if (book) {
    for (const sp of c.spellbook || []) {
      const s = book.find((x) => x.id === sp.id);
      if (!s?.t) continue;
      const kind = s.t.startsWith('1 ação bônus') ? 'bonus' : s.t.startsWith('1 reação') ? 'reaction' : null;
      if (kind) all.push({ id: 'sp-' + sp.id, kind, name: sp.name, spell: sp.id, src: s.l ? `${s.l}º círculo` : 'truque', text: s.t.replace(/^1 reação, que você realiza /, 'Reação: ') });
    }
  }
  const mark = (kind) => {
    const k = KIND.find(([x]) => x === kind)?.[1];
    if (k && !app.char(c.id).turnUsed?.[k]) patch(c, { turnUsed: { ...app.char(c.id).turnUsed, [k]: true } });
  };
  const run = async (a) => {
    const cur = app.char(c.id);
    if (a.res) {
      const ok = await emit('character:useRes', { id: c.id, res: a.res, n: a.cost || 1, say: a.name });
      if (!ok) return;
    }
    if (a.pool) {
      const r = resList.find((x) => x.id === a.pool);
      const left = r.max - (cur.resUsed?.[r.id] || 0);
      const n = await askNumber(`${a.name}`, `Quantos pontos? Restam ${left}.`, Math.min(5, left), left);
      if (!n) return;
      if (!(await emit('character:useRes', { id: c.id, res: r.id, n, say: a.name }))) return;
    }
    if (a.skill) rollD20(skillTotal(cur, a.skill), `${a.name} — ${SKILL_NAME[a.skill]}`);
    if (a.roll) {
      const r = await doRoll(a.roll, `${a.name}${a.dmgType ? ` — ${a.dmgType}` : ''}`);
      if (r && a.heal) {
        const now = app.char(c.id);
        const hp = Math.min(now.hpMax, Math.max(0, now.hp) + r.total);
        patch(c, { hp });
        toast(hp > now.hp ? `${now.name} recupera ${hp - now.hp} PV` : `${now.name} já está com os PV cheios`, 'ok');
      }
    }
    if (a.spell) openSpellById(a.spell, a.name);
    mark(a.kind);
  };
  const atk = attacksPerAction(c);
  const chip = (a) => {
    const left = a.res ? leftOf(a.res) : null;
    const name = a.id === 'atacar' && atk > 1 ? `Atacar (${atk} ataques)` : a.name;
    return h('button', {
      type: 'button', class: 'act' + (a.src ? ' special' : '') + (left === 0 ? ' empty' : ''), title: a.text,
      onclick: () => run(a),
    }, h('span', {}, name),
    left !== null && left !== Infinity ? h('small', { class: 'act-left' }, `${left}`) : null,
    a.roll ? h('small', { class: 'act-roll' }, icon('d20'), a.roll) : null);
  };
  const speed = c.speed || '9 m';
  return h('div', { class: 'turn-box' },
    h('div', { class: 'turn-track' },
      KIND.slice(0, 3).map(([kind, k, label]) => h('button', {
        type: 'button', class: 'turn-pip' + (turn[k] ? ' used' : ''), 'aria-pressed': String(!!turn[k]),
        title: turn[k] ? `${label} já usada neste turno (clique para desmarcar)` : `${label} disponível`,
        onclick: () => patch(c, { turnUsed: { ...app.char(c.id).turnUsed, [k]: !turn[k] } }),
      }, h('i'), label)),
      h('span', { class: 'muted small turn-move', title: 'Deslocamento (com Disparada, o dobro)' }, icon('passos'), ` ${speed}`),
      h('span', { class: 'grow' }),
      h('button', { type: 'button', class: 'btn ghost sm', title: 'Novo turno: ação, ação bônus e reação voltam (no combate, voltam sozinhas na sua vez)', 'aria-label': 'Novo turno', onclick: () => patch(c, { turnUsed: { a: false, b: false, r: false } }) }, icon('girar'))),
    KIND.map(([kind, k, label]) => {
      const list = all.filter((a) => a.kind === kind);
      if (!list.length) return null;
      const basic = list.filter((a) => !a.src);
      const special = list.filter((a) => a.src);
      return h('div', { class: 'turn-group' + (k && turn[k] ? ' spent' : '') },
        h('div', { class: 'turn-label' }, label),
        h('div', { class: 'act-row' }, basic.map(chip)),
        special.length ? h('div', { class: 'act-list' }, special.map((a) => h('div', { class: 'act-line' },
          h('span', { class: 'act-btns' }, chip(a),
            a.id === 'sopro' || a.id === 'repreensao' ? h('button', {
              type: 'button', class: 'btn ghost sm aim', title: 'No mapa: escolha a área ou o alvo; a mesa rola as resistências e o dano',
              'aria-label': `${a.name} no mapa`, onclick: () => { aimAction(app.char(c.id), a.id).then(() => mark(a.kind)); },
            }, icon('alvo')) : null),
          h('span', { class: 'muted small' }, a.src ? h('b', {}, a.src + ' · ') : null, a.text)))) : null);
    }));
}
export const turnKey = (c) => JSON.stringify([c.classes, c.class, c.level, c.attrs, c.raceId, c.raceChoice, c.resUsed, c.turnUsed, c.speed, c.skills, (c.spellbook || []).map((s) => s.id), !!spells]);

function askNumber(title, text, value, max) {
  return new Promise((resolve) => {
    let done = false;
    const input = h('input', { type: 'number', class: 'num', min: '1', max: String(max), value: String(value), 'aria-label': text });
    const ok = () => { const n = Math.min(max, Math.max(0, Math.round(Number(input.value) || 0))); done = true; m.close(); resolve(n || null); };
    const m = openModal(title, h('form', { class: 'stack', onsubmit: (e) => { e.preventDefault(); ok(); } },
      h('label', { class: 'mini' }, text, input),
      h('div', { class: 'row gap' }, h('span', { class: 'grow' }), h('button', { class: 'btn primary', type: 'submit' }, 'Usar'))),
    { onClose: () => { if (!done) resolve(null); } });
    input.select();
  });
}

// ------------------------------------------------------------------ caixas de texto extras
const boxSenders = new Map();
export function extraBoxes(c, { patch }) {
  const list = c.extraBoxes || [];
  const save = (id, f, v) => {
    const cur = app.char(c.id).extraBoxes || [];
    patch(c, { extraBoxes: cur.map((b) => (b.id === id ? { ...b, [f]: v } : b)) });
  };
  const sender = (id) => {
    if (!boxSenders.has(c.id + id)) boxSenders.set(c.id + id, debounce((v) => save(id, 'text', v), 700));
    return boxSenders.get(c.id + id);
  };
  return h('div', { class: 'stack extra-boxes' },
    list.map((b) => {
      const ta = h('textarea', { rows: 5, value: b.text, 'aria-label': b.title || 'Texto', placeholder: 'Escreva aqui…' });
      ta.addEventListener('input', () => sender(b.id)(ta.value));
      ta.addEventListener('blur', () => sender(b.id).flush(ta.value));
      return h('details', { class: 'block extra-box', open: true },
        h('summary', {}, b.title || 'Caixa de texto'),
        h('div', { class: 'row gap' },
          h('input', { value: b.title, placeholder: 'Título (ex.: Antecedente, Aliados, Objetivos)', 'aria-label': 'Título da caixa', class: 'grow', onchange: (e) => save(b.id, 'title', e.target.value) }),
          h('button', { class: 'btn ghost sm', type: 'button', title: 'Apagar esta caixa', 'aria-label': 'Apagar esta caixa',
            onclick: () => { if (!b.text || confirm(`Apagar a caixa "${b.title || 'Caixa de texto'}"?`)) patch(c, { extraBoxes: app.char(c.id).extraBoxes.filter((x) => x.id !== b.id) }); } }, '✕')),
        ta);
    }),
    list.length < 12 ? h('button', { class: 'btn sm add-box', type: 'button',
      onclick: () => patch(c, { extraBoxes: [...(app.char(c.id).extraBoxes || []), { title: '', text: '' }] }) }, icon('mais'), ' Caixa de texto') : null);
}
export const boxesKey = (c) => JSON.stringify((c.extraBoxes || []).map((b) => [b.id, b.title, b.text]));
