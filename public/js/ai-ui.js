// Mestre → Resumo da sessão (IA). Conexão com a Groq (plano gratuito), gravação do áudio da mesa em partes de
// 5 minutos (cada parte é transcrita enquanto a sessão continua), envio de áudios gravados em outro lugar,
// separação de quem fala e o resumo da sessão (vai para o compêndio, só para o mestre, e pode ir para o diário).
import { icon } from './icons.js';
import { app, emit } from './core.js';
import { h, toast, setKids } from './util.js';

const PART_MS = 5 * 60 * 1000;
const MODELS = [
  ['openai/gpt-oss-120b', 'gpt-oss-120b (recomendado)'],
  ['llama-3.3-70b-versatile', 'Llama 3.3 70B'],
  ['openai/gpt-oss-20b', 'gpt-oss-20b (mais rápido)'],
  ['llama-3.1-8b-instant', 'Llama 3.1 8B (o mais leve)'],
];
const token = () => localStorage.getItem('tabula.token') || '';
const clock = (s) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ------------------------------------------------------------------ envio das partes
const sendQueue = [];
let sending = false;
async function sendPart(recId, blob, name) {
  sendQueue.push({ recId, blob, name, tries: 0 });
  if (sending) return;
  sending = true;
  while (sendQueue.length) {
    const job = sendQueue[0];
    const fd = new FormData();
    fd.append('rec', job.recId);
    fd.append('name', job.name);
    fd.append('file', job.blob, job.name);
    try {
      const r = await fetch('/api/ai/audio', { method: 'POST', headers: { 'x-token': token() }, body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(j.error || `Erro ${r.status}`), { final: r.status < 500 });
      sendQueue.shift();
      if (rec) rec.sent += 1;
    } catch (e) {
      job.tries += 1;
      if (e.final || job.tries >= 5) { toast(`Não deu para enviar "${job.name}": ${e.message}`, 'error', 8000); sendQueue.shift(); }
      else await new Promise((r) => setTimeout(r, 4000 * job.tries));
    }
    paint();
  }
  sending = false;
}

// ------------------------------------------------------------------ gravação
let rec = null;   // { id, stream, mr, part, sent, active (ms), since, paused, rot, wake }
const pickMime = () => ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || '';
function startPart() {
  const mime = pickMime();
  const mr = new MediaRecorder(rec.stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : {});
  const bufs = [];
  const n = ++rec.part;
  mr.ondataavailable = (e) => { if (e.data.size) bufs.push(e.data); };
  mr.onstop = () => {
    const blob = new Blob(bufs, { type: mr.mimeType || 'audio/webm' });
    const ext = /mp4/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm';
    if (blob.size > 3000) sendPart(rec?.id || mr.recId, blob, `parte-${String(n).padStart(3, '0')}.${ext}`);
  };
  mr.recId = rec.id;
  mr.start();
  rec.mr = mr;
  rec.since = Date.now();
  rec.rot = setTimeout(rotate, PART_MS);
}
// troca de parte sem buraco: a nova começa antes de a velha parar
function rotate() {
  if (!rec || rec.paused) return;
  const old = rec.mr;
  rec.active += Date.now() - rec.since;
  startPart();
  old.stop();
}
async function startRecording() {
  if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) return toast('Este navegador não grava áudio', 'error');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  } catch {
    return toast('Sem acesso ao microfone. Libere o microfone para este site no navegador.', 'error', 7000);
  }
  const r = await emit('ai:recording:new', { name: `Sessão de ${new Date().toLocaleDateString('pt-BR')}` });
  if (!r) { stream.getTracks().forEach((t) => t.stop()); return; }
  rec = { id: r.id, stream, mr: null, part: 0, sent: 0, active: 0, since: Date.now(), paused: false, rot: null, wake: null };
  try { rec.wake = await navigator.wakeLock?.request('screen'); } catch { /* sem trava de tela */ }
  startPart();
  tick = setInterval(updateTimer, 1000);
  paint();
}
function pauseRecording() {
  if (!rec) return;
  if (rec.paused) { rec.paused = false; startPart(); } else {
    rec.paused = true;
    clearTimeout(rec.rot);
    rec.active += Date.now() - rec.since;
    rec.mr.stop();
  }
  paint();
}
function stopRecording() {
  if (!rec) return;
  clearTimeout(rec.rot);
  if (!rec.paused) { rec.active += Date.now() - rec.since; rec.mr.stop(); }
  rec.stream.getTracks().forEach((t) => t.stop());
  rec.wake?.release?.().catch(() => {});
  rec = null;
  clearInterval(tick);
  toast('Gravação encerrada. As últimas partes ainda estão sendo transcritas.', 'ok', 5000);
  paint();
}
let tick = null;
addEventListener('beforeunload', (e) => { if (rec || sendQueue.length) { e.preventDefault(); e.returnValue = ''; } });

async function uploadFiles(files) {
  const list = [...files].filter((f) => f.size);
  if (!list.length) return;
  const big = list.find((f) => f.size > 25 * 1024 * 1024);
  if (big) return toast(`"${big.name}" passa de 25 MB, o limite da Groq gratuita. Divida o áudio em partes menores (ou grave pelo Tábula, que já divide).`, 'error', 9000);
  const r = await emit('ai:recording:new', { name: list[0].name.replace(/\.[^.]+$/, '').slice(0, 80) });
  if (!r) return;
  for (const f of list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }))) sendPart(r.id, f, f.name);
  toast(`${list.length} arquivo${list.length > 1 ? 's' : ''} na fila para transcrever`, 'ok');
}

// ------------------------------------------------------------------ quadro
let recSlot = null;
let lastAi = null;
// só a barra de gravação é redesenhada (o resto do quadro fica como está, com o que o mestre estiver escolhendo)
function paint() { if (recSlot?.isConnected && lastAi) setKids(recSlot, recBar(lastAi)); }
function updateTimer() {
  const el = recSlot?.querySelector('.ai-timer');
  if (el && rec) el.textContent = clock((rec.active + (rec.paused ? 0 : Date.now() - rec.since)) / 1000);
}

async function download(recId, kind, name) {
  const r = await fetch(`/api/ai/text/${recId}${kind === 'sep' ? '?kind=sep' : ''}`, { headers: { 'x-token': token() } });
  if (!r.ok) return toast('Não deu para baixar', 'error');
  const a = h('a', { href: URL.createObjectURL(new Blob([await r.text()], { type: 'text/plain' })), download: `${name}${kind === 'sep' ? ' (separado)' : ''}.txt` });
  document.body.append(a); a.click(); setTimeout(() => a.remove(), 1000);
}

function keyForm(ai) {
  const input = h('input', { type: 'password', placeholder: 'gsk_…', autocomplete: 'off', 'aria-label': 'Chave da Groq', class: 'grow' });
  return h('form', { class: 'stack tight', onsubmit: async (e) => { e.preventDefault(); if (await emit('ai:config', { key: input.value.trim() })) { toast('Chave salva', 'ok'); emit('ai:test'); } } },
    ai.hasKey ? null : h('ol', { class: 'small ai-steps' },
      h('li', {}, 'Crie uma conta grátis em ', h('a', { href: 'https://console.groq.com', target: '_blank', rel: 'noopener' }, 'console.groq.com'), ' (não pede cartão).'),
      h('li', {}, 'Em ', h('a', { href: 'https://console.groq.com/keys', target: '_blank', rel: 'noopener' }, 'API Keys'), ', clique em Create API Key e copie a chave.'),
      h('li', {}, 'Cole aqui e salve. A chave fica só no servidor do Tábula, nunca vai para os jogadores.')),
    h('div', { class: 'row gap' }, input, h('button', { class: 'btn sm primary', type: 'submit' }, 'Salvar')));
}

function jobLine(job) {
  if (!job) return null;
  const pct = Math.round((Math.max(0, job.step - (job.status === 'rodando' ? 1 : 0)) / Math.max(1, job.total)) * 100);
  if (job.status === 'rodando') {
    return h('div', { class: 'ai-job' },
      h('div', { class: 'row gap' }, h('span', { class: 'spinner' }), h('b', {}, job.label),
        h('span', { class: 'muted small' }, job.total > 1 ? `parte ${job.step} de ${job.total}` : '')),
      h('div', { class: 'ai-bar' }, h('i', { style: { width: `${job.status === 'rodando' ? Math.max(6, pct) : 100}%` } })),
      job.wait ? h('p', { class: 'muted small' }, `O plano gratuito da Groq pediu uma pausa: volta em ${job.wait} s. Pode continuar jogando.`) : null);
  }
  if (job.status === 'erro') return h('p', { class: 'ai-err small' }, `${job.label}: ${job.error}`);
  if (job.kind === 'teste') return h('p', { class: 'ai-ok small' }, `✓ Conexão com a Groq funcionando. Resposta: "${job.reply || 'ok'}"`);
  if (job.kind === 'separar') return h('p', { class: 'ai-ok small' }, '✓ Falas separadas. Baixe em "Separada" na gravação, ou peça o resumo: ele usa a versão separada.');
  if (job.kind === 'resumo' && job.pageId) {
    const page = app.state?.compendium?.find((x) => x.id === job.pageId);
    return h('div', { class: 'ai-ok stack tight' },
      h('p', { class: 'small' }, '✓ Resumo pronto: ', h('b', {}, page?.title || 'Resumo da sessão'), ', no Compêndio (só você vê; dá para editar).'),
      h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn sm', type: 'button', onclick: () => document.body.dispatchEvent(new CustomEvent('open-tab', { detail: 'compendium' })) }, icon('tomos'), ' Abrir no Compêndio'),
        h('button', { class: 'btn sm primary', type: 'button', onclick: () => emit('ai:publish', { pageId: job.pageId }).then((r) => r && toast('Resumo publicado no diário', 'ok')) }, icon('livro'), ' Publicar no diário')),
      page ? h('details', { class: 'sub' }, h('summary', {}, 'Ler aqui'), h('div', { class: 'journal-body small' }, page.body)) : null);
  }
  return null;
}

function recRow(r) {
  const ok = r.chunks.filter((c) => c.status === 'ok').length;
  const err = r.chunks.filter((c) => c.status === 'erro');
  const busy = r.chunks.find((c) => c.status !== 'ok' && c.status !== 'erro');
  const live = rec?.id === r.id;
  return h('div', { class: 'ai-rec' + (live ? ' live' : '') },
    h('div', { class: 'row gap wrap' },
      h('b', { class: 'grow' }, live ? '● ' : '', r.name),
      h('span', { class: 'muted small' }, `${clock(r.seconds)} · ${ok}/${r.chunks.length} parte${r.chunks.length === 1 ? '' : 's'} transcrita${r.chunks.length === 1 ? '' : 's'}`)),
    busy ? h('p', { class: 'muted small' }, `Parte ${busy.i + 1}: ${busy.status}…`) : null,
    err.length ? h('p', { class: 'ai-err small' }, `${err.length} parte(s) com erro: ${err[0].error} `,
      h('button', { class: 'link', type: 'button', onclick: () => emit('ai:recording:retry', { id: r.id }) }, 'Tentar de novo')) : null,
    r.live ? h('p', { class: 'ai-live small' }, h('span', { class: 'muted' }, 'Último trecho: '), `…${r.live}`) : null,
    h('div', { class: 'row gap wrap' },
      h('button', { class: 'btn ghost sm', type: 'button', disabled: !ok, onclick: () => download(r.id, 'raw', r.name) }, icon('baixar'), ' Transcrição'),
      h('button', { class: 'btn ghost sm', type: 'button', disabled: !ok, title: 'A IA reescreve como diálogo, deduzindo quem falou (mestre, jogadores, NPCs)', onclick: () => emit('ai:separate', { id: r.id }) }, icon('falas'), ' Separar quem fala'),
      r.separatedAt ? h('button', { class: 'btn ghost sm', type: 'button', onclick: () => download(r.id, 'sep', r.name) }, icon('baixar'), ' Separada') : null,
      h('span', { class: 'grow' }),
      live ? null : h('button', { class: 'btn ghost sm', type: 'button', title: 'Apagar a gravação e as transcrições', 'aria-label': `Apagar ${r.name}`,
        onclick: () => confirm(`Apagar "${r.name}" e as transcrições?`) && emit('ai:recording:delete', { id: r.id }) }, icon('lixeira'))));
}

function recapForm(state, ai) {
  const now = Date.now();
  const periods = [
    ai.lastRecapAt ? ['last', 'Desde o último resumo', ai.lastRecapAt] : null,
    ['4h', 'Últimas 4 horas', now - 4 * 3600e3],
    ['today', 'Hoje', new Date(new Date().setHours(0, 0, 0, 0)).getTime()],
    ['none', 'Sem o chat (só a gravação)', null],
  ].filter(Boolean);
  const period = h('select', { 'aria-label': 'Período do chat' }, periods.map(([k, l]) => h('option', { value: k }, l)));
  const recSel = h('select', { 'aria-label': 'Gravação' }, h('option', { value: '' }, 'Sem gravação'),
    ai.recs.filter((r) => r.chunks.some((c) => c.status === 'ok')).map((r, i) => h('option', { value: r.id, selected: i === 0 }, r.name)));
  const priv = h('input', { type: 'checkbox' });
  const go = () => {
    const p = periods.find(([k]) => k === period.value);
    emit('ai:recap', { useLog: p[0] !== 'none', from: p[2] || 0, to: Date.now(), recId: recSel.value || null, withPrivate: priv.checked });
  };
  return h('div', { class: 'stack tight' },
    h('div', { class: 'row gap wrap' }, h('label', { class: 'mini' }, 'Chat', period), h('label', { class: 'mini' }, 'Áudio', recSel)),
    h('label', { class: 'mini toggle wrap' }, priv, h('span', {}, 'Incluir rolagens e mensagens secretas')),
    h('button', { class: 'btn primary', type: 'button', disabled: !ai.hasKey || ai.job?.status === 'rodando', onclick: go }, icon('brilho'), ' Resumir a sessão'));
}

function recBar(ai) {
  const secs = rec ? (rec.active + (rec.paused ? 0 : Date.now() - rec.since)) / 1000 : 0;
  return rec
    ? h('div', { class: 'row gap wrap ai-recbar' },
      h('span', { class: 'ai-dot' + (rec.paused ? ' paused' : '') }), h('b', { class: 'ai-timer' }, clock(secs)),
      h('span', { class: 'muted small grow' }, `${rec.paused ? 'pausado · ' : ''}${rec.sent} parte${rec.sent === 1 ? '' : 's'} enviada${rec.sent === 1 ? '' : 's'}${sendQueue.length ? ` · ${sendQueue.length} na fila` : ''}`),
      h('button', { class: 'btn sm', type: 'button', onclick: pauseRecording }, icon(rec.paused ? 'tocar' : 'pausar'), rec.paused ? ' Continuar' : ' Pausar'),
      h('button', { class: 'btn sm primary', type: 'button', onclick: stopRecording }, icon('parar'), ' Parar'))
    : h('div', { class: 'row gap wrap' },
      h('button', { class: 'btn sm primary', type: 'button', disabled: !ai.hasKey, onclick: startRecording }, icon('microfone'), ' Começar a gravar'),
      h('label', { class: 'btn sm' + (ai.hasKey ? '' : ' disabled'), title: 'Áudios gravados no celular ou em outro programa (até 25 MB cada; vários de uma vez, em ordem pelo nome)' },
        icon('enviar'), ' Enviar áudios', h('input', { type: 'file', accept: 'audio/*,.webm,.m4a,.mp3,.ogg,.wav,.flac', multiple: true, hidden: true, disabled: !ai.hasKey, onchange: (e) => uploadFiles(e.target.files) })),
      sendQueue.length ? h('span', { class: 'muted small' }, `${sendQueue.length} enviando…`) : null);
}

export function aiBox(state) {
  const ai = state.ai || { recs: [] };
  lastAi = ai;
  recSlot = h('div', { class: 'ai-recslot' }, recBar(ai));
  return h('div', { class: 'stack ai-box' },
    h('p', { class: 'muted small' }, 'Resumo de cada sessão feito por IA, de graça, pela Groq: a partir do chat e das rolagens, do áudio gravado da mesa, ou dos dois. O resumo vai para o Compêndio (só você vê) e você publica no diário quando quiser.'),
    h('h4', {}, 'Conexão'),
    ai.hasKey
      ? h('div', { class: 'stack tight' },
        h('div', { class: 'row gap wrap' },
          h('span', { class: 'small' }, `✓ Chave ${ai.keyHint}${ai.fromEnv ? ' (variável GROQ_API_KEY)' : ''}`),
          h('span', { class: 'grow' }),
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => emit('ai:test') }, 'Testar'),
          ai.fromEnv ? null : h('button', { class: 'btn ghost sm', type: 'button', onclick: (e) => e.currentTarget.parentElement.after(keyForm({ hasKey: true })) }, 'Trocar chave')),
        h('label', { class: 'mini' }, 'Modelo',
          h('select', { onchange: (e) => emit('ai:config', { model: e.target.value }) },
            MODELS.map(([v, l]) => h('option', { value: v, selected: v === ai.model }, l)),
            MODELS.some(([v]) => v === ai.model) ? null : h('option', { value: ai.model, selected: true }, ai.model))))
      : keyForm(ai),
    jobLine(ai.job),
    h('h4', {}, 'Gravar a sessão'),
    h('p', { class: 'muted small' }, 'Grava o microfone deste aparelho (deixe-o perto da mesa). A cada 5 minutos uma parte vai para a Groq e volta como texto, enquanto o jogo continua. O áudio é apagado do servidor depois de transcrito.'),
    recSlot,
    ai.recs.length ? h('div', { class: 'stack tight' }, ai.recs.map(recRow)) : null,
    h('h4', {}, 'Resumir'),
    recapForm(state, ai),
    h('p', { class: 'muted small' }, 'No plano gratuito, a Groq processa uns 8 mil tokens por minuto: uma sessão longa é resumida em partes e pode levar alguns minutos. A Groq não identifica vozes; "Separar quem fala" deduz pelo contexto, então confira antes de publicar.'));
}
