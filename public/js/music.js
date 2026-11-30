// Trilha sonora: o mestre monta uma lista (links do YouTube ou áudios enviados para a mesa) e escolhe o que toca;
// a música toca na tela de todo mundo, no mesmo ponto. Cada um ajusta o próprio volume (vale só no aparelho dele).
// O vídeo do YouTube aparece na aba Trilha (as regras do YouTube pedem o player à vista) e continua tocando
// quando a pessoa troca de aba.
import { app, emit, sysText } from './core.js';
import { $, h, toast, setKids, pickFile, uploadImage } from './util.js';

const pane = $('#pane-music');
const stage = h('div', { class: 'music-stage' });                 // onde fica o player (nunca é recriado)
const ytHost = h('div', { class: 'music-yt' });
const audio = h('audio', { preload: 'auto' });
stage.append(ytHost, audio);
const controls = h('div', { class: 'music-controls' });
const listEl = h('div', { class: 'music-list' });
let built = false;

// ------------------------------------------------------------------ volume (de cada aparelho)
const load = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ok */ } };
let volume = Math.max(0, Math.min(100, Number(load('tabula.volume', 60)) || 0));
let muted = load('tabula.muted', '0') === '1';
const effVol = () => (muted ? 0 : volume);

// ------------------------------------------------------------------ YouTube
let ytApi = null, yt = null, ytReady = false, ytVideo = '';
// Endereço do player: o modo de privacidade (youtube-nocookie.com) costuma cair menos na trava "not a bot";
// se ele travar, dá para trocar pelo youtube.com na própria aba (fica guardado neste aparelho)
const HOSTS = ['https://www.youtube-nocookie.com', 'https://www.youtube.com'];
let ytHostName = HOSTS.includes(load('tabula.ythost', '')) ? load('tabula.ythost', '') : HOSTS[0];
function switchHost() {
  ytHostName = ytHostName === HOSTS[0] ? HOSTS[1] : HOSTS[0];
  keep('tabula.ythost', ytHostName);
  try { yt?.destroy(); } catch { /* ok */ }
  yt = null; ytReady = false; ytVideo = '';
  ytHost.replaceChildren();
  ytTrouble = false;
  lastKey = '';
  if (app.state) renderMusic(app.state);
  startYT(false);
}
function loadYT() {
  if (ytApi) return ytApi;
  ytApi = new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    const s = h('script', { src: 'https://www.youtube.com/iframe_api', async: true });
    s.onerror = () => { ytApi = null; reject(new Error('Não consegui falar com o YouTube (sem internet?)')); };
    document.head.append(s);
  });
  return ytApi;
}

// ------------------------------------------------------------------ o que deveria estar tocando
let cur = null;         // { id, kind, src, title, playing, offset, startedAt }
let skew = 0;           // relógio do servidor - relógio daqui
let loop = true;
let blocked = false;    // o navegador não deixou tocar sozinho: precisa de um toque
let ytTrouble = false;  // nem com o toque o YouTube tocou (ex.: "Sign in to confirm you're not a bot")
const expected = () => (cur ? cur.offset + (cur.playing ? (Date.now() + skew - cur.startedAt) / 1000 : 0) : 0);

export function applyMusic(m) {
  if (!m) return;
  skew = m.serverNow - Date.now();
  loop = !!m.loop;
  audio.loop = loop;
  const before = cur;
  cur = m.now;
  const changed = !before || !cur || before.id !== cur.id || before.startedAt !== cur.startedAt
    || before.playing !== cur.playing || before.offset !== cur.offset;
  if (changed) sync(before && cur && before.id === cur.id);
  renderNowBar();
}

function sync(sameTrack) {
  if (!cur) { stopAll(); return; }
  if (cur.kind === 'file') {
    stopYT();
    if (!audio.src.endsWith(cur.src)) audio.src = cur.src;
    audio.volume = effVol() / 100;
    const want = expected();
    const seek = () => { if (Math.abs(audio.currentTime - want) > 1.5) { try { audio.currentTime = want; } catch { /* ainda carregando */ } } };
    if (audio.readyState >= 1) seek(); else audio.addEventListener('loadedmetadata', seek, { once: true });
    if (cur.playing) playAudio(); else audio.pause();
  } else {
    audio.pause();
    audio.removeAttribute('src');
    startYT(sameTrack);
  }
}

function playAudio() {
  const p = audio.play();
  if (p?.catch) p.then(() => setBlocked(false)).catch(() => setBlocked(true));
}

async function startYT(sameTrack) {
  let YT;
  try { YT = await loadYT(); } catch (e) { if (app.isGM) toast(e.message, 'error'); return; }
  if (!cur || cur.kind !== 'yt') return;
  const want = Math.floor(expected());
  if (!yt) {
    ytVideo = cur.src;
    const el = h('div');
    ytHost.append(el);
    yt = new YT.Player(el, {
      width: '100%', height: '100%', videoId: cur.src, host: ytHostName,
      playerVars: { start: want, rel: 0, playsinline: 1, modestbranding: 1, origin: location.origin },
      events: {
        onReady: () => { ytReady = true; yt.setVolume(volume); if (muted) yt.mute(); syncYT(true); },
        onStateChange: onYTState,
        onError: (e) => {
          const msg = [101, 150].includes(e.data) ? 'Esse vídeo não deixa tocar fora do YouTube. Tente outro.' : 'O YouTube não conseguiu tocar esse vídeo.';
          if (app.isGM) toast(msg, 'error', 7000);
        },
      },
    });
    return;
  }
  if (!ytReady) return;
  if (ytVideo !== cur.src) {
    ytVideo = cur.src;
    if (cur.playing) yt.loadVideoById({ videoId: cur.src, startSeconds: want });
    else yt.cueVideoById({ videoId: cur.src, startSeconds: want });
    return;
  }
  syncYT(!sameTrack);
}

function syncYT(force) {
  if (!yt || !ytReady || !cur || cur.kind !== 'yt') return;
  if (ytVideo !== cur.src) return startYT(false);
  const want = expected();
  const at = yt.getCurrentTime?.() || 0;
  if (force || Math.abs(at - want) > 2.5) yt.seekTo(want, true);
  if (cur.playing) {
    yt.playVideo();
    // se o navegador barrar o som sozinho, o player fica parado: aí pedimos um toque
    setTimeout(() => { if (cur?.playing && cur.kind === 'yt' && ![1, 3].includes(yt.getPlayerState?.())) setBlocked(true); }, 2500);
  } else yt.pauseVideo();
}

function onYTState(e) {
  // 0 = acabou, 1 = tocando
  if (e.data === 1) { setBlocked(false); setTrouble(false); }
  if (e.data === 0 && cur?.kind === 'yt' && cur.playing) {
    if (loop) { yt.seekTo(0, true); yt.playVideo(); } else ended();
  }
  // o mestre dá nome à faixa do YouTube que entrou sem título
  if (e.data === 1 && app.isGM && cur && !cur.title) {
    const t = yt.getVideoData?.()?.title;
    if (t) emit('music:rename', { id: cur.id, title: t.slice(0, 120) });
  }
}
audio.addEventListener('ended', () => { if (!loop) ended(); });
audio.addEventListener('playing', () => setBlocked(false));
audio.addEventListener('error', () => { if (app.isGM && cur?.kind === 'file') toast('Não consegui tocar esse áudio', 'error'); });
function ended() {
  if (app.state?.me?.role !== 'player' || app.isGM) emit('music:next', { from: cur.id });
  else setTimeout(() => cur && emit('music:next', { from: cur.id }), 4000);   // os jogadores só avisam se ninguém avisou
}
function stopYT() { if (yt && ytReady) yt.stopVideo(); }
function stopAll() { audio.pause(); stopYT(); setBlocked(false); }

// confere de tempos em tempos se não ficou para trás (aba em segundo plano, internet lenta…)
setInterval(() => {
  if (!cur?.playing) return;
  if (cur.kind === 'yt') syncYT(false);
  else if (!audio.paused && Math.abs(audio.currentTime - expected()) > 2.5 && !loop) audio.currentTime = expected();
}, 8000);

function setVolume(v, m = muted) {
  volume = Math.max(0, Math.min(100, Math.round(v)));
  muted = m;
  keep('tabula.volume', String(volume));
  keep('tabula.muted', muted ? '1' : '0');
  audio.volume = effVol() / 100;
  if (yt && ytReady) { yt.setVolume(volume); if (muted) yt.mute(); else yt.unMute(); }
  renderNowBar();
}

// ------------------------------------------------------------------ "toque para ouvir"
const unlock = h('button', {
  class: 'music-unlock', type: 'button', hidden: true,
  onclick: () => {
    setBlocked(false);
    if (cur?.kind === 'file') playAudio();
    else if (yt && ytReady) {
      yt.unMute(); if (muted) yt.mute(); yt.playVideo();
      // se nem assim tocar, o problema é do lado do YouTube (login, VPN, bloqueador): explica na aba
      const id = cur?.id;
      setTimeout(() => { if (cur?.id === id && cur?.playing && ![1, 3].includes(yt.getPlayerState?.())) setTrouble(true); }, 5000);
    }
  },
}, '🔊 Toque para ouvir a trilha');
function setTrouble(t) {
  if (ytTrouble === t) return;
  ytTrouble = t;
  if (t) toast('O YouTube não deixou tocar a trilha aqui. Veja a aba Trilha.', 'error', 7000);
  lastKey = '';
  if (app.state) renderMusic(app.state);
}
document.body.append(unlock);
function setBlocked(b) { blocked = b && !muted; unlock.hidden = !blocked; }

// ------------------------------------------------------------------ barra de cima: o que está tocando
const nowBtn = h('button', { class: 'music-now', type: 'button', hidden: true, onclick: () => setVolume(volume, !muted) });
$('.topbar #clock')?.after(nowBtn);
function renderNowBar() {
  const on = !!cur;
  nowBtn.hidden = !on;
  if (!on) return;
  const t = cur.title || (cur.kind === 'yt' ? 'Trilha do YouTube' : 'Trilha');
  nowBtn.title = `${cur.playing ? 'Tocando' : 'Pausada'}: ${t} — clique para ${muted ? 'ligar' : 'desligar'} o som (só aqui)`;
  setKids(nowBtn, h('span', { 'aria-hidden': 'true' }, muted ? '🔇' : cur.playing ? '♪' : '⏸'), h('span', { class: 'music-now-t' }, t));
  nowBtn.classList.toggle('muted', muted);
}

// ------------------------------------------------------------------ a aba
function build() {
  built = true;
  setKids(pane,
    h('div', { class: 'pane-title' }, h('h2', {}, sysText('Trilha sonora', 'Áudio de bordo'))),
    stage, controls, listEl);
}

let lastKey = '';
export function renderMusic(s) {
  if (!built) build();
  const m = s.music || {};
  const gm = app.isGM;
  const key = JSON.stringify([m.now, m.loop, m.list, gm, volume, muted, ytTrouble]);
  if (m.now?.kind !== 'yt' && ytTrouble) ytTrouble = false;
  if (key === lastKey) return;
  lastKey = key;
  stage.classList.toggle('yt', m.now?.kind === 'yt');
  stage.classList.toggle('file', m.now?.kind === 'file');
  stage.classList.toggle('empty', !m.now);

  const vol = h('input', {
    type: 'range', min: '0', max: '100', value: String(volume), 'aria-label': 'Volume (só neste aparelho)',
    oninput: (e) => setVolume(Number(e.target.value), false),
  });
  setKids(controls,
    h('div', { class: 'music-title' },
      m.now ? [h('b', {}, m.now.title || (m.now.kind === 'yt' ? 'Trilha do YouTube' : 'Trilha')), h('span', { class: 'muted small' }, m.now.playing ? ' · tocando' : ' · pausada')]
        : h('span', { class: 'muted' }, gm ? 'Nada tocando. Escolha uma faixa da lista abaixo.' : 'Nada tocando. Quando o mestre puser uma trilha, ela toca aqui.')),
    gm && m.now ? h('div', { class: 'row gap wrap' },
      m.now.playing ? h('button', { class: 'btn sm', type: 'button', onclick: () => emit('music:pause') }, '⏸ Pausar')
        : h('button', { class: 'btn sm primary', type: 'button', onclick: () => emit('music:resume') }, '▶ Continuar'),
      h('button', { class: 'btn sm', type: 'button', onclick: () => emit('music:seek', { t: 0 }) }, '⏮ Do começo'),
      h('button', { class: 'btn sm ghost', type: 'button', onclick: () => emit('music:stop') }, '⏹ Parar')) : null,
    h('div', { class: 'row gap music-vol' },
      h('button', { class: 'btn sm ghost', type: 'button', title: muted ? 'Ligar o som' : 'Sem som (só aqui)', onclick: () => setVolume(volume, !muted) }, muted ? '🔇' : '🔊'),
      vol, h('span', { class: 'small muted' }, `${volume}%`)),
    h('p', { class: 'muted tiny' }, 'O volume vale só para você, neste aparelho.'),
    ytTrouble && m.now?.kind === 'yt' ? h('div', { class: 'hint music-help' },
      h('b', {}, 'O YouTube não deixou tocar aqui. '),
      'Se no vídeo aparece "Sign in to confirm you\'re not a bot", é uma trava do próprio YouTube, não da Tábula. Costuma resolver:',
      h('ul', {},
        h('li', {}, 'entrar na sua conta do YouTube neste navegador (o botão "Sign in" no próprio vídeo) e recarregar a página;'),
        h('li', {}, 'desligar VPN e liberar este site no bloqueador de anúncios ou na proteção contra rastreamento do navegador (o YouTube precisa dos cookies dele).')),
      h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn sm', type: 'button', onclick: switchHost },
          `Tentar pelo ${ytHostName === HOSTS[0] ? 'youtube.com' : 'modo de privacidade (youtube-nocookie)'}`),
        h('a', { class: 'btn sm ghost', href: 'https://lp-iq.github.io/tabula/teste-youtube.html', target: '_blank', rel: 'noopener', title: 'Toca um vídeo do mesmo jeito que a Trilha, fora da mesa' }, 'Teste do YouTube'),
        h('a', { class: 'btn sm ghost', href: '/teste-youtube.html', target: '_blank', rel: 'noopener', title: 'O mesmo teste, servido pela mesa (para comparar)' }, 'Teste pela mesa')),
      h('p', { class: 'tiny' }, 'A trava costuma depender da internet ou do navegador: outra rede (o 4G do celular), outro navegador ou desligar a VPN costumam passar.'),
      gm ? 'Se nada disso der, envie a música como arquivo de áudio: toca para todos sem depender do YouTube.' : 'Se não resolver, avise o mestre.') : null);

  if (!gm) { setKids(listEl); return; }
  const url = h('input', { placeholder: 'Link do YouTube ou de um arquivo de áudio (.mp3, .ogg…)', 'aria-label': 'Link da faixa' });
  const title = h('input', { placeholder: 'Nome (opcional)', 'aria-label': 'Nome da faixa', maxlength: '120' });
  const add = async (e) => {
    e.preventDefault();
    if (!url.value.trim()) return url.focus();
    if (await emit('music:add', { url: url.value, title: title.value })) { url.value = ''; title.value = ''; }
  };
  const sendFile = async () => {
    const f = await pickFile('audio/*,.mp3,.ogg,.wav,.m4a,.flac');
    if (!f) return;
    try {
      toast('Enviando áudio…');
      const u = await uploadImage(f);
      await emit('music:add', { url: u, title: title.value || f.name.replace(/\.[^.]+$/, '') });
      title.value = '';
    } catch (err) { toast(err.message, 'error'); }
  };
  const item = (it, i) => h('li', { class: 'music-item' + (m.now?.id === it.id ? ' on' : '') },
    h('button', { class: 'btn sm ' + (m.now?.id === it.id ? 'primary' : ''), type: 'button', title: 'Tocar para todos', onclick: () => emit('music:play', { id: it.id }) }, '▶'),
    h('span', { class: 'music-kind', title: it.kind === 'yt' ? 'YouTube' : 'Arquivo de áudio' }, it.kind === 'yt' ? '▷' : '♫'),
    h('input', {
      class: 'music-name', value: it.title, placeholder: it.kind === 'yt' ? 'Faixa do YouTube' : 'Áudio', 'aria-label': 'Nome da faixa',
      onchange: (e) => emit('music:rename', { id: it.id, title: e.target.value }),
    }),
    h('button', { class: 'btn sm ghost', type: 'button', title: 'Subir', disabled: i === 0, onclick: () => emit('music:move', { id: it.id, dir: -1 }) }, '↑'),
    h('button', { class: 'btn sm ghost', type: 'button', title: 'Descer', disabled: i === m.list.length - 1, onclick: () => emit('music:move', { id: it.id, dir: 1 }) }, '↓'),
    h('button', { class: 'btn sm ghost danger', type: 'button', title: 'Tirar da lista', onclick: () => emit('music:remove', { id: it.id }) }, '✕'));
  setKids(listEl,
    h('h3', {}, 'Lista'),
    h('label', { class: 'mini toggle' },
      h('input', { type: 'checkbox', checked: !!m.loop, onchange: (e) => emit('music:loop', { on: e.target.checked }) }),
      'Repetir a faixa (desligado: toca a lista em sequência)'),
    m.list?.length ? h('ol', { class: 'plain-list music-ol' }, m.list.map(item))
      : h('p', { class: 'muted small' }, 'A lista está vazia. Cole um link do YouTube ou envie um arquivo de áudio.'),
    h('form', { class: 'stack music-add', onsubmit: add },
      url, title,
      h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn primary sm', type: 'submit' }, '＋ Pôr na lista'),
        h('button', { class: 'btn sm', type: 'button', onclick: sendFile, title: 'MP3, OGG, WAV, M4A ou FLAC (até 40 MB)' }, '♫ Enviar áudio…'))),
    h('p', { class: 'muted tiny' }, 'Vídeos do YouTube podem ter anúncio para quem não tem YouTube Premium, e alguns não deixam tocar fora do YouTube. Um áudio enviado (ou um link direto para um .mp3/.ogg) toca sem anúncio; o enviado funciona até sem internet. Músicas livres para baixar: a Biblioteca de áudio do YouTube Studio, o Pixabay Music e o Tabletop Audio (confira a licença de cada um).'));
}
