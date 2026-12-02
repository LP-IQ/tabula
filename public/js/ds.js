// Deep Space — sistema criado por João Salvador, inspirado em outros sistemas de RPG. Aqui: dados, ficha,
// teste de d10, trilhas e itens da nave.
// Os nomes, profissões e itens vêm de /data/deepspace.json (o mesmo arquivo que o servidor usa).
import { icon } from './icons.js';
import { app, emit, bus } from './core.js';
import { h, debounce, chooseAndUpload, avatar, isEditingIn, toast, setKids, openModal } from './util.js';
import { focusToken } from './map.js';
import { modelControls } from './model-ui.js';
import { openWindow, isMobile } from './windows.js';

// ------------------------------------------------------------------ dados
export let DSD = null;
let LABEL = {}, PROF = {}, ITEM = {}, SKILL_GROUP = {};
export async function loadDs() {
  if (DSD) return DSD;
  const r = await fetch('/data/deepspace.json');
  DSD = await r.json();
  LABEL = Object.fromEntries([...DSD.attrs, ...DSD.groups.flatMap((g) => g.items)]);
  PROF = Object.fromEntries(DSD.professions.map((p) => [p.id, p]));
  ITEM = Object.fromEntries(DSD.items.map((i) => [i.id, i]));
  SKILL_GROUP = Object.fromEntries(DSD.groups.flatMap((g) => g.items.map(([k]) => [k, g.label])));
  return DSD;
}
export const isDS = () => app.state?.campaign?.system === 'deepspace';
export const dsLabel = (k) => LABEL[k] || k;
export const profName = (id) => PROF[id]?.name || '';

const profSkills = (ds) => PROF[ds?.prof]?.skills || [];
export const specsOf = (ds) => new Set([...(ds?.attrs || []), ...profSkills(ds), ...(ds?.bonus || [])]);
export function penaltyOf(tracks) {
  let p = 0;
  for (const [k, , v] of DSD.health) if (tracks?.health?.includes(k)) p += v;
  for (const [k, , v] of DSD.sanity) if (tracks?.sanity?.includes(k)) p += v;
  return p;
}
// O mapa mostra a trilha de Saúde como barra; "Inconsciente" derruba o token
export function dsVitals(tracks) {
  const n = tracks?.health?.length || 0;
  return { hp: tracks?.health?.includes('inconsciente') ? 0 : 6 - n, hpMax: 6 };
}
const hasItem = (c, id) => (c?.items || []).some((it) => it.ds === id && (it.qty || 0) > 0);
const DCS = () => DSD.difficulties.map(([v]) => v);
const dcName = (v) => (DSD.difficulties.find(([x]) => x === v) || [, String(v)])[1];
function easier(dc) {
  const l = DCS();
  const i = l.indexOf(dc);
  return i > 0 ? l[i - 1] : dc;
}
const sign = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '');
export const accessLabel = (lvl) => (lvl === 'E' ? 'Especial' : lvl ? `Nível ${lvl}` : 'Sem acesso');

// Item do guia pronto para a mochila
export function catalogItem(id) {
  const it = ITEM[id];
  return { name: it.name, kind: 'ferramenta', desc: it.desc, ds: it.id, charges: it.charges || 0, chargesMax: it.charges || 0, qty: 1 };
}

// ------------------------------------------------------------------ peças reaproveitadas
// Uma trilha (Saúde ou Sanidade): caixas na ordem da ficha, com a penalidade de cada uma
export function trackBox(kind, marks, onToggle, { readOnly = false } = {}) {
  const list = kind === 'health' ? DSD.health : DSD.sanity;
  return h('div', { class: `ds-track ${kind}` },
    h('div', { class: 'ds-track-title' }, kind === 'health' ? 'Saúde' : 'Sanidade'),
    list.map(([k, name, pen, star]) => {
      const on = marks.includes(k);
      const row = h(readOnly ? 'div' : 'button', {
        class: 'ds-mark' + (on ? ' on' : ''), type: readOnly ? null : 'button',
        'aria-pressed': readOnly ? null : String(on), title: star ? 'O asterisco tem uma regra própria: confira com o mestre.' : null,
        onclick: readOnly ? null : () => onToggle(on ? marks.filter((x) => x !== k) : [...marks, k]),
      },
      h('span', { class: 'ds-box', 'aria-hidden': 'true' }),
      h('span', { class: 'grow' }, name, star ? h('sup', { class: 'ds-star' }, star) : null),
      pen ? h('span', { class: 'ds-pen' }, `(${pen})`) : null);
      return row;
    }));
}

// Cartão de quem não pode editar (ficha de outro jogador)
export function dsViewCard(c) {
  const owner = c.ownerId ? app.user(c.ownerId) : null;
  return h('div', { class: 'view-card ds-view' },
    h('div', { class: 'row gap' },
      avatar(c.img, c.name, owner?.color, 64),
      h('div', { class: 'stack' },
        h('b', { class: 'view-name' }, c.name),
        h('span', { class: 'muted small' }, profName(c.ds?.prof) || 'Tripulante'),
        owner ? h('span', { class: 'muted tiny' }, `de ${owner.name}`) : null)),
    c.ds?.look ? h('p', { class: 'small ds-look-view' }, c.ds.look) : null,
    trackBox('health', c.ds?.health || [], null, { readOnly: true }));
}

// ------------------------------------------------------------------ a ficha
export function createDsSheet(pane, opts = {}) {
  let currentId = opts.fixedId || localStorage.getItem('tabula.sheet') || null;
  let builtFor = null;
  const keys = {};
  // teste que está sendo montado nesta ficha
  const test = { attr: null, skill: null, dc: 6, mod: 0, useTool: true, useKit: false };

  const STATUS = { editing: '✎ Editando…', saving: 'Salvando…', saved: '✓ Salvo', error: '⚠ Não salvou' };
  let pending = 0;
  function setStatus(kind) {
    const el = pane.querySelector('.save-status');
    if (el) { el.dataset.kind = kind; el.textContent = STATUS[kind]; }
  }
  function patch(c, p) {
    pending += 1;
    setStatus('saving');
    return emit('character:update', { id: c.id, patch: p }).then((r) => {
      pending -= 1;
      if (!pending) setStatus(r ? 'saved' : 'error');
      return r;
    });
  }
  const dsPatch = (c, p) => patch(c, { ds: p });
  const cur = () => app.char(builtFor);

  const senders = new Map();
  function textField(c, key, attrs, get, toPatch) {
    const el = h(attrs.rows ? 'textarea' : 'input', { ...attrs, 'data-key': key });
    if (!senders.has(key)) senders.set(key, debounce((id, v) => patch({ id }, toPatch(v)), 700));
    el.addEventListener('input', () => { setStatus('editing'); senders.get(key)(c.id, el.value); });
    el.addEventListener('blur', () => senders.get(key).flush(c.id, el.value));
    el._get = get;
    return el;
  }

  function paste(url) {
    const c = cur();
    if (!c) return false;
    patch(c, { img: url }).then((r) => r && toast('Imagem colada na ficha', 'ok'));
    return true;
  }
  function open(id) {
    currentId = id;
    if (!opts.fixedId) localStorage.setItem('tabula.sheet', id);
    if (app.state) render(app.state);
  }

  // ---------------------------------------------- partes que redesenham sozinhas
  const slotOf = (id) => pane.querySelector(`[data-sx="${id}"]`);
  function redraw(id, key, make) {
    const el = slotOf(id);
    if (!el || isEditingIn(el) || keys[id] === key) return;
    keys[id] = key;
    setKids(el, make());
  }

  function stripBox(c) {
    const chars = available();
    if (chars.length < 2 || opts.fixedId) return h('span');
    return h('div', { class: 'char-strip', role: 'tablist', 'aria-label': 'Escolher ficha' }, chars.map((x) => {
      const owner = x.ownerId ? app.user(x.ownerId) : null;
      return h('button', {
        class: 'char-pick' + (x.id === c.id ? ' on' : ''), role: 'tab', 'aria-selected': String(x.id === c.id),
        title: owner ? `${x.name} — ${owner.name}` : `${x.name} (sem dono)`, onclick: () => open(x.id),
      }, avatar(x.img, x.name, owner?.color, 40), h('span', {}, x.name));
    }));
  }

  function profBox(c) {
    const ds = c.ds || {};
    const prof = PROF[ds.prof];
    const key = hasItem(c, 'especial');
    const sel = h('select', {
      'aria-label': 'Profissão',
      onchange: async (e) => {
        const id = e.target.value;
        if (ds.prof && id !== ds.prof && !confirm(`Trocar a profissão para ${id ? PROF[id].name : 'nenhuma'}?\n\nAs especializações da profissão mudam junto. Ferramentas que você já tem continuam na mochila.`)) {
          e.target.value = ds.prof;
          return;
        }
        const r = await emit('ds:profession', { charId: c.id, prof: id });
        if (r?.added?.length) toast(`Na mochila: ${r.added.join(', ')}`, 'ok', 5000);
      },
    }, h('option', { value: '' }, '— escolha a profissão —'),
    DSD.professions.map((p) => h('option', { value: p.id, selected: p.id === ds.prof }, p.name)));
    const access = app.isGM
      ? h('label', { class: 'mini', title: 'Nível de acesso às áreas da nave (a profissão define; o mestre pode mudar)' }, 'Acesso',
        h('select', { 'aria-label': 'Nível de acesso', onchange: (e) => dsPatch(c, { access: e.target.value }) },
          [['', '—'], ['A', 'A'], ['B', 'B'], ['C', 'C']].map(([v, l]) => h('option', { value: v, selected: v === (ds.access || '') }, l))))
      : h('span', { class: 'ds-access', title: 'Nível de acesso às áreas da nave' }, `Acesso ${ds.access || '—'}`);
    return h('div', { class: 'stack ds-prof' },
      h('div', { class: 'row gap wrap' },
        h('label', { class: 'mini grow' }, 'Profissão', sel),
        access,
        key ? h('span', { class: 'ds-access special', title: 'Tem a Chave de Autorização Especial' }, '✦ Especial') : null),
      prof ? h('p', { class: 'muted small' },
        `Especializações da profissão: ${prof.skills.map(dsLabel).join(', ')}. Ferramentas iniciais: ${prof.tools.map((t) => ITEM[t]?.name).join(', ')}.`) : null);
  }

  // Monta o teste: atributo + perícia/habilidade/sentido, dificuldade, modificador e itens
  function testBox(c) {
    const ds = c.ds || {};
    const sp = specsOf(ds);
    const pen = penaltyOf(ds);
    const chave = hasItem(c, 'chave') && ITEM.chave.lowers.includes(test.skill);
    const kit = (c.items || []).find((x) => x.ds === 'kitps');
    let bonus = 0;
    if (test.attr && sp.has(test.attr)) bonus += 1;
    if (test.skill && sp.has(test.skill)) bonus += 1;
    const total = bonus + pen + (Number(test.mod) || 0);
    const dc = chave && test.useTool ? easier(test.dc) : test.dc;
    const need = Math.min(11, dc + 1 - total);
    const what = [test.attr && dsLabel(test.attr), test.skill && dsLabel(test.skill)].filter(Boolean).join(' + ');
    const roll = async () => {
      if (!test.attr && !test.skill) return toast('Toque num atributo e numa perícia, habilidade ou sentido', 'error');
      const r = await emit('ds:test', {
        charId: c.id, attr: test.attr, skill: test.skill, dc: test.dc, mod: Number(test.mod) || 0,
        useTool: test.useTool, useKit: test.useKit && test.skill === 'medicina', private: app.privateRolls,
      });
      if (r) { test.useKit = false; test.mod = 0; rerenderTest(); }
    };
    const chip = (k, empty) => h('span', { class: 'ds-pick' + (k ? ' on' : '') }, k
      ? [dsLabel(k), sp.has(k) ? h('b', { class: 'ds-plus' }, ' +1') : null]
      : empty);
    return h('div', { class: 'ds-test' },
      h('div', { class: 'ds-test-head' },
        h('span', { class: 'ds-test-title' }, 'Teste'),
        chip(test.attr, 'atributo'), h('span', { class: 'muted' }, '+'), chip(test.skill, 'perícia · habilidade · sentido')),
      h('div', { class: 'seg ds-dc', role: 'group', 'aria-label': 'Dificuldade' },
        DSD.difficulties.map(([v, l]) => h('button', {
          class: 'seg-btn' + (test.dc === v ? ' on' : ''), title: `${l}: o total precisa passar de ${v}`,
          onclick: () => { test.dc = v; rerenderTest(); },
        }, h('span', {}, l.replace(/[“”]/g, '')), h('small', {}, String(v))))),
      h('div', { class: 'row gap wrap' },
        h('label', { class: 'mini', title: 'Outros bônus ou penalidades que o mestre der' }, 'Outros',
          h('input', { type: 'number', class: 'num', min: '-10', max: '10', value: String(test.mod || 0), onchange: (e) => { test.mod = Number(e.target.value) || 0; rerenderTest(); } })),
        hasItem(c, 'chave') && ITEM.chave.lowers.includes(test.skill) ? h('label', { class: 'mini toggle' },
          h('input', { type: 'checkbox', checked: test.useTool, onchange: (e) => { test.useTool = e.target.checked; rerenderTest(); } }), '🔧 Chave Multifuncional (−1 grau)') : null,
        kit && test.skill === 'medicina' ? h('label', { class: 'mini toggle', title: 'Permite um 2º teste de Medicina no mesmo turno' },
          h('input', { type: 'checkbox', checked: test.useKit, disabled: !kit.charges, onchange: (e) => { test.useKit = e.target.checked; } }),
          `⚕ Super KitPS: 2º teste no turno (${kit.charges}/${kit.chargesMax})`) : null),
      h('div', { class: 'ds-test-foot' },
        h('div', { class: 'ds-formula' },
          h('b', {}, `d10${sign(total) ? ' ' + sign(total) : ''}`),
          h('span', { class: 'muted' }, ` contra ${dcName(dc).replace(/[“”]/g, '')} (${dc})`),
          what ? h('div', { class: 'muted tiny' }, need > 10 ? 'Só passa com ajuda: nem um 10 no dado basta.' : need <= 1 ? 'Passa com qualquer resultado.' : `Passa tirando ${need} ou mais no dado.`) : null,
          pen ? h('div', { class: 'ds-penalty tiny' }, `Saúde e Sanidade: ${pen} em todo teste`) : null),
        h('button', { class: 'btn primary ds-roll', onclick: roll, disabled: !test.attr && !test.skill }, icon('d20'), ' Rolar d10')));
  }
  function rerenderTest() {
    const c = cur();
    if (!c) return;
    keys.test = null;
    keys.attrs = null;
    keys.skills = null;
    fillParts(c);
  }

  function attrsBox(c) {
    const ds = c.ds || {};
    const n = ds.attrs?.length || 0;
    return h('div', { class: 'ds-block' },
      h('div', { class: 'ds-block-title' }, h('span', {}, 'Atributos'),
        h('span', { class: 'ds-count' + (n > 2 ? ' over' : '') }, `${n} de 2 especializações`)),
      h('div', { class: 'ds-grid attrs' }, DSD.attrs.map(([k, name]) => row(c, k, name, (ds.attrs || []).includes(k), false,
        (on) => dsPatch(c, { attrs: on ? [...(ds.attrs || []), k] : (ds.attrs || []).filter((x) => x !== k) }), 'attr'))));
  }

  function skillsBox(c) {
    const ds = c.ds || {};
    const fromProf = new Set(profSkills(ds));
    const bonus = ds.bonus || [];
    return h('div', { class: 'ds-block' },
      h('div', { class: 'ds-block-title' }, h('span', {}, 'Perícias · Habilidades · Sentidos'),
        h('span', { class: 'ds-count' + (bonus.length > 1 ? ' over' : '') }, ds.prof ? `bônus: ${bonus.length} de 1` : 'escolha a profissão')),
      h('div', { class: 'ds-cols' }, DSD.groups.map((g) => h('div', { class: 'ds-col' },
        h('div', { class: 'ds-col-title' }, g.label),
        g.items.map(([k, name]) => row(c, k, name, fromProf.has(k) || bonus.includes(k), fromProf.has(k),
          (on) => dsPatch(c, { bonus: on ? [...bonus, k] : bonus.filter((x) => x !== k) }), 'skill'))))));
  }

  // Uma linha da ficha: a caixinha marca a especialização; o nome escolhe o que entra no teste
  function row(c, k, name, on, locked, toggle, slot) {
    const chosen = test[slot] === k;
    return h('div', { class: 'ds-row' + (on ? ' spec' : '') + (chosen ? ' chosen' : '') },
      h('button', {
        class: 'ds-box-btn' + (on ? ' on' : '') + (locked ? ' locked' : ''), type: 'button',
        'aria-pressed': String(on), 'aria-label': `${name}: especialização`,
        title: locked ? 'Especialização da profissão' : on ? 'Especialização (+1). Toque para tirar.' : 'Marcar como especialização (+1)',
        disabled: locked, onclick: () => toggle(!on),
      }, h('span', { class: 'ds-box', 'aria-hidden': 'true' })),
      h('button', {
        class: 'ds-name', type: 'button', title: `Usar ${name} no teste`,
        onclick: () => { test[slot] = chosen ? null : k; rerenderTest(); },
      }, name));
  }

  function tracksBox(c) {
    const ds = c.ds || {};
    const pen = penaltyOf(ds);
    return h('div', { class: 'ds-block' },
      h('div', { class: 'ds-tracks' },
        trackBox('health', ds.health || [], (next) => dsPatch(c, { health: next })),
        trackBox('sanity', ds.sanity || [], (next) => dsPatch(c, { sanity: next }))),
      h('p', { class: 'muted tiny' }, pen
        ? `As penalidades marcadas somam ${pen} em todos os testes. `
        : 'Marque o que acontecer com o personagem. As penalidades entram sozinhas nos testes. ',
      '* e **: regra do sistema, confira com o mestre.'));
  }

  function itemsBox(c) {
    const items = c.items || [];
    const others = app.state.characters.filter((x) => x.id !== c.id);
    const addSel = h('select', { 'aria-label': 'Item do guia' }, h('option', { value: '' }, '＋ Item do guia…'),
      DSD.items.map((it) => h('option', { value: it.id }, it.name)));
    addSel.addEventListener('change', async () => {
      const id = addSel.value;
      addSel.value = '';
      if (id) await emit('item:addMany', { charId: c.id, items: [catalogItem(id)] });
    });
    const newItem = () => {
      const name = h('input', { placeholder: 'Nome (ex.: Pé de cabra, Lanterna)', maxlength: '80', 'aria-label': 'Nome do item' });
      const desc = h('textarea', { rows: 3, placeholder: 'Para que serve, o que muda nos testes…', 'aria-label': 'Descrição' });
      const charges = h('input', { type: 'number', class: 'num', min: '0', max: '99', value: '0', 'aria-label': 'Cargas' });
      const m = openModal('Novo item', h('form', {
        class: 'stack',
        onsubmit: async (e) => {
          e.preventDefault();
          const n = Number(charges.value) || 0;
          if (await emit('item:save', { charId: c.id, item: { name: name.value, desc: desc.value, kind: 'outro', charges: n, chargesMax: n } })) m.close();
        },
      }, name, desc, h('label', { class: 'mini' }, 'Cargas (0 = não tem)', charges),
      h('button', { class: 'btn primary', type: 'submit' }, 'Pôr na mochila')));
    };
    return h('div', { class: 'ds-block' },
      h('div', { class: 'ds-block-title' }, h('span', {}, 'Itens'), h('span', { class: 'ds-count' }, items.length ? String(items.length) : '')),
      items.length ? h('ul', { class: 'ds-items' }, items.map((it) => h('li', {},
        h('details', {},
          h('summary', {},
            h('span', { class: 'grow' }, it.name, it.qty > 1 ? h('small', { class: 'muted' }, ` ×${it.qty}`) : null),
            it.chargesMax ? h('span', { class: 'ds-charges', title: `${it.charges} de ${it.chargesMax} cargas`, onclick: (e) => e.preventDefault() },
              Array.from({ length: it.chargesMax }, (_, i) => h('button', {
                class: 'pip' + (i < it.charges ? ' on' : ''), type: 'button',
                'aria-label': `Carga ${i + 1} de ${it.chargesMax}`, title: i < it.charges ? 'Carga (toque para gastar)' : 'Gasta (toque para recarregar)',
                onclick: () => emit('item:charges', { charId: c.id, itemId: it.id, value: i < it.charges ? i : i + 1 }),
              }))) : null),
          h('div', { class: 'stack ds-item-body' },
            it.desc ? h('p', { class: 'small' }, it.desc) : null,
            h('div', { class: 'row gap wrap' },
              others.length ? h('select', {
                'aria-label': `Passar ${it.name} para`,
                onchange: async (e) => {
                  const to = e.target.value;
                  e.target.value = '';
                  if (to) { const r = await emit('item:give', { charId: c.id, itemId: it.id, toCharId: to, qty: 1 }); if (r) toast(`${r.name} → ${r.to}`, 'ok'); }
                },
              }, h('option', { value: '' }, 'Passar para…'), others.map((x) => h('option', { value: x.id }, x.name))) : null,
              h('button', { class: 'btn ghost sm danger', onclick: () => confirm(`Jogar fora ${it.name}?`) && emit('item:delete', { charId: c.id, itemId: it.id }) }, 'Jogar fora'))))))) :
        h('p', { class: 'muted small' }, 'Nenhum item. A profissão dá as ferramentas iniciais.'),
      h('div', { class: 'row gap wrap' }, addSel, h('button', { class: 'btn sm', onclick: newItem }, '＋ Outro item')),
      h('p', { class: 'muted tiny' }, 'Faltou algum item? Converse com o mestre.'));
  }

  // ---------------------------------------------- construção
  function build(c) {
    builtFor = c.id;
    for (const k of Object.keys(keys)) delete keys[k];
    Object.assign(test, { attr: null, skill: null, mod: 0, useKit: false });
    const avatarBtn = h('button', {
      class: 'avatar-btn', title: 'Trocar imagem (também vira o token) — ou copie uma imagem e aperte Ctrl+V aqui na ficha',
      onclick: async () => { const url = await chooseAndUpload(); if (url) patch(c, { img: url }); },
    });
    const party = !opts.inWindow && !app.isGM ? app.state.characters.filter((x) => x.ownerId !== app.me.id) : [];
    setKids(pane,
      h('div', { class: 'sx', dataset: { sx: 'strip' } }),
      party.length ? h('div', { class: 'party-row' }, h('small', { class: 'muted' }, 'A tripulação:'),
        party.map((x) => h('button', {
          class: 'party-pick', title: `Ver ${x.name}`,
          onclick: () => document.body.dispatchEvent(new CustomEvent('open-char', { detail: x.id })),
        }, avatar(x.img, x.name, app.user(x.ownerId)?.color, 28)))) : null,
      h('div', { class: 'sheet-head ds-head' },
        avatarBtn,
        h('div', { class: 'sheet-id' },
          textField(c, 'name', { class: 'title-input', 'aria-label': 'Nome', placeholder: 'Nome' }, (x) => x.name, (v) => ({ name: v })),
          h('div', { class: 'row gap wrap sheet-meta' },
            h('button', {
              class: 'link',
              onclick: () => {
                if (focusToken(c.id)) document.body.dispatchEvent(new CustomEvent('show-map'));
                else toast('Esse personagem não está na cena atual');
              },
            }, '◎ Achar no mapa'),
            h('button', { class: 'link', title: 'Testes, profissões, itens e níveis de acesso', onclick: openRules }, icon('livro'), ' Regras'),
            opts.inWindow ? null : h('button', {
              class: 'link desk-only', title: 'Abrir esta ficha numa janela por cima do mapa',
              onclick: () => document.body.dispatchEvent(new CustomEvent('open-char', { detail: c.id })),
            }, '⧉ Em janela'),
            h('span', { class: 'save-status', dataset: { kind: 'saved' }, title: 'A ficha salva sozinha a cada alteração' }, '✓ Salvo')))),
      h('div', { class: 'sx', dataset: { sx: 'prof' } }),
      h('label', { class: 'mini ds-look' }, 'Aparência',
        textField(c, 'look', { rows: 2, 'aria-label': 'Aparência', placeholder: 'Como o personagem é, o que veste, cicatrizes…' }, (x) => x.ds?.look || '', (v) => ({ ds: { look: v } }))),
      h('div', { class: 'sx ds-test-slot', dataset: { sx: 'test' } }),
      h('div', { class: 'sx', dataset: { sx: 'attrs' } }),
      h('div', { class: 'sx', dataset: { sx: 'skills' } }),
      h('div', { class: 'sx', dataset: { sx: 'tracks' } }),
      h('div', { class: 'sx', dataset: { sx: 'items' } }),
      h('details', { class: 'block', open: true }, h('summary', {}, 'Anotações'),
        textField(c, 'notes', { rows: 6, 'aria-label': 'Anotações' }, (x) => x.notes || '', (v) => ({ notes: v }))),
      h('details', { class: 'block' }, h('summary', {}, 'Miniatura 3D'), h('div', { class: 'sx', dataset: { sx: 'model' } })));
  }

  function fillParts(c) {
    const ds = c.ds || {};
    const itemsKey = JSON.stringify(c.items || []);
    redraw('strip', JSON.stringify([c.id, available().map((x) => [x.id, x.name, x.img, x.ownerId])]), () => stripBox(c));
    redraw('prof', JSON.stringify([ds.prof, ds.access, app.isGM, hasItem(c, 'especial')]), () => profBox(c));
    redraw('test', JSON.stringify([ds, itemsKey, test]), () => testBox(c));
    redraw('attrs', JSON.stringify([ds.attrs, test.attr]), () => attrsBox(c));
    redraw('skills', JSON.stringify([ds.prof, ds.bonus, test.skill]), () => skillsBox(c));
    redraw('tracks', JSON.stringify([ds.health, ds.sanity]), () => tracksBox(c));
    redraw('items', JSON.stringify([itemsKey, app.state.characters.map((x) => [x.id, x.name])]), () => itemsBox(c));
    redraw('model', JSON.stringify([c.model, c.modelScale, c.modelTurn]), () => h('div', { class: 'stack' },
      modelControls(c, (p) => patch(c, p)),
      h('p', { class: 'muted small' }, 'Aparece no lugar do token quando alguém liga a ', h('b', {}, 'Vista 3D'), ' do mapa (arquivo .glb).')));
  }

  function fill(c) {
    for (const el of pane.querySelectorAll('[data-key]')) {
      if (el === document.activeElement || !el._get) continue;
      const v = el._get(c);
      if (el.value !== v) el.value = v;
    }
    const ab = pane.querySelector('.avatar-btn');
    if (ab && ab.dataset.img !== (c.img || '') + c.name) {
      ab.dataset.img = (c.img || '') + c.name;
      setKids(ab, avatar(c.img, c.name, app.user(c.ownerId)?.color, 72), h('span', { class: 'avatar-edit' }, '✎'));
    }
    fillParts(c);
  }

  function render(state) {
    const chars = available();
    if (!chars.length) {
      builtFor = null;
      setKids(pane, h('div', { class: 'empty-state' },
        h('p', {}, app.isGM ? 'Nenhum tripulante criado ainda.' : 'O mestre ainda não vinculou um personagem a você.'),
        app.isGM ? h('p', { class: 'muted' }, 'Crie os personagens na aba "Mestre" → Jogadores e personagens.') : null));
      return false;
    }
    const c = opts.fixedId ? chars.find((x) => x.id === opts.fixedId) : chars.find((x) => x.id === currentId) || chars[0];
    if (!c) return false;
    currentId = c.id;
    if (builtFor !== c.id || !pane.querySelector('.ds-head')) build(c);
    fill(c);
    return true;
  }

  bus.addEventListener('private', () => { keys.test = null; });
  return { render, open, paste, get id() { return builtFor; }, pane };
}

function available() {
  const s = app.state;
  if (!s) return [];
  return app.isGM ? s.characters : s.characters.filter((c) => c.ownerId === s.me.id);
}

// ------------------------------------------------------------------ token de NPC (painel do mestre no mapa)
export function dsTokenParts(t, sceneId, upd) {
  const tracks = t.ds || { health: [], sanity: [] };
  const dc = h('select', { 'aria-label': 'Dificuldade' }, DSD.difficulties.map(([v, l]) => h('option', { value: String(v), selected: v === 6 }, `${l.replace(/[“”]/g, '')} ${v}`)));
  const mod = h('input', { type: 'number', class: 'num', value: '0', min: '-10', max: '10', 'aria-label': 'Modificador', title: 'Modificador' });
  const notes = h('textarea', { rows: 2, placeholder: 'Notas do mestre sobre esta criatura…', 'aria-label': 'Notas', value: t.notes || '' });
  notes.addEventListener('change', () => upd({ notes: notes.value }));
  return h('div', { class: 'stack ds-tp' },
    h('div', { class: 'ds-tracks compact' },
      trackBox('health', tracks.health, (next) => upd({ ds: { health: next } })),
      trackBox('sanity', tracks.sanity, (next) => upd({ ds: { sanity: next } }))),
    h('div', { class: 'row gap' }, h('span', { class: 'small' }, 'Teste'), dc, mod,
      h('button', {
        class: 'btn sm', title: 'Rolar 1d10 + modificador − penalidades contra a dificuldade',
        onclick: () => emit('ds:test', { sceneId, tokenId: t.id, dc: Number(dc.value), mod: Number(mod.value) || 0, private: true, label: '' }),
      }, '🎲 d10')),
    notes);
}

// ------------------------------------------------------------------ regras (o Deep Space não tem compêndio)
// No computador abre numa janela que fica por cima do mapa; no celular, por cima da tela
export function openRules() {
  if (isMobile()) {
    // começa do topo (sem isso o foco ia para o primeiro botão lá no meio da lista)
    const m = openModal('Regras do Deep Space', shipBrowser());
    m.el.querySelector('.modal-head button')?.focus();
    m.body.scrollTop = 0;
    m.el.querySelector('.modal').scrollTop = 0;
    return m;
  }
  openWindow({ key: 'ds-rules', title: '📖 Regras do Deep Space', content: shipBrowser(), width: 460, height: 640 });
}

// ------------------------------------------------------------------ regras, profissões e itens da nave
export function shipBrowser() {
  const mine = () => (app.isGM ? app.state.characters : app.myCharacters());
  const give = async (id) => {
    const list = mine();
    if (!list.length) return toast(app.isGM ? 'Crie um personagem antes' : 'Você ainda não tem personagem', 'error');
    let target = list[0];
    if (list.length > 1) {
      const sel = h('select', { 'aria-label': 'Para quem' }, list.map((c) => h('option', { value: c.id }, c.name)));
      const m = openModal(`${ITEM[id].name}: para quem?`, h('form', {
        class: 'stack',
        onsubmit: async (e) => { e.preventDefault(); m.close(); await emit('item:addMany', { charId: sel.value, items: [catalogItem(id)] }); toast('Item na mochila', 'ok'); },
      }, sel, h('button', { class: 'btn primary', type: 'submit' }, 'Pôr na mochila')));
      return;
    }
    if (await emit('item:addMany', { charId: target.id, items: [catalogItem(id)] })) toast(`${ITEM[id].name} na mochila de ${target.name}`, 'ok');
  };
  return h('div', { class: 'stack ds-ref' },
    h('p', { class: 'ds-credit muted small' }, 'Deep Space é um sistema criado por João Salvador, inspirado em outros sistemas de RPG. A Tábula só traz as regras dele para a mesa.'),
    h('details', { class: 'block', open: true }, h('summary', {}, 'Como funcionam os testes'),
      h('div', { class: 'stack small' },
        h('p', {}, 'Todo teste é 1d10 com um ', h('b', {}, 'atributo'), ' mais uma ', h('b', {}, 'perícia, habilidade ou sentido'),
          '. Cada um que for especialização do personagem dá ', h('b', {}, '+1'), '. O total precisa ser ', h('b', {}, 'maior'), ' que a dificuldade.'),
        h('table', { class: 'ds-table' },
          h('tbody', {}, DSD.difficulties.map(([v, l]) => h('tr', {}, h('td', {}, l), h('td', { class: 'num' }, String(v)))))),
        h('p', { class: 'muted' }, 'Na criação: 2 atributos como especialização, uma profissão (que já marca as dela) e mais uma perícia, habilidade ou sentido de bônus. As penalidades de Saúde e Sanidade marcadas entram em todos os testes.'))),
    h('details', { class: 'block', open: true }, h('summary', {}, 'Profissões'),
      h('div', { class: 'ds-profs' }, DSD.professions.map((p) => h('div', { class: 'ds-prof-card' },
        h('div', { class: 'row gap' }, h('b', { class: 'grow' }, p.name), h('span', { class: 'ds-access' }, `Acesso ${p.access}`)),
        h('div', { class: 'muted tiny' }, `Na tripulação: ${p.crew}`),
        h('div', { class: 'small' }, p.skills.map(dsLabel).join(' · ')),
        h('div', { class: 'tiny muted' }, '🧰 ', p.tools.map((t) => ITEM[t]?.name).join(', ')))))),
    h('details', { class: 'block', open: true }, h('summary', {}, 'Itens da nave'),
      h('div', { class: 'stack' }, DSD.items.map((it) => h('div', { class: 'ds-item-card' },
        h('div', { class: 'row gap' }, h('b', { class: 'grow' }, it.name),
          it.charges ? h('span', { class: 'muted tiny' }, `${it.charges} cargas`) : null,
          app.state.me.role !== 'viewer' ? h('button', { class: 'btn sm', onclick: () => give(it.id) }, '＋ Mochila') : null),
        h('p', { class: 'small' }, it.desc))))),
    h('details', { class: 'block' }, h('summary', {}, 'Níveis de acesso'),
      h('ul', { class: 'plain-list small' }, DSD.access.map(([k, l, d]) => h('li', {}, h('b', {}, l), ` — ${d}`)))));
}

// ------------------------------------------------------------------ logotipo
// O letreiro "deep space" da ficha do sistema (desenhado a partir do PDF), pintado na cor do tema
export function dsLogo(cls = '') {
  return h('span', { class: `ds-logo ${cls}`, role: 'img', 'aria-label': 'Deep Space' });
}
