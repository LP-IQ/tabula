// Ponto de entrada: login, conexão em tempo real, abas e distribuição do estado.
import './install.js';
import { playFx, renderFxPending } from './fx.js';
import { app } from './core.js';
import { $, h, toast, avatar, setKids, uploadImage, topPasteTarget } from './util.js';
import { renderMap, onTokenMoved, showPing, fit } from './map.js';
import { renderSheet, pasteToSheet, renderSheetWindows, openSheetWindow, pasteToWindow, sheetWindowActive } from './sheet.js';
import { initChat, setHistory, addMessage, updateChatLabels, scrollChatToEnd } from './chat.js';
import { renderInitiative } from './initiative.js';
import { renderHandouts, markAllSeen, unseenCount } from './handouts.js';
import { renderGM } from './gm.js';
import { renderJournal, resetJournal } from './journal.js';
import { renderCompendium } from './compendium.js';
import { refreshLibrary } from './library.js';
import { renderBestiary, openStatBlock, pasteToBestiary } from './bestiary.js';
import { onMeasure } from './tools.js';
import { renderClock, renderUpdate } from './calendar.js';
import { loadDs, DSD } from './ds.js';
import { openCampaignPicker, systemChoice, systemMark } from './campaigns.js';
import { renderMusic, applyMusic } from './music.js';

const TOKEN_KEY = 'tabula.token';
const mobile = window.matchMedia('(max-width: 820px)');

// ------------------------------------------------------------------- abas
// Ícones de bordo do Deep Space: traço fino na cor do tema, como os painéis da nave (24×24, currentColor)
const DS_ICON = {
  map: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5" opacity=".55"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/><path d="M12 12l5.5-5.5"/><circle cx="15.5" cy="9" r="1.2" fill="currentColor" stroke="none"/>',
  sheet: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 3v3h6V3"/><circle cx="12" cy="11" r="2.6"/><path d="M7.5 18c.8-2.2 2.5-3.3 4.5-3.3s3.7 1.1 4.5 3.3"/>',
  chat: '<path d="M12 21v-9"/><path d="M9 21h6"/><circle cx="12" cy="10" r="1.6"/><path d="M8.5 6.5a5 5 0 0 0 0 7M15.5 6.5a5 5 0 0 1 0 7"/><path d="M5.6 3.6a9 9 0 0 0 0 12.8M18.4 3.6a9 9 0 0 1 0 12.8"/>',
  init: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  handouts: '<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5" rx=".5"/><path d="M9 3v3M12 3v3M15 3v3M9 18v3M12 18v3M15 18v3M3 9h3M3 12h3M3 15h3M18 9h3M18 12h3M18 15h3"/>',
  journal: '<rect x="3" y="4" width="18" height="13" rx="1.5"/><path d="M7 9l2.5 2L7 13M11.5 13H15"/><path d="M8 21h8M12 17v4"/>',
  music: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  gm: '<path d="M12 3l1.9 3.9 4.3.6-3.1 3 .7 4.3L12 12.8l-3.8 2 .7-4.3-3.1-3 4.3-.6z"/><path d="M6 17l6 3 6-3M6 20.5l6 3 6-3" transform="translate(0 -2.5)"/>',
};
// Ícones do D&D: o mesmo traço fino, com cara de grimório (mapa, pergaminho, d20, espadas, carta lacrada…)
const DND_ICON = {
  map: '<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5L15 20.5l-6-2.5-6 2.5z"/><path d="M9 4v14M15 6.5v14" opacity=".55"/><path d="M16.5 10.5l2 2M18.5 10.5l-2 2"/>',
  sheet: '<path d="M8 4h10.5a2 2 0 0 1 0 4H17v10a2.5 2.5 0 0 1-2.5 2.5H6a2 2 0 0 1 0-4h1V6.5A2.5 2.5 0 0 1 9.5 4"/><path d="M6 16.5h8.5"/><path d="M10 9.5h4M10 12.5h4"/>',
  chat: '<path d="M12 2.6l8.2 4.7v9.4L12 21.4l-8.2-4.7V7.3z"/><path d="M12 7.2l4.4 7.4H7.6z"/><path d="M12 2.6v4.6M3.8 7.3l3.8 7.3M20.2 7.3l-3.8 7.3M3.8 16.7l3.8-2.1M20.2 16.7l-3.8-2.1M12 21.4l-4.4-6.8M12 21.4l4.4-6.8"/>',
  init: '<path d="M4 4l11 11M13.2 17.2l4-4M16.4 16.4l3.6 3.6"/><path d="M20 4L9 15M10.8 17.2l-4-4M7.6 16.4L4 20"/>',
  handouts: '<rect x="3" y="6" width="18" height="12.5" rx="1.5"/><path d="M3.5 6.8l8.5 6.5 8.5-6.5"/><circle cx="12" cy="14.6" r="2.3" fill="currentColor" stroke="none"/>',
  journal: '<path d="M12 6.2C10 4.7 7 4.2 3.5 4.6v13.6c3.5-.4 6.5.1 8.5 1.6 2-1.5 5-2 8.5-1.6V4.6c-3.5-.4-6.5.1-8.5 1.6z"/><path d="M12 6.2v13.6"/><path d="M6 8.5h3.5M6 11.5h3.5M14.5 8.5H18M14.5 11.5H18" opacity=".55"/>',
  music: '<ellipse cx="9" cy="15" rx="4.8" ry="5.6" transform="rotate(-45 9 15)"/><path d="M12.6 11.4L19 5"/><path d="M17.6 3.6l2.8 2.8"/><circle cx="8.7" cy="15.3" r="1.4"/><path d="M6.4 17.6l4.6-4.6" opacity=".55"/>',
  compendium: '<path d="M4 4.5h4v15H4zM9 4.5h4v15H9z"/><path d="M14.2 5.6l3.8-1 3.4 14-3.8 1z"/><path d="M4 8h4M9 8h4M4 16h4M9 16h4" opacity=".55"/>',
  bestiary: '<path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.3 4.6 3 5.8V19.5h8v-3.7c1.7-1.2 3-3.2 3-5.8a7 7 0 0 0-7-7z"/><circle cx="9.2" cy="11" r="1.6" fill="currentColor" stroke="none"/><circle cx="14.8" cy="11" r="1.6" fill="currentColor" stroke="none"/><path d="M12 13.6l-.9 1.6h1.8zM10.5 19.5v-2M13.5 19.5v-2"/>',
  gm: '<path d="M3.5 8.5l4.3 3.6L12 5l4.2 7.1 4.3-3.6-1.9 9.5H5.4z"/><path d="M5.4 20h13.2"/><circle cx="12" cy="13.6" r="1.1" fill="currentColor" stroke="none"/>',
};
const dndIcon = (id) => DND_ICON[id] ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${DND_ICON[id]}</svg>` : null;
const dsIcon = (id) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${DS_ICON[id]}</svg>`;

const TABS = [
  { id: 'map', label: 'Mapa', icon: '🗺', mobileOnly: true, ds: ['Mapa'] },
  { id: 'sheet', label: 'Ficha', icon: '📜', ds: ['Ficha'] },
  { id: 'chat', label: 'Dados', icon: '🎲', ds: ['Canal'] },
  { id: 'init', label: 'Iniciativa', icon: '⚔', ds: ['Combate'] },
  { id: 'handouts', label: 'Segredos', icon: '✉', ds: ['Arquivos'] },
  { id: 'journal', label: 'Diário', icon: '📖', ds: ['Diário'] },
  { id: 'music', label: 'Trilha', icon: '🎵', ds: ['Áudio'] },
  { id: 'compendium', label: 'Compêndio', icon: '📚', dndOnly: true },
  { id: 'bestiary', label: 'Bestiário', icon: '🐉', gmOnly: true, dndOnly: true },
  { id: 'gm', label: 'Mestre', icon: '👑', gmOnly: true, ds: ['Mestre'] },
];
let sideTab = localStorage.getItem('tabula.tab') || 'sheet';
let mobileTab = 'map';
let unreadChat = 0;

const system = () => app.state?.campaign?.system || 'dnd5e';
function visibleTabs() {
  const ds = system() === 'deepspace';
  // No Deep Space as abas ganham nomes de bordo (Iniciativa vira Combate etc.) e o compêndio sai:
  // as regras do sistema ficam no botão 📖 Regras da ficha
  return TABS.filter((t) => (!t.gmOnly || app.isGM) && (!t.dndOnly || !ds))
    .map((t) => (ds && t.ds ? { ...t, label: t.ds[0], svg: dsIcon(t.id) } : { ...t, svg: ds ? null : dndIcon(t.id) }));
}

// Cada sistema de jogo tem o próprio visual (o CSS troca as cores e as fontes por body[data-system])
function applySystem(sys, name) {
  document.body.dataset.system = sys || 'dnd5e';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sys === 'deepspace' ? '#0c1116' : '#14121a');
  document.title = name ? `${name} · Tábula` : 'Tábula';
}
function activeTab() {
  return mobile.matches ? mobileTab : sideTab;
}
function selectTab(id) {
  if (id === 'map') {
    mobileTab = 'map';
  } else {
    sideTab = id;
    mobileTab = id;
    localStorage.setItem('tabula.tab', id);
  }
  if (activeTab() === 'chat') { unreadChat = 0; scrollChatToEnd(); }
  if (activeTab() === 'handouts') { renderHandouts(app.state, true); markAllSeen(); }
  if (activeTab() === 'journal') markJournalSeen();
  layoutTabs();
}

// diário: conta entradas novas escritas por outras pessoas desde a última visita à aba
const journalSeenKey = () => `tabula.journalSeen.${app.me?.id}`;
function markJournalSeen() {
  localStorage.setItem(journalSeenKey(), String(Date.now()));
}
function journalUnseen() {
  if (!app.state) return 0;
  const seen = Number(localStorage.getItem(journalSeenKey()) || 0);
  return app.state.journal.filter((x) => x.userId !== app.me.id && x.createdAt > seen).length;
}

function badgeFor(id) {
  if (id === 'chat') return unreadChat;
  if (id === 'handouts') return unseenCount();
  if (id === 'journal') return activeTab() === 'journal' ? 0 : journalUnseen();
  return 0;
}

function layoutTabs() {
  if (!app.state) return;
  if (!visibleTabs().some((t) => t.id === sideTab)) sideTab = 'sheet';
  document.body.dataset.mpane = mobileTab;
  for (const p of document.querySelectorAll('.sidebar .pane')) p.classList.toggle('active', p.dataset.pane === sideTab);

  const mk = (t, cur) => h('button', {
    class: 'tab' + (t.id === cur ? ' active' : ''), role: 'tab', 'aria-selected': String(t.id === cur),
    onclick: () => selectTab(t.id),
  }, t.svg ? Object.assign(h('span', { class: 'tab-icon svg', 'aria-hidden': 'true' }), { innerHTML: t.svg }) : h('span', { class: 'tab-icon', 'aria-hidden': 'true' }, t.icon),
  h('span', { class: 'tab-label' }, t.label),
  badgeFor(t.id) ? h('span', { class: 'badge' }, String(badgeFor(t.id))) : null);

  setKids($('#tabs'), ...visibleTabs().filter((t) => !t.mobileOnly).map((t) => mk(t, sideTab)));
  setKids($('#bottom-tabs'), ...visibleTabs().map((t) => mk(t, mobileTab)));
}
mobile.addEventListener('change', () => { layoutTabs(); setTimeout(fit, 50); });
document.body.addEventListener('show-map', () => { if (mobile.matches) selectTab('map'); });
document.body.addEventListener('open-tab', (e) => selectTab(e.detail));
document.body.addEventListener('open-statblock', (e) => openStatBlock(e.detail.monsterId, e.detail.who, e.detail.tokenId));
document.body.addEventListener('open-char', (e) => openSheetWindow(e.detail));

// ------------------------------------------------------- colar imagem (Ctrl+V)
document.addEventListener('paste', async (e) => {
  if (!app.state || app.state.me.role === 'viewer') return;
  const file = [...(e.clipboardData?.files || [])].find((f) => /^image\/(png|jpeg|webp|gif)$/.test(f.type));
  if (!file) return;                       // texto colado segue normal
  const target = topPasteTarget();
  const inWindow = !target && sheetWindowActive();
  const tab = activeTab();
  if (!target && !inWindow && tab !== 'sheet' && tab !== 'bestiary') return;
  e.preventDefault();
  let url;
  try { toast('Enviando imagem…'); url = await uploadImage(file); } catch (err) { return toast(err.message, 'error'); }
  if (target) return target(url);
  if (inWindow && pasteToWindow(url)) return;
  const ok = tab === 'sheet' ? pasteToSheet(url) : app.isGM && pasteToBestiary(url);
  if (!ok) toast(tab === 'sheet' ? 'Abra uma ficha para colar a imagem' : 'Abra uma das suas fichas do bestiário para colar a imagem', 'error');
});

// --------------------------------------------------------------- presença
function renderPresence(state) {
  setKids($('#presence'), ...state.users.filter((u) => u.online).map((u) => {
    const a = avatar(null, u.name, u.color, 28);
    a.title = `${u.name} (online)`;
    a.style.background = u.color;
    return a;
  }));
  $('#me-name').textContent = state.me.name + (app.isGM ? ' · Mestre' : '');
}

// ------------------------------------------------------------- renderização
let renderQueued = false;
let switching = false;   // outra campanha foi aberta: a página vai recarregar, não desenha mais nada
function renderAll() {
  renderQueued = false;
  const s = app.state;
  if (!s || switching || (system() === 'deepspace' && !DSD)) return;
  document.body.classList.toggle('gm', app.isGM);
  document.body.classList.toggle('viewer', s.me.role === 'viewer');
  renderPresence(s);
  renderClock(s);
  renderUpdate(s);
  renderMap(s);
  renderFxPending(s);
  renderMusic(s);           // a trilha toca para todos, o telão também
  applyMusic(s.music);
  if (s.me.role !== 'viewer') {
    renderSheet(s);
    renderSheetWindows(s);
    renderInitiative(s);
    renderHandouts(s, activeTab() === 'handouts');
    renderGM(s);
    renderJournal(s);
    renderCompendium(s);
    refreshLibrary();
    renderBestiary(s);
    updateChatLabels();
    if (activeTab() === 'journal') markJournalSeen();
  }
  layoutTabs();
}
function queueRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(renderAll);
}
// quando o usuário sai de um campo, aplica o que chegou enquanto ele digitava
document.addEventListener('focusout', () => setTimeout(queueRender, 50));
document.body.addEventListener('map-loaded', () => queueRender());

// ---------------------------------------------------------------- conexão
function setConn(ok) {
  const c = $('#conn');
  c.classList.toggle('on', ok);
  c.title = ok ? 'Conectado' : 'Reconectando…';
}

let chatReady = false;
let pendingHistory = null;

function connect(token) {
  if (app.socket) app.socket.disconnect();
  chatReady = false;
  app.state = null;
  const socket = window.io({ auth: { token } });
  app.socket = socket;

  socket.on('connect', () => setConn(true));
  socket.on('disconnect', () => setConn(false));
  socket.on('connect_error', (err) => {
    setConn(false);
    if (err.message === 'auth') {
      socket.disconnect();
      localStorage.removeItem(TOKEN_KEY);
      showLogin('Sua sessão expirou. Entre de novo.');
    }
  });
  socket.on('state', async (state) => {
    const first = !app.state;
    app.state = state;
    if (first) {
      applySystem(state.campaign?.system, state.campaign?.name);
      if (state.campaign?.system === 'deepspace') {
        try { await loadDs(); } catch { toast('Não consegui carregar as regras do Deep Space. Recarregue a página.', 'error', 8000); }
      }
      $('#login').hidden = true;
      $('#app').hidden = false;
      initChat(onChatMessage);
      resetJournal();
      chatReady = true;
      if (pendingHistory) { setHistory(pendingHistory); pendingHistory = null; }
      if (state.me.role === 'viewer') mobileTab = 'map';
      const opened = sessionStorage.getItem('tabula.opened');
      if (opened) { sessionStorage.removeItem('tabula.opened'); toast(`Campanha aberta: ${opened}`, 'ok', 4000); }
      // o mestre escolhe a campanha logo depois de entrar (ou quando ainda não há nenhuma)
      if (state.me.role === 'gm' && (sessionStorage.getItem('tabula.pick') || !state.campaign)) openCampaignPicker({ force: !state.campaign });
      sessionStorage.removeItem('tabula.pick');
    } else if (state.campaign?.name) {
      document.title = `${state.campaign.name} · Tábula`;
    }
    queueRender();
  });
  socket.on('chat:history', (msgs) => { if (chatReady) setHistory(msgs); else pendingHistory = msgs; });
  socket.on('chat', (m) => { if (chatReady) addMessage(m); });
  socket.on('token:moved', onTokenMoved);
  socket.on('ping', showPing);
  socket.on('fx', playFx);
  socket.on('measure', onMeasure);
  // o mestre abriu outra campanha: a tela recarrega com a ficha, o mapa e o visual dela
  socket.on('campaign:changed', (x) => {
    switching = true;
    try { sessionStorage.setItem('tabula.opened', x.name); } catch { /* ok */ }
    document.body.append(h('div', { class: 'lightbox closed', id: 'switch-overlay' },
      h('div', { class: 'login-card' }, h('h2', {}, x.name), h('p', { class: 'muted' }, `${x.by} abriu esta campanha. Carregando…`))));
    setTimeout(() => location.reload(), 700);
  });
  socket.on('restored', (x) => { if (!app.isGM) toast(`↺ ${x.by} carregou um backup da campanha`, 'secret', 6000); });
  socket.on('server:closing', (x) => {
    document.getElementById('closed-overlay')?.remove();
    document.body.append(h('div', { class: 'lightbox closed', id: 'closed-overlay' },
      h('div', { class: 'login-card' },
        h('h2', {}, 'Sessão encerrada'),
        h('p', {}, x.by ? `${x.by} encerrou a sessão.` : 'A mesa foi fechada.'),
        h('p', { class: 'muted' }, 'A campanha foi salva. Até a próxima!'),
        h('button', { class: 'btn', onclick: () => location.reload() }, 'Tentar reconectar'))));
  });
  socket.on('connect', () => document.getElementById('closed-overlay')?.remove());
  socket.on('item:new', (x) => {
    toast(`🎁 ${x.from} deu a ${x.char}: ${x.name}`, 'secret', 6000);
  });
  socket.on('handout:new', (x) => {
    toast(`✉ Novo segredo: ${x.title}`, 'secret', 6000);
    queueRender();
  });
}

function onChatMessage(m) {
  if (activeTab() !== 'chat' && m.userId !== app.me?.id) {
    unreadChat += 1;
    layoutTabs();
  }
}

// ------------------------------------------------------------------- login
async function showLogin(msg = '') {
  $('#app').hidden = true;
  app.state = null;
  const box = $('#login');
  box.hidden = false;
  $('#login-error').textContent = msg;
  let status;
  try {
    status = await (await fetch('/api/status')).json();
  } catch {
    $('#login-error').textContent = 'Não consegui falar com o servidor.';
    return;
  }
  $('#setup-form').hidden = !status.needsSetup;
  $('#login-form').hidden = status.needsSetup;
  applySystem(status.campaign?.system, status.campaign?.name);
  $('#login-sub').textContent = status.needsSetup ? 'Configurar a mesa' : status.campaign ? status.campaign.name : 'Entre na mesa';
  const mark = $('#login-mark');
  setKids(mark, status.campaign?.system === 'deepspace' ? systemMark('deepspace', 'on-login') : null);
  if (status.needsSetup && !$('#setup-system').firstChild) $('#setup-system').append(systemChoice('setupsys'));
  const sel = $('#login-user');
  const last = localStorage.getItem('tabula.lastUser');
  setKids(sel, ...status.users.map((u) => h('option', { value: u.id, selected: u.id === last }, u.name)));
  (status.needsSetup ? $('#setup-pass') : $('#login-pass')).focus();
}

async function postJSON(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Erro');
  return j;
}

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = e.submitter;
  btn.disabled = true;
  try {
    const userId = $('#login-user').value;
    const { token } = await postJSON('/api/login', { userId, password: $('#login-pass').value });
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem('tabula.lastUser', userId);
    sessionStorage.setItem('tabula.pick', '1');
    $('#login-pass').value = '';
    connect(token);
  } catch (err) {
    $('#login-error').textContent = err.message;
  } finally {
    btn.disabled = false;
  }
});

$('#setup-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const system = document.querySelector('input[name="setupsys"]:checked')?.value || 'dnd5e';
    const { token } = await postJSON('/api/setup', {
      name: $('#setup-name').value, password: $('#setup-pass').value, system, campaign: $('#setup-campaign').value,
    });
    localStorage.setItem(TOKEN_KEY, token);
    connect(token);
  } catch (err) {
    $('#login-error').textContent = err.message;
  }
});

$('#logout').addEventListener('click', async () => {
  const token = localStorage.getItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  try { await fetch('/api/logout', { method: 'POST', headers: { 'x-token': token || '' } }); } catch { /* ok */ }
  app.socket?.disconnect();
  location.reload();
});

// ------------------------------------------------------------------- início
const saved = localStorage.getItem(TOKEN_KEY);
if (saved) connect(saved);
else showLogin();
