// Campanhas: o mestre escolhe qual abrir logo depois de entrar, cria campanhas novas (de D&D 5e ou de
// Deep Space) e, no painel do mestre, renomeia ou apaga as antigas. Só uma fica aberta por vez.
import { app, emit } from './core.js';
import { h, setKids, toast } from './util.js';

export const SYSTEMS = [
  { id: 'dnd5e', name: 'D&D 5e', blurb: 'Fichas com classes e magias, bestiário do SRD, d20.' },
  { id: 'deepspace', name: 'Deep Space', blurb: 'Tripulação da nave de carga, testes de d10, Saúde e Sanidade, áreas restritas.', by: 'criado por João Salvador' },
];
const SYS = Object.fromEntries(SYSTEMS.map((s) => [s.id, s]));
const when = (ts) => (ts ? new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) : 'nunca aberta');

// Emblema de cada sistema (o do Deep Space usa o letreiro da ficha; o do D&D, o hexágono da Tábula)
export function systemMark(id, cls = '') {
  if (id === 'deepspace') return h('span', { class: `sys-mark sys-ds ${cls}`, 'aria-hidden': 'true' }, h('span', { class: 'ds-logo' }));
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.innerHTML = '<path d="M16 2 29 9.5v13L16 30 3 22.5v-13z" fill="currentColor"/><path d="M16 7 25 22H7z" fill="#00000080"/>';
  return h('span', { class: `sys-mark sys-dnd ${cls}`, 'aria-hidden': 'true' }, svg, h('b', {}, 'D&D 5e'));
}
const fixSvg = (root) => root;

// Escolher o sistema da campanha nova: dois cartões grandes
export function systemChoice(name = 'sys', selected = 'dnd5e') {
  const wrap = h('div', { class: 'sys-choice', role: 'radiogroup', 'aria-label': 'Sistema de jogo' },
    SYSTEMS.map((s) => h('label', { class: `sys-option ${s.id}` },
      h('input', { type: 'radio', name, value: s.id, checked: s.id === selected }),
      systemMark(s.id),
      h('span', { class: 'sys-name' }, s.name),
      h('span', { class: 'sys-blurb' }, s.blurb),
      s.by ? h('span', { class: 'sys-by' }, s.by) : null)));
  return fixSvg(wrap);
}
const chosen = (root, name = 'sys') => root.querySelector(`input[name="${name}"]:checked`)?.value || 'dnd5e';

async function openCampaign(c) {
  if (c.active) return true;
  const r = await emit('campaign:open', { id: c.id });
  return !!r;
}

function newForm({ onDone } = {}) {
  const name = h('input', { placeholder: 'Nome da campanha (ex.: Nave DS-0235)', maxlength: '60', 'aria-label': 'Nome da campanha', required: true });
  const choice = systemChoice('newsys');
  const btn = h('button', { class: 'btn primary', type: 'submit' }, 'Criar e abrir');
  return h('form', {
    class: 'stack camp-new',
    onsubmit: async (e) => {
      e.preventDefault();
      btn.disabled = true;
      const r = await emit('campaign:create', { name: name.value, system: chosen(choice, 'newsys'), open: true });
      btn.disabled = false;
      if (r) { name.value = ''; onDone?.(); }
    },
  }, name, choice, btn);
}

function card(c, { onOpen, manage = false } = {}) {
  const rename = () => {
    const n = prompt('Novo nome da campanha:', c.name);
    if (n && n.trim() && n.trim() !== c.name) emit('campaign:rename', { id: c.id, name: n.trim() });
  };
  const del = () => {
    if (confirm(`Apagar a campanha "${c.name}"?\n\nO arquivo vai para a pasta campanhas/apagadas (dá para recuperar copiando de volta). Os backups dela ficam onde estão.`)) {
      emit('campaign:delete', { id: c.id }).then((r) => r && toast('Campanha apagada', 'ok'));
    }
  };
  return h('div', { class: `camp-card ${c.system}` + (c.active ? ' active' : '') },
    h('button', { class: 'camp-open', onclick: () => onOpen(c), title: c.active ? 'Campanha aberta agora' : `Abrir ${c.name}` },
      systemMark(c.system),
      h('span', { class: 'camp-text' },
        h('b', { class: 'camp-name' }, c.name),
        h('span', { class: 'camp-meta' }, `${SYS[c.system]?.name || c.system} · ${c.active ? 'aberta agora' : `última vez ${when(c.lastUsed)}`}`))),
    manage ? h('div', { class: 'camp-actions' },
      h('button', { class: 'btn ghost sm', title: 'Renomear', onclick: rename }, '✎'),
      c.active ? null : h('button', { class: 'btn ghost sm', title: 'Apagar', onclick: del }, '✕')) : null);
}

// Tela cheia logo depois que o mestre entra: "qual campanha hoje?"
export function openCampaignPicker({ force = false } = {}) {
  document.getElementById('camp-picker')?.remove();
  const list = app.state?.campaigns || [];
  const close = () => box.remove();
  const onOpen = async (c) => {
    if (c.active) return close();
    setKids(body, h('p', { class: 'camp-wait' }, `Abrindo ${c.name}…`));
    if (!(await openCampaign(c))) close();
  };
  const sorted = [...list].sort((a, b) => (b.active - a.active) || (b.lastUsed - a.lastUsed));
  const body = h('div', { class: 'camp-body' },
    sorted.length ? h('div', { class: 'camp-list' }, sorted.map((c) => card(c, { onOpen }))) : null,
    h('details', { class: 'camp-new-box', open: !sorted.length },
      h('summary', {}, '＋ Nova campanha'),
      newForm()));
  const box = h('div', { class: 'camp-picker', id: 'camp-picker', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Escolher campanha' },
    h('div', { class: 'camp-panel' },
      h('div', { class: 'camp-head' },
        h('h2', {}, sorted.length ? 'Qual campanha hoje?' : 'Crie a primeira campanha'),
        force || !sorted.length ? null : h('button', { class: 'btn ghost sm', onclick: close, title: 'Continuar na campanha aberta' }, '✕')),
      body,
      sorted.length && !force ? h('p', { class: 'muted small' }, 'Os jogadores entram sempre na campanha aberta. Dá para trocar depois no painel do Mestre → Campanhas.') : null));
  document.body.append(fixSvg(box));
  box.querySelector('.camp-open, input')?.focus();
  const onKey = (e) => { if (e.key === 'Escape' && !force && sorted.length) { close(); document.removeEventListener('keydown', onKey); } };
  document.addEventListener('keydown', onKey);
}

// Seção "Campanhas" do painel do mestre
export function campaignsSection(state) {
  const list = [...(state.campaigns || [])].sort((a, b) => (b.active - a.active) || (b.lastUsed - a.lastUsed));
  return fixSvg(h('div', { class: 'stack' },
    h('div', { class: 'camp-list compact' }, list.map((c) => card(c, {
      manage: true,
      onOpen: (x) => {
        if (x.active) return;
        if (confirm(`Abrir a campanha "${x.name}" (${SYS[x.system]?.name})?\n\nTodo mundo que estiver na mesa passa para ela.`)) openCampaign(x);
      },
    }))),
    h('details', { class: 'sub' }, h('summary', {}, '＋ Nova campanha'), newForm()),
    h('p', { class: 'muted small' }, 'Cada campanha tem as próprias fichas, cenas, chat, compêndio e backups. Os usuários e as senhas são os mesmos em todas.')));
}
