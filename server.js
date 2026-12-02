// Tábula — servidor da mesa virtual.
// Rode com:  npm start   (ou: node server.js)
const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const { Server } = require('socket.io');
const store = require('./server/store');
const { roll } = require('./server/dice');
const world = require('./server/world');
const itemsLib = require('./server/items');
const cls = require('./server/classes');
const dsr = require('./server/deepspace');
const pkg = require('./package.json');
const ai = require('./server/ai');
// Regras de D&D 5e (raças, recursos de classe, ações): o mesmo arquivo que a ficha usa no navegador.
// É um módulo ES; carrega com import() antes de abrir a porta (veja o fim do arquivo).
let D5 = null;
const d5Ready = import(require('url').pathToFileURL(path.join(__dirname, 'public', 'js', 'dnd5e.mjs')).href).then((m) => { D5 = m; });

const PORT = Number(process.env.PORT) || 3000;
const D = () => store.data;
const isDS = () => D().system === 'deepspace';
const uid = () => crypto.randomBytes(8).toString('hex');
const COLORS = ['#e0b44c', '#5fb3d9', '#e06c75', '#98c379', '#c678dd', '#d19a66', '#56b6c2', '#f08fc0', '#a7a9ff'];

// ---------------------------------------------------------------- helpers
const ATTRS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const SKILLS = ['acrobatics', 'animal', 'arcana', 'athletics', 'deception', 'history', 'insight', 'intimidation',
  'investigation', 'medicine', 'nature', 'perception', 'performance', 'persuasion', 'religion', 'sleight', 'stealth', 'survival'];

const str = (v, max = 20000) => String(v ?? '').slice(0, max);
const int = (v, lo, hi, def = 0) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
};
const num = (v, lo, hi, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
};
const imgUrl = (v) => {
  const s = String(v ?? '');
  if (s === '') return '';
  if (/^\/uploads\/[a-f0-9]+\.(png|jpg|webp|gif)$/.test(s)) return s;
  if (/^https:\/\/[^\s"'<>]{1,1000}$/.test(s)) return s;
  throw new Error('Imagem inválida');
};
// Modelo 3D (Vista 3D): .glb enviado para a mesa, ou um link https para um .glb
const modelUrl = (v) => {
  const s = String(v ?? '');
  if (s === '') return '';
  if (/^\/uploads\/[a-f0-9]+\.glb$/.test(s) || /^\/modelos\/(galeria\/)?[a-z0-9-]+\.glb$/.test(s)) return s;
  if (/^https:\/\/[^\s"'<>]{1,1000}\.glb(\?[^\s"'<>]*)?$/i.test(s)) return s;
  throw new Error('Modelo 3D inválido (use um arquivo .glb)');
};
// Trilha sonora: um vídeo do YouTube (pelo id de 11 caracteres) ou um áudio enviado para a mesa
const AUDIO_RE = /^\/uploads\/[a-f0-9]+\.(mp3|ogg|wav|m4a|flac)$/;
// link direto para um arquivo de áudio em outro site (https, terminando em .mp3, .ogg…)
const AUDIO_URL_RE = /^https:\/\/[^\s"'<>]{1,1000}\.(mp3|ogg|oga|opus|wav|m4a|flac|webm)(\?[^\s"'<>]*)?$/i;
function youtubeId(v) {
  const s = String(v ?? '').trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  let u;
  try { u = new URL(s); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/) || [])[1] || null;
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}
// posição atual (em segundos) da faixa que está tocando
const musicPos = (now) => (now ? now.offset + (now.playing ? (Date.now() - now.startedAt) / 1000 : 0) : 0);
const modelScale = (v) => Math.round(num(v, 0.2, 5, 1) * 100) / 100;
const modelTurn = (v) => ((Math.round(num(v, -720, 720, 0) / 15) * 15) % 360 + 360) % 360;
const abilityMod = (score) => Math.floor((score - 10) / 2);

function hashPw(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return { salt, hash: crypto.scryptSync(String(pw), salt, 64).toString('hex') };
}
function checkPw(user, pw) {
  const h = crypto.scryptSync(String(pw), user.salt, 64);
  return crypto.timingSafeEqual(h, Buffer.from(user.hash, 'hex'));
}
function userByToken(t) {
  const id = t && D().sessions[t];
  return id ? D().users.find((u) => u.id === id) || null : null;
}
function newSession(userId) {
  const token = crypto.randomBytes(24).toString('hex');
  D().sessions[token] = userId;
  return token;
}
function validName(name) {
  const n = str(name, 40).trim();
  if (!n) throw new Error('Informe um nome');
  return n;
}
function validPassword(pw) {
  const p = String(pw ?? '');
  if (p.length < 4) throw new Error('A senha precisa ter pelo menos 4 caracteres');
  if (p.length > 200) throw new Error('Senha longa demais');
  return p;
}
function nextColor() {
  return COLORS[D().users.length % COLORS.length];
}

function newCharacter(name, ownerId) {
  return {
    id: uid(), name, ownerId: ownerId || null, img: '',
    class: '', race: '', raceId: '', raceChoice: {}, raceApplied: null, background: '', level: 1,
    hp: 10, hpMax: 10, hpTemp: 0, ac: 10, speed: '9 m', initBonus: 0,
    attrs: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    saves: {}, skills: {}, attacks: [],
    features: '', spells: '', inventory: '', notes: '',
    ...world.characterDefaults(),
    ...(isDS() ? { ds: dsr.defaults() } : {}),
  };
}

const CHAR_FIELDS = {
  name: (v) => str(v, 80).trim() || 'Sem nome',
  img: imgUrl,
  // Vista 3D: miniatura do personagem (.glb), tamanho e para onde ela olha
  model: modelUrl,
  modelScale,
  modelTurn,
  class: (v) => str(v, 80),
  race: (v) => str(v, 80),
  background: (v) => str(v, 80),
  level: (v) => int(v, 1, 20, 1),
  hp: (v) => int(v, -999, 9999),
  hpMax: (v) => int(v, 0, 9999),
  hpTemp: (v) => int(v, 0, 999),
  ac: (v) => int(v, 0, 99, 10),
  speed: (v) => str(v, 30),
  initBonus: (v) => int(v, -20, 20),
  attrs: (v) => Object.fromEntries(ATTRS.map((a) => [a, int(v?.[a], 1, 30, 10)])),
  saves: (v) => Object.fromEntries(ATTRS.filter((a) => v?.[a]).map((a) => [a, true])),
  skills: (v) => Object.fromEntries(SKILLS.filter((s) => v?.[s]).map((s) => [s, int(v[s], 0, 2)])),
  attacks: (v) => (Array.isArray(v) ? v : []).slice(0, 30).map((a) => ({
    name: str(a?.name, 80), bonus: int(a?.bonus, -30, 30), damage: str(a?.damage, 60),
  })),
  features: (v) => str(v),
  spells: (v) => str(v),
  // magias escolhidas na Biblioteca (ou escritas à mão): id do SRD, nome, círculo e se está preparada
  spellbook: (v) => (Array.isArray(v) ? v : []).slice(0, 300).map((x) => ({
    id: str(x?.id, 60), name: str(x?.name, 80).trim() || 'Magia', level: int(x?.level, 0, 9), prep: !!x?.prep,
  })),
  inventory: (v) => str(v),
  notes: (v) => str(v),
  conditions: (v) => [...new Set((Array.isArray(v) ? v : []).filter((c) => world.CONDITIONS.includes(c)))],
  slots: (v) => Array.from({ length: 9 }, (_, i) => {
    const max = int(v?.[i]?.max, 0, 9);
    return { max, used: int(v?.[i]?.used, 0, max) };
  }),
  hitDie: (v) => (['d6', 'd8', 'd10', 'd12'].includes(v) ? v : 'd8'),
  hdUsed: (v) => int(v, 0, 20),
  hdUsedBy: (v) => Object.fromEntries(['d6', 'd8', 'd10', 'd12'].map((d) => [d, int(v?.[d], 0, 20)])),
  coins: (v) => Object.fromEntries(['pc', 'pp', 'pe', 'po', 'pl'].map((k) => [k, int(v?.[k], 0, 9999999)])),
  xp: (v) => int(v, 0, 9999999),
  inspiration: (v) => !!v,
  deathSaves: (v) => ({ s: int(v?.s, 0, 3), f: int(v?.f, 0, 3) }),
  autoAc: (v) => !!v,
  hpBonus: (v) => int(v, -5, 10),
  // definidos pelo mestre (o jogador só vê)
  aspect: (v) => ({ month: str(v?.month, 40), name: str(v?.name, 80), base: str(v?.base, 2000), upgraded: str(v?.upgraded, 2000) }),
  ring: (v) => ({ name: str(v?.name, 80), base: str(v?.base, 2000), upgraded: str(v?.upgraded, 2000) }),
  // v6.6: caixas de texto extras, recursos (usos gastos), recursos criados pelo jogador e as ações do turno
  extraBoxes: (v) => (Array.isArray(v) ? v : []).slice(0, 12).map((b) => ({
    id: typeof b?.id === 'string' && /^[\w-]{1,24}$/.test(b.id) ? b.id : uid(),
    title: str(b?.title, 80), text: str(b?.text, 20000),
  })),
  resUsed: (v) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {})
    .filter(([k]) => /^[\w-]{1,24}$/.test(k)).slice(0, 40).map(([k, n]) => [k, int(n, 0, 999)]).filter(([, n]) => n > 0)),
  customRes: (v) => (Array.isArray(v) ? v : []).slice(0, 20).map((r) => {
    const max = int(r?.max, 0, 999, 1);
    return {
      id: typeof r?.id === 'string' && /^[\w-]{1,24}$/.test(r.id) ? r.id : uid(),
      name: str(r?.name, 60).trim() || 'Recurso', max, used: int(r?.used, 0, max), reset: r?.reset === 'short' ? 'short' : 'long',
    };
  }),
  turnUsed: (v) => ({ a: !!v?.a, b: !!v?.b, r: !!v?.r }),
};
const GM_ONLY_CHAR = new Set(['aspect', 'ring']);

// fichas e cenas antigas ganham os campos novos ao carregar
function migrate() {
  const d = D();
  for (const c of d.characters) {
    for (const [k, v] of Object.entries(world.characterDefaults())) if (c[k] === undefined) c[k] = v;
    cls.syncClasses(c);
    c.hpRolls = cls.hpEntries(c);
    if (isDS()) c.ds = dsr.normalize({}, c.ds);
    if (D5 && c.raceId === undefined) guessRace(c);
  }
  for (const s of d.scenes) {
    if (!s.fog) s.fog = { enabled: false, ops: [] };
    if (!s.drawings) s.drawings = [];
    if (!s.zones) s.zones = [];
    for (const t of s.tokens) {
      if (!t.conditions) t.conditions = [];
      if (t.model === undefined) Object.assign(t, { model: '', modelScale: 1, modelTurn: 0 });
      if (isDS() && !t.characterId) t.ds = dsr.normalizeTracks({}, t.ds);
    }
  }
  if (!d.calendar && isDS()) d.calendar = world.shipCalendar();
  d.calendar = world.normalizeCalendar(d.calendar);
  if (!d.rules) d.rules = { hp: 'choose' };
  if (!d.music || typeof d.music !== 'object') d.music = { list: [], now: null, loop: true };
  if (!Array.isArray(d.music.list)) d.music.list = [];
  for (const h of d.handouts) if (h.queuedFor === undefined) { h.queuedFor = null; h.order = 0; }
}
migrate();

// Ficha antiga com a raça escrita à mão: se o nome é o de uma raça da lista, liga a raça
// (traços, recursos e ações) sem somar de novo os bônus, que a ficha já tem.
function guessRace(c) {
  const n = String(c.race || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const plain = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const hit = D5.RACES.find((r) => plain(r.name) === n)
    || D5.RACES.find((r) => plain(r.base) === n && D5.RACES.filter((x) => x.base === r.base).length === 1);
  c.raceId = hit ? hit.id : '';
  if (hit) c.race = hit.name;
  c.raceChoice = hit ? D5.cleanChoice(hit, {}) : {};
  c.raceApplied = { abil: {}, skills: [], speed: hit ? D5.raceGrants(hit, c.raceChoice).speed : null, hpPerLevel: 0 };
}

// Escolher a raça: troca o que a raça anterior tinha dado pelo que a nova dá (atributos, perícias,
// deslocamento, PV por nível). Com applyAbil desligado, os atributos ficam como estão (ficha que já tinha os bônus).
function setRace(c, raceId, choice, applyAbil, text) {
  const race = D5.raceById(raceId);
  const prev = c.raceApplied || { abil: {}, skills: [], speed: null, hpPerLevel: 0 };
  const clean = race ? D5.cleanChoice(race, choice) : {};
  const g = D5.raceGrants(race, clean);
  const next = { abil: applyAbil ? g.abil : {}, skills: g.skills, speed: g.speed, hpPerLevel: g.hpPerLevel };
  c.attrs = Object.fromEntries(ATTRS.map((a) => [a, int((c.attrs?.[a] ?? 10) - (prev.abil?.[a] || 0) + (next.abil[a] || 0), 1, 30, 10)]));
  const skills = { ...(c.skills || {}) };
  for (const s of prev.skills || []) if (!next.skills.includes(s) && skills[s] === 1) delete skills[s];
  for (const s of next.skills) if (!skills[s]) skills[s] = 1;
  c.skills = skills;
  if (next.speed && (!c.speed || c.speed === prev.speed || c.speed === '9 m')) c.speed = next.speed;
  const dHp = (next.hpPerLevel || 0) - (prev.hpPerLevel || 0);
  if (dHp) {
    c.hpBonus = int((c.hpBonus || 0) + dHp, -5, 10);
    if (!c.hpAuto) { c.hpMax = Math.max(0, c.hpMax + dHp * c.level); c.hp = Math.min(c.hpMax, c.hp + Math.max(0, dHp * c.level)); }
  }
  c.raceId = race ? race.id : '';
  c.race = race ? race.name : str(text, 80);
  c.raceChoice = clean;
  c.raceApplied = next;
}

// Recursos com usos (os da classe e raça, mais os que o jogador criou)
function resourceDefs(c) {
  return [...(D5 ? D5.resourcesFor(c) : []), ...(c.customRes || []).map((r) => ({ ...r, custom: true }))];
}
// No começo do turno de alguém, a ação, a ação bônus e a reação voltam
function startTurn(entry) {
  const c = entry?.characterId && D().characters.find((x) => x.id === entry.characterId);
  if (c) c.turnUsed = { a: false, b: false, r: false };
}

// ------------------------------------------------------------ resumo da sessão com IA (v6.9)
const aiCfg = () => {
  const m = store.mesa;
  if (!m.ai || typeof m.ai !== 'object') m.ai = {};
  return { key: process.env.GROQ_API_KEY || m.ai.key || '', model: m.ai.model || 'openai/gpt-oss-120b', fromEnv: !!process.env.GROQ_API_KEY };
};
let aiJob = null;          // { kind, label, step, total, wait, status: 'rodando'|'ok'|'erro', error, pageId, at }
const chunkQueue = [];     // [{ camp, rec, i }]
let chunkBusy = false;
const fmtClock = (sec) => `${Math.floor(sec / 3600)}:${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
function readChunk(recId, i) {
  try { return JSON.parse(fs.readFileSync(path.join(AI_DIR, recId, `${i}.json`), 'utf8')); } catch { return null; }
}
// A transcrição inteira, na ordem das partes, com a hora de cada trecho
function transcriptOf(rec, withTimes = false) {
  let offset = 0;
  const out = [];
  for (const ch of rec.chunks) {
    const t = ch.status === 'ok' ? readChunk(rec.id, ch.i) : null;
    if (t) {
      if (withTimes && t.segments?.length) out.push(...t.segments.map((sg) => `[${fmtClock(offset + sg.start)}] ${sg.text}`));
      else if (t.text) out.push(withTimes ? `[${fmtClock(offset)}] ${t.text}` : t.text);
      offset += t.duration || ch.seconds || 0;
    } else offset += ch.seconds || 0;
  }
  return out.join('\n');
}
function readSeparated(rec) {
  try { return fs.readFileSync(path.join(AI_DIR, rec.id, 'separado.txt'), 'utf8'); } catch { return ''; }
}
function tableFacts() {
  const d = D();
  const gm = d.users.find((u) => u.role === 'gm');
  const players = d.users.filter((u) => u.role === 'player').map((u) => ({ name: u.name, chars: d.characters.filter((c) => c.ownerId === u.id).map((c) => c.name) }));
  return { campaign: store.campaign?.name || 'Campanha', gm: gm?.name, players };
}
function whisperPrompt() {
  const d = D();
  const names = [...new Set([
    ...d.users.map((u) => u.name), ...d.characters.map((c) => c.name),
    ...(activeScene()?.tokens || []).map((t) => t.name).filter(Boolean), ...d.compendium.map((x) => x.title),
  ])].slice(0, 60);
  return `Sessão de RPG de mesa (${store.campaign?.name || ''}). Nomes: ${names.join(', ')}.`;
}
function enqueueChunk(camp, rec, i) {
  chunkQueue.push({ camp, rec, i });
  runChunks();
}
async function runChunks() {
  if (chunkBusy) return;
  chunkBusy = true;
  while (chunkQueue.length) {
    const job = chunkQueue.shift();
    if (store.campaign?.id !== job.camp) continue;       // a campanha mudou: fica na fila do disco
    const rec = (D().aiRecs || []).find((r) => r.id === job.rec);
    const ch = rec?.chunks[job.i];
    if (!ch || ch.status === 'ok') continue;
    const file = path.join(AI_DIR, rec.id, `${ch.i}${ch.ext}`);
    try {
      ch.status = 'transcrevendo'; broadcastState();
      const t = await ai.transcribe({
        key: aiCfg().key, buf: fs.readFileSync(file), filename: `parte-${ch.i}${ch.ext}`, prompt: whisperPrompt(),
        onWait: (w) => { ch.status = `esperando a Groq (${w} s)`; broadcastState(); },
      });
      fs.writeFileSync(path.join(AI_DIR, rec.id, `${ch.i}.json`), JSON.stringify(t));
      fs.rm(file, () => {});                       // o áudio sai do servidor depois de transcrito
      Object.assign(ch, { status: 'ok', seconds: Math.round(t.duration), error: '', preview: t.text.slice(-240) });
    } catch (e) {
      Object.assign(ch, { status: 'erro', error: e.message });
    }
    store.save(); broadcastState();
  }
  chunkBusy = false;
}
// Monta o registro da sessão a partir do chat (mensagens e rolagens), de "from" até "to"
function chatLog(from, to, withPrivate) {
  const hhmm = (ts) => new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return D().chat.filter((m) => m.ts >= from && m.ts <= to && (withPrivate || !m.private)).map((m) => {
    if (m.type === 'roll') return `[${hhmm(m.ts)}] ${m.userName} rolou ${m.label ? `"${m.label}"` : m.roll?.formula}: ${m.roll?.total}${m.roll?.crit === 'success' ? ' (crítico!)' : m.roll?.crit === 'fail' ? ' (falha crítica)' : ''}`;
    if (m.type === 'system') return `[${hhmm(m.ts)}] (${m.text})`;
    return `[${hhmm(m.ts)}] ${m.userName}: ${m.text}`;
  }).join('\n');
}
function startAiJob(kind, label, run) {
  if (aiJob?.status === 'rodando') throw new Error('A IA já está trabalhando; espere terminar');
  if (!aiCfg().key) throw new Error('Falta a chave da Groq (veja acima como criar)');
  const camp = store.campaign?.id;
  aiJob = { kind, label, step: 0, total: 1, wait: 0, status: 'rodando', error: '', pageId: null, at: Date.now() };
  const job = aiJob;
  const ctx = {
    onStep: (a, b) => { job.step = a; job.total = b; job.wait = 0; broadcastState(); },
    onWait: (w) => { job.wait = w; broadcastState(); },
  };
  run(ctx).then((res) => {
    if (store.campaign?.id !== camp) throw new Error('A campanha foi trocada no meio do trabalho; rode de novo');
    Object.assign(job, { status: 'ok', ...res });
  }).catch((e) => Object.assign(job, { status: 'erro', error: e.message }))
    .finally(() => { job.wait = 0; store.save(); broadcastState(); });
}
function aiView() {
  const cfg = aiCfg();
  return {
    hasKey: !!cfg.key, keyHint: cfg.key ? `…${cfg.key.slice(-4)}` : '', fromEnv: cfg.fromEnv, model: cfg.model,
    job: aiJob, lastRecapAt: D().aiLastRecapAt || 0,
    recs: (D().aiRecs || []).map((r) => ({
      id: r.id, name: r.name, createdAt: r.createdAt, separatedAt: r.separatedAt || 0,
      chunks: r.chunks.map((c) => ({ i: c.i, status: c.status, seconds: c.seconds, error: c.error, name: c.name })),
      seconds: r.chunks.reduce((s, c) => s + (c.seconds || 0), 0),
      live: [...r.chunks].reverse().find((c) => c.preview)?.preview || '',
    })),
  };
}

// ------------------------------------------------------------ efeitos de ataques e magias (v6.8)
let srdSpellCache = null;
function srdSpell(id) {
  if (!srdSpellCache) {
    try {
      const list = JSON.parse(fs.readFileSync(path.join(__dirname, 'public', 'data', 'srd-magias.json'), 'utf8')).magias;
      srdSpellCache = new Map(list.map((x) => [x.id, { name: x.n, level: x.l }]));
    } catch { srdSpellCache = new Map(); }
  }
  return srdSpellCache.get(id) || null;
}
const tokenCenter = (t, g) => ({ x: t.x + ((t.size || 1) * g) / 2, y: t.y + ((t.size || 1) * g) / 2 });
function tokenRef(t) {
  const c = t.characterId ? D().characters.find((x) => x.id === t.characterId) : null;
  const m = !c && t.monsterId ? D().monsters.find((x) => x.id === t.monsterId) : null;
  return { c, m };
}
function tokenAC(t) {
  const { c, m } = tokenRef(t);
  return c ? Number(c.ac) || 10 : m ? Number(m.ac) || 10 : Number(t.ac) || 10;
}
function tokenSave(t, attr) {
  const { c, m } = tokenRef(t);
  if (c) return abilityMod(c.attrs?.[attr] ?? 10) + (c.saves?.[attr] ? 2 + Math.floor(((c.level || 1) - 1) / 4) : 0);
  if (m) return m.saves?.[attr] !== undefined ? Number(m.saves[attr]) : abilityMod(m.attrs?.[attr] ?? 10);
  return 0;
}
// resistência, imunidade ou vulnerabilidade da criatura ao tipo de dano (pelo texto da ficha do monstro ou da raça)
function damageNote(t, type) {
  if (!type) return null;
  const { c, m } = tokenRef(t);
  const plain = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const kinds = plain(type).split(/\s+e\s+|,\s*/);
  const has = (txt) => kinds.length === 1 && plain(txt).includes(kinds[0]);
  if (m) {
    if (has(m.immunities)) return 'imune';
    if (has(m.resistances)) return 'resistência';
    if (has(m.vulnerabilities)) return 'vulnerável';
  }
  if (c && D5) {
    const race = D5.raceById(c.raceId);
    const sum = race && D5.raceSummary(race, c.raceChoice);
    if (sum && sum.resist.some((r) => kinds.length === 1 && plain(r) === kinds[0])) return 'resistência';
  }
  return null;
}
const doubleDice = (f) => String(f).replace(/(\d*)d(\d+)/g, (_, n, sd) => `${(Number(n) || 1) * 2}d${sd}`);
const keptD20 = (r) => r.parts.find((x) => x.type === 'dice' && x.sides === 20)?.rolls.find((x) => x.kept)?.v || 0;
const d20For = (adv) => (adv === 'adv' ? '2d20kh1' : adv === 'dis' ? '2d20kl1' : '1d20');
const withBonus = (f, b) => f + (b ? (b > 0 ? `+${b}` : `${b}`) : '');

function emitFx(ev) {
  const sc = activeScene();
  if (!sc) return;
  eachSocket((sock, u) => {
    if (u.role === 'gm') return sock.emit('fx', ev);
    // jogador: só os alvos que ele vê
    const vis = (id) => { const t = sc.tokens.find((x) => x.id === id); return t && !t.hidden; };
    sock.emit('fx', { ...ev, targets: (ev.targets || []).filter((x) => vis(x.to)), from: ev.from && vis(ev.from) ? ev.from : null });
  });
}
// Dano ou cura esperando o mestre (ou aplicados na hora, se ele ligou "aplicar sozinho")
function queueEffect(e) {
  const d = D();
  if (!Array.isArray(d.fxPending)) d.fxPending = [];
  const note = e.kind === 'damage' ? damageNote(e.token, e.type) : null;
  const item = {
    id: uid(), ts: Date.now(), sceneId: e.sceneId, tokenId: e.token.id, target: e.token.name || tokenRef(e.token).c?.name || '?',
    kind: e.kind, amount: e.amount, type: e.type || '', source: e.source, note: [e.note, note].filter(Boolean).join(' · '),
    suggest: note === 'imune' ? 'skip' : note === 'resistência' ? 'half' : note === 'vulnerável' ? 'double' : 'full',
  };
  if (d.rules?.fxAuto) return applyEffect(item, item.suggest);
  d.fxPending.push(item);
  if (d.fxPending.length > 60) d.fxPending.splice(0, d.fxPending.length - 60);
}
function applyEffect(e, mode) {
  const sc = D().scenes.find((x) => x.id === e.sceneId);
  const t = sc?.tokens.find((x) => x.id === e.tokenId);
  if (!t || mode === 'skip') return;
  const n = mode === 'half' ? Math.floor(e.amount / 2) : mode === 'double' ? e.amount * 2 : e.amount;
  const { c } = tokenRef(t);
  if (e.kind === 'heal') {
    if (c) c.hp = Math.min(c.hpMax, Math.max(0, c.hp) + n); else t.hp = Math.min(t.hpMax || 9999, Math.max(0, t.hp || 0) + n);
  } else if (c) {
    const fromTemp = Math.min(c.hpTemp || 0, n);
    c.hpTemp = (c.hpTemp || 0) - fromTemp;
    c.hp = Math.max(-999, c.hp - (n - fromTemp));
  } else t.hp = Math.max(-999, (t.hp || 0) - n);
  emitFx({ kind: 'number', targets: [{ to: t.id }], text: e.kind === 'heal' ? `+${n}` : n ? `-${n}` : '0', heal: e.kind === 'heal' });
}
// Alvos escolhidos (o jogador não mira em token escondido)
function pickTargets(user, sc, ids, max) {
  const out = [];
  for (const id of (Array.isArray(ids) ? ids : []).slice(0, max)) {
    const t = sc.tokens.find((x) => x.id === id);
    if (!t || (t.hidden && user.role !== 'gm')) throw new Error('Alvo não encontrado');
    out.push(t);
  }
  return out;
}

function activeScene() {
  return D().scenes.find((s) => s.id === D().activeSceneId) || null;
}
function findScene(id) {
  const s = D().scenes.find((x) => x.id === id);
  if (!s) throw new Error('Cena não encontrada');
  return s;
}
function findToken(sceneId, id) {
  const t = findScene(sceneId).tokens.find((x) => x.id === id);
  if (!t) throw new Error('Token não encontrado');
  return t;
}
function findChar(id) {
  const c = D().characters.find((x) => x.id === id);
  if (!c) throw new Error('Personagem não encontrado');
  return c;
}
function requireGM(user) {
  if (user.role !== 'gm') throw new Error('Só o mestre pode fazer isso');
}
function canMoveToken(user, token) {
  if (user.role === 'gm') return true;
  if (!token.characterId) return false;
  const c = D().characters.find((x) => x.id === token.characterId);
  return !!c && c.ownerId === user.id;
}

// Deep Space: áreas restritas da nave. O token do jogador só entra numa área trancada se o personagem
// tem o nível de acesso dela (ou a Chave de Autorização Especial, nas áreas "E"). O mestre move tudo.
const ZONE_LEVEL = { A: 'nível A', B: 'nível B', C: 'nível C', E: 'autorização especial' };
const inZone = (z, x, y) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
function blockingZone(user, scene, token, x, y) {
  if (user.role === 'gm' || !isDS() || !token.characterId || !scene.zones?.length) return null;
  const c = D().characters.find((k) => k.id === token.characterId);
  const half = (token.size * scene.gridSize) / 2;
  const [nx, ny, ox, oy] = [x + half, y + half, token.x + half, token.y + half];
  return scene.zones.find((z) => !z.open && inZone(z, nx, ny) && !inZone(z, ox, oy) && !dsr.canEnter(c, z.level)) || null;
}

// ----------------------------------------------------------- state views
const online = new Map(); // userId -> nº de conexões abertas

function hpState(hp, hpMax) {
  if (!hpMax) return 'ok';
  if (hp <= 0) return 'down';
  if (hp <= hpMax / 2) return 'bloodied';
  return 'ok';
}

function viewFor(u) {
  const d = D();
  const gm = u.role === 'gm';
  const users = d.users.map((x) => ({ id: x.id, name: x.name, role: x.role, color: x.color, dice: x.dice || null, online: online.has(x.id) }));

  const ds = isDS();
  const characters = d.characters.map((c) => (gm || c.ownerId === u.id ? c : {
    id: c.id, name: c.name, img: c.img, ownerId: c.ownerId, class: c.class, race: c.race, level: c.level,
    hp: c.hp, hpMax: c.hpMax, hpTemp: c.hpTemp, conditions: c.conditions,
    equip: ds ? [] : itemsLib.publicEquipment(c),
    model: c.model, modelScale: c.modelScale, modelTurn: c.modelTurn,
    // Deep Space: os outros veem a profissão e os ferimentos (a sanidade fica com o dono e o mestre)
    ...(ds ? { ds: { prof: c.ds?.prof || '', look: c.ds?.look || '', health: c.ds?.health || [] } } : {}),
  }));

  const act = activeScene();
  let scene = null;
  if (act) {
    scene = {
      ...act,
      // jogador não recebe NPC oculto nem NPC escondido pela névoa
      tokens: act.tokens
        .filter((t) => gm || !t.hidden)
        .filter((t) => gm || t.characterId || !world.isCovered(act.fog, t.x + (t.size * act.gridSize) / 2, t.y + (t.size * act.gridSize) / 2))
        .map((t) => {
          if (gm || t.characterId) return t;
          const { hp, hpMax, monsterId, ds: tracks, notes, ...rest } = t; // jogador não vê PV exato nem a ficha do NPC
          if (ds) {
            const v = dsr.vitals(tracks);
            return { ...rest, hpState: v.hp <= 0 ? 'down' : v.hp <= 3 ? 'bloodied' : 'ok' };
          }
          return { ...rest, hpState: hpState(hp, hpMax) };
        }),
    };
  }

  const ini = d.initiative;
  const initiative = { ...ini, entries: ini.entries.filter((e) => gm || !e.hidden) };

  const handouts = gm
    ? d.handouts.slice().sort((a, b) => (a.queuedFor && b.queuedFor ? a.order - b.order : 0))
    : d.handouts
      .filter((h) => h.recipients.includes('all') || h.recipients.includes(u.id))
      .map(({ id, title, body, img, createdAt }) => ({ id, title, body, img, createdAt }));

  const compendium = gm ? d.compendium : d.compendium.filter((x) => x.visibility === 'all');

  const camp = store.campaign;
  return {
    me: { id: u.id, name: u.name, role: u.role, color: u.color },
    campaign: camp ? { id: camp.id, name: camp.name, system: d.system } : null,
    campaigns: gm ? store.listCampaigns() : undefined,
    version: pkg.version,
    users,
    characters,
    scene,
    scenes: gm ? d.scenes.map((s) => ({ id: s.id, name: s.name, img: s.img, tokens: s.tokens.length })) : [],
    activeSceneId: d.activeSceneId,
    initiative,
    handouts,
    journal: d.journal,
    compendium,
    monsters: gm ? d.monsters : [],
    fxPending: gm ? (d.fxPending || []).filter((e) => e.sceneId === d.activeSceneId) : undefined,
    ai: gm ? aiView() : undefined,
    calendar: d.calendar,
    // trilha: todo mundo recebe o que está tocando; a lista é do mestre
    music: (() => {
      const m = d.music || { list: [], now: null, loop: true };
      const item = m.now && m.list.find((x) => x.id === m.now.id);
      return {
        now: item ? { ...m.now, kind: item.kind, src: item.src, title: item.title } : null,
        loop: !!m.loop,
        list: gm ? m.list : undefined,
        serverNow: Date.now(),
      };
    })(),
    rules: d.rules || { hp: 'choose' },
    update: gm && latestVersion && newer(latestVersion, pkg.version) ? { current: pkg.version, latest: latestVersion, script: UPDATE_SCRIPT } : null,
  };
}

function canSeeMsg(user, m) {
  if (!m.private) return true;
  return user.role === 'gm' || m.userId === user.id;
}

// --------------------------------------------------------------- app http
const app = express();
app.disable('x-powered-by');
// o navegador não "adivinha" o tipo de um arquivo enviado e a mesa não abre dentro de outro site
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  // o player do YouTube precisa saber de que site vem (só o endereço da mesa, sem o caminho)
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
const smallJson = express.json({ limit: '1mb' });
app.use((req, res, next) => (req.path === '/api/restore' ? next() : smallJson(req, res, next)));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(store.UPLOADS, { maxAge: '7d' }));

function auth(req, res, next) {
  const u = userByToken(req.get('x-token'));
  if (!u) return res.status(401).json({ error: 'Sessão expirada. Entre de novo.' });
  req.user = u;
  next();
}

app.get('/api/status', (req, res) => {
  const camp = store.campaign;
  res.json({
    needsSetup: D().users.length === 0,
    users: D().users.map((u) => ({ id: u.id, name: u.name })),
    // a tela de entrada já usa o visual do sistema da campanha aberta
    campaign: camp ? { name: camp.name, system: camp.system } : null,
  });
});

app.post('/api/setup', (req, res) => {
  try {
    if (D().users.length) return res.status(403).json({ error: 'A mesa já foi configurada' });
    const { salt, hash } = hashPw(validPassword(req.body.password));
    const user = { id: uid(), name: validName(req.body.name), role: 'gm', salt, hash, color: COLORS[0] };
    // a primeira campanha nasce junto com a mesa (sistema escolhido na tela de configuração)
    if (!store.campaign) {
      const system = store.SYSTEMS.includes(req.body.system) ? req.body.system : 'dnd5e';
      store.createCampaign(str(req.body.campaign, 60).trim() || 'Minha campanha', system);
      migrate();
    }
    D().users.push(user);
    const token = newSession(user.id);
    store.save();
    res.json({ token });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

const failed = new Map(); // ip -> { n, until }
app.post('/api/login', (req, res) => {
  const ip = req.ip;
  const f = failed.get(ip);
  if (f && f.until > Date.now()) return res.status(429).json({ error: 'Muitas tentativas. Espere um minuto.' });
  const user = D().users.find((u) => u.id === req.body.userId);
  if (!user || !checkPw(user, req.body.password ?? '')) {
    const n = (f?.n || 0) + 1;
    failed.set(ip, { n, until: n >= 8 ? Date.now() + 60_000 : 0 });
    return setTimeout(() => res.status(401).json({ error: 'Senha incorreta' }), 400);
  }
  failed.delete(ip);
  const token = newSession(user.id);
  store.save();
  res.json({ token });
});

app.post('/api/logout', auth, (req, res) => {
  delete D().sessions[req.get('x-token')];
  store.save();
  res.json({ ok: true });
});

const EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };
// áudio da trilha sonora
const AUDIO_EXT = {
  'audio/mpeg': '.mp3', 'audio/mp3': '.mp3', 'audio/ogg': '.ogg', 'audio/wav': '.wav', 'audio/x-wav': '.wav', 'audio/wave': '.wav',
  'audio/mp4': '.m4a', 'audio/x-m4a': '.m4a', 'audio/aac': '.m4a', 'audio/flac': '.flac', 'audio/x-flac': '.flac',
};
const KIND = { '.png': 'img', '.jpg': 'img', '.webp': 'img', '.gif': 'img', '.glb': 'model', '.mp3': 'audio', '.ogg': 'audio', '.wav': 'audio', '.m4a': 'audio', '.flac': 'audio' };
// Modelos 3D (.glb): o navegador costuma mandar como "application/octet-stream", então vale a extensão
const isGlb = (file) => /\.glb$/i.test(file.originalname || '')
  && ['model/gltf-binary', 'application/octet-stream', ''].includes(file.mimetype || '');
const AUDIO_NAME = /\.(mp3|ogg|oga|wav|m4a|flac)$/i;
const fileExt = (file) => EXT[file.mimetype] || AUDIO_EXT[file.mimetype] || (isGlb(file) ? '.glb' : null)
  // alguns navegadores mandam áudio sem tipo: vale a extensão (a assinatura é conferida depois)
  || (AUDIO_NAME.test(file.originalname || '') && ['application/octet-stream', ''].includes(file.mimetype || '')
    ? '.' + file.originalname.split('.').pop().toLowerCase().replace('oga', 'ogg') : null);
// Tipo real do arquivo pela assinatura (primeiros bytes); null se não for nenhum dos aceitos
function sniffType(b) {
  const at = (s, off = 0) => b.length >= off + s.length && b.toString('latin1', off, off + s.length) === s;
  if (at('glTF')) return '.glb';
  if (at('\x89PNG\r\n\x1a\n')) return '.png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return '.jpg';
  if (at('GIF87a') || at('GIF89a')) return '.gif';
  if (at('RIFF') && at('WEBP', 8)) return '.webp';
  if (at('ID3') || (b.length >= 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return '.mp3';
  if (at('OggS')) return '.ogg';
  if (at('RIFF') && at('WAVE', 8)) return '.wav';
  if (at('ftyp', 4)) return '.m4a';
  if (at('fLaC')) return '.flac';
  return null;
}
const upload = multer({
  storage: multer.diskStorage({
    destination: store.UPLOADS,
    filename: (req, file, cb) => cb(null, uid() + uid() + fileExt(file)),
  }),
  limits: { fileSize: 40 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, !!fileExt(file)),
});
// ------------------------------------------------- IA: partes do áudio da sessão (só o mestre)
const AI_DIR = path.join(store.DATA_DIR, 'ia');
const AUDIO_SNIFF = (b) => (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 ? '.webm' : sniffType(b));
const aiUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });
app.post('/api/ai/audio', auth, (req, res) => {
  if (req.user.role !== 'gm') return res.status(403).json({ error: 'Só o mestre grava a sessão' });
  aiUpload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Parte grande demais: a Groq gratuita aceita até 25 MB por arquivo' : err.message });
    try {
      const rec = (D().aiRecs || []).find((r) => r.id === req.body.rec);
      if (!rec) return res.status(404).json({ error: 'Gravação não encontrada' });
      const ext = req.file && AUDIO_SNIFF(req.file.buffer.subarray(0, 12));
      if (!ext || !['.webm', '.ogg', '.mp3', '.wav', '.m4a', '.flac'].includes(ext)) return res.status(400).json({ error: 'Esse arquivo não é um áudio que a Groq aceite (WEBM, OGG, MP3, WAV, M4A, FLAC)' });
      if (rec.chunks.length >= 400) return res.status(400).json({ error: 'Partes demais nesta gravação' });
      const i = rec.chunks.length;
      fs.mkdirSync(path.join(AI_DIR, rec.id), { recursive: true });
      fs.writeFileSync(path.join(AI_DIR, rec.id, `${i}${ext}`), req.file.buffer);
      rec.chunks.push({ i, status: 'fila', ext, seconds: 0, error: '', at: Date.now(), name: str(req.body.name || req.file.originalname, 80) });
      store.save();
      enqueueChunk(store.campaign?.id, rec.id, i);
      broadcastState();
      res.json({ i });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
});
// texto da gravação (transcrição crua ou separada por quem fala), para baixar
app.get('/api/ai/text/:rec', auth, (req, res) => {
  if (req.user.role !== 'gm') return res.status(403).json({ error: 'Só o mestre' });
  const rec = (D().aiRecs || []).find((r) => r.id === req.params.rec);
  if (!rec) return res.status(404).json({ error: 'Gravação não encontrada' });
  const text = req.query.kind === 'sep' ? readSeparated(rec) : transcriptOf(rec, true);
  res.type('text/plain; charset=utf-8').send(text || '');
});

app.post('/api/upload', auth, (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Arquivo grande demais (máx. 40 MB)' : err.message;
      return res.status(400).json({ error: msg });
    }
    if (!req.file) return res.status(400).json({ error: 'Envie uma imagem PNG, JPG, WEBP ou GIF (ou um modelo 3D .glb, ou um áudio MP3, OGG, WAV, M4A ou FLAC)' });
    // confere a assinatura do arquivo: o tipo que o navegador diz não basta
    let head = Buffer.alloc(12);
    try {
      const fd = fs.openSync(req.file.path, 'r');
      fs.readSync(fd, head, 0, 12, 0);
      fs.closeSync(fd);
    } catch { head = Buffer.alloc(0); }
    const claimed = KIND[path.extname(req.file.filename)];
    const real = sniffType(head);
    if (!real || KIND[real] !== claimed) {
      fs.rm(req.file.path, () => {});
      const what = { model: 'um modelo .glb válido', audio: 'um áudio válido (MP3, OGG, WAV, M4A ou FLAC)', img: 'uma imagem válida' }[claimed];
      return res.status(400).json({ error: `Esse arquivo não é ${what}` });
    }
    // arquivo com a extensão trocada (um PNG chamado .jpg, por exemplo): guarda com a extensão certa
    let name = req.file.filename;
    if (!name.endsWith(real)) {
      const fixed = name.replace(/\.[a-z]+$/, real);
      try { fs.renameSync(req.file.path, path.join(store.UPLOADS, fixed)); name = fixed; } catch { /* fica como veio */ }
    }
    res.json({ url: '/uploads/' + name });
  });
});

// Carregar um arquivo de backup (.json baixado antes) — só o mestre
app.post('/api/restore', express.json({ limit: '50mb' }), auth, (req, res) => {
  if (req.user.role !== 'gm') return res.status(403).json({ error: 'Só o mestre' });
  try {
    restoreFrom(req.body, req.user);
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.get('/api/backup', auth, (req, res) => {
  if (req.user.role !== 'gm') return res.status(403).json({ error: 'Só o mestre' });
  const stamp = new Date().toISOString().slice(0, 10);
  const name = (store.campaign?.name || 'campanha').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'campanha';
  res.setHeader('Content-Disposition', `attachment; filename="tabula-${name}-${stamp}.json"`);
  res.json(store.exportCampaign());
});

// ------------------------------------------------------------- realtime
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 2e6 });

function eachSocket(fn) {
  for (const s of io.sockets.sockets.values()) {
    const u = D().users.find((x) => x.id === s.data.userId);
    if (u) fn(s, u);
  }
}
let pending = false;
function broadcastState() {
  if (pending) return;
  pending = true;
  setImmediate(() => {
    pending = false;
    eachSocket((s, u) => s.emit('state', viewFor(u)));
  });
}
function pushChat(msg) {
  const d = D();
  d.chat.push(msg);
  if (d.chat.length > 300) d.chat.splice(0, d.chat.length - 300);
  eachSocket((s, u) => { if (canSeeMsg(u, msg)) s.emit('chat', msg); });
}
function chatBase(user, extra) {
  return { id: uid(), ts: Date.now(), userId: user.id, userName: user.name, color: user.color, private: false, ...extra };
}
// Iniciativa: D&D rola 1d20 + DES; Deep Space, 1d10 (+1 com Velocidade especializada)
const initDie = () => (isDS() ? '1d10' : '1d20');
const initBonusOf = (c) => (isDS() ? dsr.initBonus(c) : abilityMod(c.attrs.dex) + (c.initBonus || 0));
function sortInitiative() {
  D().initiative.entries.sort((a, b) => b.value - a.value || (b.tiebreak || 0) - (a.tiebreak || 0));
}
// avisa o dono de um personagem que um item chegou na mochila dele (se não foi ele mesmo que pôs)
function notifyItem(actor, c, name, fromName) {
  if (!c.ownerId || c.ownerId === actor.id) return;
  eachSocket((s, u) => {
    if (u.id === c.ownerId) s.emit('item:new', { char: c.name, name, from: fromName || (actor.role === 'gm' ? 'O mestre' : actor.name) });
  });
}
function myChar(user, id) {
  const c = findChar(id);
  if (user.role !== 'gm' && c.ownerId !== user.id) throw new Error('Esse personagem não é seu');
  if (!Array.isArray(c.items)) c.items = [];
  return c;
}
function findItem(c, id) {
  const it = c.items.find((x) => x.id === id);
  if (!it) throw new Error('Item não encontrado');
  return it;
}

function notifyHandout(h, prevRecipients) {
  const before = new Set(prevRecipients);
  eachSocket((s, u) => {
    if (u.role === 'gm') return;
    const now = h.recipients.includes('all') || h.recipients.includes(u.id);
    const had = before.has('all') || before.has(u.id);
    if (now && !had) s.emit('handout:new', { id: h.id, title: h.title });
  });
}

// Volta a campanha para um backup. Antes, guarda o estado atual (para poder desfazer).
function restoreFrom(obj, user) {
  const sysBefore = D().system;
  const before = store.snapshot('antes-de-restaurar');
  store.replace(obj);
  migrate();
  console.log(`  [backup] ${user.name} restaurou um backup (o estado anterior ficou em ${path.join(store.BACKUPS, before)})`);
  // backup de outro sistema de jogo: as telas precisam recarregar com o visual e a ficha certos
  if (D().system !== sysBefore) return announceCampaign(user);
  eachSocket((s, u) => s.emit('chat:history', D().chat.filter((m) => canSeeMsg(u, m))));
  for (const s of io.sockets.sockets.values()) s.emit('restored', { by: user.name });
  broadcastState();
}

// Avisa todo mundo que a campanha aberta mudou: as telas recarregam (visual, ficha e mapa do outro sistema)
function announceCampaign(user) {
  const c = store.campaign;
  console.log(`  [campanha] ${user.name} abriu "${c.name}" (${store.SYSTEM_LABEL[c.system]})`);
  io.emit('campaign:changed', { id: c.id, name: c.name, system: c.system, by: user.name });
  broadcastState();
}

let closing = false;
function closeTable(reason, label) {
  if (closing) return;
  closing = true;
  console.log('\n  Salvando a campanha…');
  try {
    store.flush();
    if (D().users.length && store.campaign) {
      const name = store.snapshot(label);
      console.log(`  ✓ Campanha "${store.campaign.name}" salva. Backup desta sessão: ${path.join(store.BACKUPS, name)}`);
    } else {
      console.log('  ✓ Campanha salva.');
    }
  } catch (e) {
    console.error('  [ERRO] ao salvar:', e.message);
  }
  console.log(`  ${reason}\n`);
}

const handlers = {
  // ---------- campanhas (mestre): várias guardadas, uma aberta por vez
  'campaign:create'(user, p) {
    requireGM(user);
    const id = store.createCampaign(p.name, p.system);
    if (p.open) handlers['campaign:open'](user, { id });
    return { id };
  },
  'campaign:open'(user, p) {
    requireGM(user);
    if (store.switchCampaign(p.id)) {
      migrate();
      resumeChunks();
      D().initiative.active = false;
      announceCampaign(user);
    }
    return { silent: true };
  },
  'campaign:rename'(user, p) {
    requireGM(user);
    store.renameCampaign(p.id, p.name);
  },
  'campaign:delete'(user, p) {
    requireGM(user);
    store.deleteCampaign(p.id);
  },

  // ---------- usuários (mestre)
  'user:create'(user, p) {
    requireGM(user);
    const name = validName(p.name);
    if (D().users.some((u) => u.name.toLowerCase() === name.toLowerCase())) throw new Error('Já existe alguém com esse nome');
    const role = ['gm', 'player', 'viewer'].includes(p.role) ? p.role : 'player';
    const { salt, hash } = hashPw(validPassword(p.password));
    const u = { id: uid(), name, role, salt, hash, color: nextColor() };
    D().users.push(u);
    return { id: u.id };
  },
  'user:update'(user, p) {
    requireGM(user);
    const u = D().users.find((x) => x.id === p.id);
    if (!u) throw new Error('Usuário não encontrado');
    if (p.name !== undefined) u.name = validName(p.name);
    if (p.password !== undefined) Object.assign(u, hashPw(validPassword(p.password)));
    if (p.role !== undefined && u.id !== user.id) u.role = ['gm', 'player', 'viewer'].includes(p.role) ? p.role : u.role;
    if (p.color !== undefined && /^#[0-9a-f]{6}$/i.test(p.color)) u.color = p.color;
  },
  // Aparência dos dados 3D de quem pede (todos veem os dados dele assim). null = a cor do jogador.
  'user:dice'(user, p) {
    const u = D().users.find((x) => x.id === user.id);
    if (!u) throw new Error('Usuário não encontrado');
    const hex = (v) => (v == null || v === '' ? null : /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined);
    const body = hex(p.body), ink = hex(p.ink);
    if (body === undefined || ink === undefined) throw new Error('Cor inválida');
    const mat = ['plastico', 'metal', 'cristal', 'pedra', 'neon'].includes(p.mat) ? p.mat : 'plastico';
    u.dice = { body, ink, mat };
  },
  'user:delete'(user, p) {
    requireGM(user);
    if (p.id === user.id) throw new Error('Você não pode excluir a sua própria conta');
    const d = D();
    d.users = d.users.filter((u) => u.id !== p.id);
    for (const [t, id] of Object.entries(d.sessions)) if (id === p.id) delete d.sessions[t];
    for (const c of d.characters) if (c.ownerId === p.id) c.ownerId = null;
    for (const h of d.handouts) h.recipients = h.recipients.filter((r) => r !== p.id);
    io.in('u:' + p.id).disconnectSockets(true);
  },

  // ---------- personagens
  'character:create'(user, p) {
    requireGM(user);
    const owner = p.ownerId && D().users.find((u) => u.id === p.ownerId);
    const c = newCharacter(CHAR_FIELDS.name(p.name), owner ? owner.id : null);
    cls.syncClasses(c);
    D().characters.push(c);
    return { id: c.id };
  },
  'character:update'(user, p) {
    const c = findChar(p.id);
    const gm = user.role === 'gm';
    if (!gm && c.ownerId !== user.id) throw new Error('Esse personagem não é seu');
    const patch = { ...(p.patch || {}) };
    if ('ownerId' in patch) requireGM(user);
    if (c.hpAuto) delete patch.hpMax;          // com PV pela classe, o máximo é calculado
    if ((c.classes?.length || 0) > 1 && !('classes' in patch)) { delete patch.class; delete patch.level; delete patch.hitDie; }
    const prevMax = c.hpMax;
    if (!gm && Object.keys(patch).some((k) => GM_ONLY_CHAR.has(k))) throw new Error('O aspecto e o anel são definidos pelo mestre');
    // raça escrita à mão no lugar de uma da lista: desfaz o que a da lista tinha dado
    if ('race' in patch && c.raceId && D5) { setRace(c, '', {}, true, patch.race); delete patch.race; }
    for (const [k, v] of Object.entries(patch)) {
      if (k === 'ownerId') {
        requireGM(user);
        c.ownerId = v && D().users.some((u) => u.id === v) ? v : null;
      } else if (k === 'ds') {
        // Deep Space: o nível de acesso é do mestre (a profissão já define um)
        if (!gm && v && v.access !== undefined && v.access !== (c.ds?.access || '')) throw new Error('O nível de acesso é definido pelo mestre');
        c.ds = dsr.normalize(v, c.ds);
      } else if (CHAR_FIELDS[k]) {
        c[k] = CHAR_FIELDS[k](v);
      }
    }
    // classes: com uma classe só, a ficha edita class/level/hitDie; com várias (multiclasse), a lista manda
    const keys = new Set(Object.keys(patch));
    if (keys.has('classes')) {
      const next = cls.normalizeClasses(patch.classes, c.classes || []);
      if (!next.length) throw new Error('O personagem precisa de pelo menos uma classe');
      const ids = new Set(next.map((k) => k.id));
      c.hpRolls = cls.hpEntries(c).filter((r) => ids.has(r.cid));   // classe removida leva junto os PV dela
      c.classes = next;
    }
    cls.syncClasses(c, keys);
    cls.applyAutoHp(c, prevMax);
    itemsLib.applyAutoAc(c);
    return { hitDie: c.hitDie };
  },
  // Importar uma ficha (arquivo do Tábula ou ficha oficial em PDF, já lida no navegador).
  // Com id: substitui a ficha (o dono ou o mestre); sem id: o mestre cria um personagem novo.
  'character:import'(user, p) {
    const data = p.data && typeof p.data === 'object' ? p.data : null;
    if (!data) throw new Error('Arquivo de ficha vazio');
    if (data.ds && !isDS()) throw new Error('Essa ficha é do Deep Space; abra uma campanha de Deep Space para importar');
    let c;
    if (p.id) {
      c = myChar(user, p.id);
    } else {
      requireGM(user);
      if (D().characters.length >= 500) throw new Error('Personagens demais nesta campanha');
      const owner = p.ownerId && D().users.find((u) => u.id === p.ownerId);
      c = newCharacter('Importado', owner ? owner.id : null);
      D().characters.push(c);
    }
    const keep = { id: c.id, ownerId: c.ownerId, aspect: c.aspect, ring: c.ring };
    Object.assign(c, newCharacter('Importado', c.ownerId), keep);
    for (const [k, v] of Object.entries(data)) {
      if (k === 'ownerId' || k === 'id' || (GM_ONLY_CHAR.has(k) && user.role !== 'gm')) continue;
      if (CHAR_FIELDS[k]) c[k] = CHAR_FIELDS[k](v);
    }
    if (data.ds && isDS()) c.ds = dsr.normalize(data.ds, c.ds);
    // classes: mantém os ids do arquivo (as rolagens de PV apontam para eles)
    const classes = cls.normalizeClasses(data.classes, Array.isArray(data.classes) ? data.classes : []);
    c.classes = classes.length ? classes : [];
    cls.syncClasses(c, new Set(classes.length ? ['classes'] : ['class', 'level']));
    c.hpAuto = !!data.hpAuto;
    const ids = new Set(c.classes.map((k) => k.id));
    c.hpRolls = (Array.isArray(data.hpRolls) ? data.hpRolls : []).slice(0, 40)
      .map((r) => ({ cid: str(r?.cid, 24), v: int(r?.v, 1, 12, 1) })).filter((r) => ids.has(r.cid));
    // itens
    c.items = (Array.isArray(data.items) ? data.items : []).slice(0, itemsLib.MAX_ITEMS).map((raw) => {
      const it = itemsLib.normalizeItem(raw, null, imgUrl);
      it.id = uid();
      it.slot = null;
      return { it, slot: typeof raw?.slot === 'string' ? raw.slot : null, grip: raw?.grip, attuned: !!raw?.attuned };
    }).map(({ it, slot, grip, attuned }, _i, all) => {
      if (slot) { try { itemsLib.equip(all.map((x) => x.it), it, slot, grip); } catch { it.slot = null; } }
      it.attuned = attuned && it.attune;
      return it;
    });
    // raça: a da lista, com o que ela já deu (os atributos do arquivo já trazem os bônus)
    const race = D5?.raceById(data.raceId);
    c.raceId = race ? race.id : '';
    c.raceChoice = race ? D5.cleanChoice(race, data.raceChoice) : {};
    const ap = data.raceApplied || {};
    c.raceApplied = race ? {
      abil: Object.fromEntries(ATTRS.filter((a) => ap.abil?.[a]).map((a) => [a, int(ap.abil[a], -5, 5)])),
      skills: (Array.isArray(ap.skills) ? ap.skills : []).filter((x) => SKILLS.includes(x)),
      speed: ap.speed ? str(ap.speed, 30) : null, hpPerLevel: int(ap.hpPerLevel, 0, 2),
    } : null;
    if (!race) c.race = str(data.race, 80);
    cls.syncHitDice(c);
    if (c.hpAuto) cls.applyAutoHp(c, c.hpMax);
    itemsLib.applyAutoAc(c);
    return { id: c.id, name: c.name };
  },
  // ---------- efeitos: ataque com arma contra alvos no mapa (personagem do jogador ou monstro do mestre)
  'fx:attack'(user, p) {
    const sc = activeScene();
    if (!sc) throw new Error('Nenhuma cena ativa');
    let attacker = null;
    let who;
    if (p.charId) {
      const c = myChar(user, p.charId);
      attacker = sc.tokens.find((t) => t.characterId === c.id) || null;
      who = c.name;
    } else {
      requireGM(user);
      attacker = sc.tokens.find((t) => t.id === p.tokenId);
      if (!attacker) throw new Error('Escolha o token que ataca');
      who = attacker.name;
    }
    const targets = pickTargets(user, sc, p.targets, 10);
    if (!targets.length) throw new Error('Escolha um alvo');
    const name = str(p.name, 80).trim() || 'Ataque';
    const bonus = int(p.toHit, -30, 40);
    const dmg = str(p.damage, 60).replace(/\s+/g, '');
    const type = str(p.dmgType, 30);
    const priv = !!p.private && user.role === 'gm';
    const results = [];
    for (const t of targets) {
      const tName = t.name || tokenRef(t).c?.name || 'alvo';
      const atk = roll(withBonus(d20For(p.adv), bonus));
      const nat = keptD20(atk);
      const crit = nat === 20;
      const hit = crit || (nat !== 1 && atk.total >= tokenAC(t));
      pushChat(chatBase(user, { type: 'roll', label: `${who}: ${name} → ${tName} · ${crit ? 'CRÍTICO!' : hit ? 'acertou' : 'errou'}`, roll: atk, private: priv || !!t.hidden }));
      if (hit && dmg) {
        const dr = roll(crit ? doubleDice(dmg) : dmg);
        pushChat(chatBase(user, { type: 'roll', label: `${name} → ${tName} — dano${type ? ' ' + type : ''}${crit ? ' (crítico)' : ''}`, roll: dr, private: priv || !!t.hidden }));
        queueEffect({ sceneId: sc.id, token: t, kind: 'damage', amount: dr.total, type, source: `${who} — ${name}`, note: crit ? 'crítico' : '' });
      }
      results.push({ to: t.id, hit, crit });
    }
    emitFx({ kind: p.melee ? 'melee' : 'ranged', from: attacker?.id || null, targets: results, dmgType: type });
    return { results: results.map((r) => ({ hit: r.hit, crit: r.crit })) };
  },
  // ---------- efeitos: magia (ou Arma de Sopro / Repreensão Infernal) com alvos ou área no mapa
  'fx:spell'(user, p) {
    const sc = activeScene();
    if (!sc) throw new Error('Nenhuma cena ativa');
    const c = myChar(user, p.charId);
    const caster = sc.tokens.find((t) => t.characterId === c.id) || null;
    let plan; let name; let res = null;
    if (p.action === 'sopro') {
      plan = D5.breathPlan(c);
      if (!plan) throw new Error('Só draconatos têm Arma de Sopro');
      name = 'Arma de Sopro'; res = 'sopro';
    } else if (p.action === 'repreensao') {
      plan = { ...D5.spellPlan(c, 'hellish-rebuke', 2, 1), dc: 8 + 2 + Math.floor(((c.level || 1) - 1) / 4) + abilityMod(c.attrs?.cha ?? 10) };
      name = 'Repreensão Infernal'; res = 'repreensao';
    } else {
      const sp = srdSpell(p.spellId);
      if (!sp) throw new Error('Magia desconhecida');
      plan = D5.spellPlan(c, p.spellId, int(p.slot, 0, 9), sp.level);
      if (!plan) throw new Error('Essa magia ainda não tem efeito no mapa');
      name = sp.name;
    }
    // gasta o espaço de magia (ou o uso da raça)
    if (res) {
      const def = D5.resourcesFor(c).find((r) => r.id === res);
      if (!def) throw new Error(`${name} ainda não está disponível`);
      const used = c.resUsed?.[res] || 0;
      if (used >= def.max) throw new Error(`Sem usos de ${name}`);
      c.resUsed = { ...(c.resUsed || {}), [res]: used + 1 };
    } else if (plan.slot > 0) {
      const sl = c.slots?.[plan.slot - 1];
      if (!sl || sl.used >= sl.max) throw new Error(`Sem espaços de ${plan.slot}º círculo`);
      sl.used += 1;
    }
    const g = sc.gridSize || 70;
    let targets;
    let point = null;
    if (plan.area) {
      point = { x: num(p.point?.x, -1e5, 1e5), y: num(p.point?.y, -1e5, 1e5) };
      const origin = caster ? tokenCenter(caster, g) : point;
      targets = sc.tokens.filter((t) => t !== caster || ['sphere', 'cylinder', 'cube'].includes(plan.area.shape))
        .filter((t) => D5.inArea(plan.area, origin, point, tokenCenter(t, g), ((t.size || 1) * g) / 2, g));
    } else {
      targets = pickTargets(user, sc, p.targets, Math.max(1, plan.targets));
      if (!targets.length) throw new Error('Escolha o alvo');
    }
    const who = c.name;
    const label = `${who}: ${name}${plan.slot > 0 && !res ? ` (${plan.slot}º círculo)` : ''}`;
    const results = [];
    const tName = (t) => t.name || tokenRef(t).c?.name || 'alvo';
    if (plan.kind === 'attack') {
      for (const t of targets) {
        const atk = roll(withBonus(d20For(p.adv), plan.atk));
        const nat = keptD20(atk);
        const crit = nat === 20;
        const hit = crit || (nat !== 1 && atk.total >= tokenAC(t));
        pushChat(chatBase(user, { type: 'roll', label: `${label} → ${tName(t)} · ${crit ? 'CRÍTICO!' : hit ? 'acertou' : 'errou'}`, roll: atk, private: !!t.hidden }));
        if (hit) {
          const dr = roll(crit ? doubleDice(plan.formula) : plan.formula);
          pushChat(chatBase(user, { type: 'roll', label: `${name} → ${tName(t)} — dano ${plan.type}${crit ? ' (crítico)' : ''}`, roll: dr, private: !!t.hidden }));
          queueEffect({ sceneId: sc.id, token: t, kind: 'damage', amount: dr.total, type: plan.type, source: `${who} — ${name}`, note: crit ? 'crítico' : '' });
        }
        results.push({ to: t.id, hit, crit });
      }
    } else if (plan.kind === 'auto') {
      // Mísseis Mágicos: cada dardo acerta; o mesmo alvo pode levar vários
      const per = new Map();
      for (const t of targets) per.set(t, (per.get(t) || 0) + 1);
      for (const [t, n] of per) {
        const dr = roll(Array.from({ length: n }, () => plan.formula).join('+'));
        pushChat(chatBase(user, { type: 'roll', label: `${label} → ${tName(t)} — ${n} dardo${n > 1 ? 's' : ''}, ${plan.type}`, roll: dr, private: !!t.hidden }));
        queueEffect({ sceneId: sc.id, token: t, kind: 'damage', amount: dr.total, type: plan.type, source: `${who} — ${name}` });
        results.push({ to: t.id, hit: true });
      }
    } else if (plan.kind === 'heal') {
      const hr = roll(plan.formula);
      pushChat(chatBase(user, { type: 'roll', label: `${label} — cura`, roll: hr }));
      for (const t of [...new Set(targets)]) {
        queueEffect({ sceneId: sc.id, token: t, kind: 'heal', amount: hr.total, source: `${who} — ${name}` });
        results.push({ to: t.id, hit: true });
      }
    } else {
      // teste de resistência: um dano para todos, cada alvo rola a resistência
      const dr = roll(plan.formula);
      pushChat(chatBase(user, { type: 'roll', label: `${label} — ${plan.type}, CD ${plan.dc} (${({ str: 'FOR', dex: 'DES', con: 'CON', int: 'INT', wis: 'SAB', cha: 'CAR' })[plan.save]})`, roll: dr }));
      const lines = { pub: [], gm: [] };
      for (const t of [...new Set(targets)]) {
        const sv = roll(withBonus('1d20', tokenSave(t, plan.save)));
        const pass = sv.total >= plan.dc;
        const amount = pass ? (plan.half ? Math.floor(dr.total / 2) : 0) : dr.total;
        (t.hidden ? lines.gm : lines.pub).push(`${tName(t)}: ${sv.total} — ${pass ? (plan.half ? 'passou, metade' : 'passou') : 'falhou'}`);
        if (amount > 0) queueEffect({ sceneId: sc.id, token: t, kind: 'damage', amount, type: plan.type, source: `${who} — ${name}`, note: pass ? 'passou na resistência' : '' });
        results.push({ to: t.id, hit: !pass, save: pass ? 'pass' : 'fail' });
      }
      if (lines.pub.length) pushChat(chatBase(user, { type: 'text', text: `Resistências contra ${name}:\n${lines.pub.join('\n')}` }));
      if (lines.gm.length) pushChat(chatBase(user, { type: 'text', text: `Resistências (escondidos) contra ${name}:\n${lines.gm.join('\n')}`, private: true }));
      if (!targets.length) pushChat(chatBase(user, { type: 'text', text: `${name}: ninguém na área.` }));
    }
    emitFx({
      kind: plan.fx, from: caster?.id || null, point, area: plan.area, targets: results, dmgType: plan.type, heal: plan.kind === 'heal',
    });
    return { hits: results.length };
  },
  'fx:apply'(user, p) {
    requireGM(user);
    const d = D();
    const list = d.fxPending || [];
    const pick = p.id === 'all' ? [...list] : list.filter((e) => e.id === p.id);
    if (!pick.length) throw new Error('Efeito não encontrado');
    const mode = ['full', 'half', 'double', 'skip'].includes(p.mode) ? p.mode : null;
    for (const e of pick) applyEffect(e, mode || e.suggest);
    d.fxPending = list.filter((e) => !pick.includes(e));
  },
  // ---------- resumo da sessão com IA (Groq)
  'ai:config'(user, p) {
    requireGM(user);
    const m = store.mesa;
    m.ai = { ...(m.ai || {}) };
    if (p.key !== undefined) {
      const key = str(p.key, 200).trim();
      if (key && !/^[\w-]{20,200}$/.test(key)) throw new Error('Essa chave não parece uma chave da Groq (começa com gsk_)');
      m.ai.key = key;
    }
    if (p.model !== undefined) m.ai.model = str(p.model, 80).trim() || 'openai/gpt-oss-120b';
  },
  'ai:test'(user) {
    requireGM(user);
    const cfg = aiCfg();
    startAiJob('teste', 'Testando a conexão', async (ctx) => {
      const r = await ai.chat({ key: cfg.key, model: cfg.model, system: 'Responda em português.', user: 'Responda só: a conexão funciona.', maxTokens: 300, onWait: ctx.onWait });
      return { reply: r.slice(0, 200) };
    });
  },
  'ai:recording:new'(user, p) {
    requireGM(user);
    const d = D();
    if (!Array.isArray(d.aiRecs)) d.aiRecs = [];
    const rec = { id: uid(), name: str(p.name, 80).trim() || `Sessão de ${new Date().toLocaleDateString('pt-BR')}`, createdAt: Date.now(), chunks: [] };
    d.aiRecs.unshift(rec);
    if (d.aiRecs.length > 30) d.aiRecs.length = 30;
    return { id: rec.id };
  },
  'ai:recording:delete'(user, p) {
    requireGM(user);
    D().aiRecs = (D().aiRecs || []).filter((r) => r.id !== p.id);
    if (/^[a-f0-9]{16}$/.test(p.id)) fs.rm(path.join(AI_DIR, p.id), { recursive: true, force: true }, () => {});
  },
  'ai:recording:retry'(user, p) {
    requireGM(user);
    const rec = (D().aiRecs || []).find((r) => r.id === p.id);
    if (!rec) throw new Error('Gravação não encontrada');
    for (const ch of rec.chunks) if (ch.status === 'erro') { ch.status = 'fila'; ch.error = ''; enqueueChunk(store.campaign?.id, rec.id, ch.i); }
  },
  // Resumo: o chat entre "from" e "to" e/ou a transcrição de uma gravação; vira página do compêndio (só o mestre)
  'ai:recap'(user, p) {
    requireGM(user);
    const cfg = aiCfg();
    const rec = p.recId ? (D().aiRecs || []).find((r) => r.id === p.recId) : null;
    if (p.recId && !rec) throw new Error('Gravação não encontrada');
    const from = num(p.from, 0, 9e15);
    const to = num(p.to, 0, 9e15) || Date.now();
    const log = p.useLog !== false ? chatLog(from, to, !!p.withPrivate) : '';
    const speech = rec ? (readSeparated(rec) || transcriptOf(rec, true)) : '';
    if (!log.trim() && !speech.trim()) throw new Error('Não há nada para resumir nesse período (nem chat, nem gravação)');
    const text = [log && `REGISTRO DO CHAT (mensagens e rolagens):\n${log}`, speech && `TRANSCRIÇÃO DO ÁUDIO DA MESA:\n${speech}`].filter(Boolean).join('\n\n');
    const info = tableFacts();
    const day = new Date(rec ? rec.createdAt : from || Date.now()).toLocaleDateString('pt-BR');
    startAiJob('resumo', 'Resumo da sessão', async (ctx) => {
      const body = await ai.recap({ key: cfg.key, model: cfg.model, text, info, ...ctx });
      if (!body) throw new Error('A IA devolveu um resumo vazio; tente de novo');
      const page = { id: uid(), createdAt: Date.now(), updatedAt: Date.now(), title: `Resumo da sessão — ${day}`, category: 'Sessões', body: body.slice(0, 50000), images: [], visibility: 'gm' };
      D().compendium.unshift(page);
      D().aiLastRecapAt = to;
      return { pageId: page.id };
    });
  },
  'ai:separate'(user, p) {
    requireGM(user);
    const cfg = aiCfg();
    const rec = (D().aiRecs || []).find((r) => r.id === p.id);
    if (!rec) throw new Error('Gravação não encontrada');
    const text = transcriptOf(rec, true);
    if (!text.trim()) throw new Error('Essa gravação ainda não tem trechos transcritos');
    const info = tableFacts();
    startAiJob('separar', 'Separando quem fala', async (ctx) => {
      const out = await ai.separate({ key: cfg.key, model: cfg.model, text, info, ...ctx });
      fs.mkdirSync(path.join(AI_DIR, rec.id), { recursive: true });
      fs.writeFileSync(path.join(AI_DIR, rec.id, 'separado.txt'), out);
      rec.separatedAt = Date.now();
      return {};
    });
  },
  // publica uma página (o resumo) no diário do grupo
  'ai:publish'(user, p) {
    requireGM(user);
    const page = D().compendium.find((x) => x.id === p.pageId);
    if (!page) throw new Error('Página não encontrada');
    D().journal.unshift({ id: uid(), userId: user.id, title: page.title.slice(0, 120), body: page.body.slice(0, 20000), img: '', createdAt: Date.now(), updatedAt: null });
  },
  // raça da lista (com os bônus) ou escrita à mão (raceId vazio + text)
  'character:race'(user, p) {
    const c = myChar(user, p.id);
    if (p.raceId && !D5.raceById(p.raceId)) throw new Error('Raça desconhecida');
    const prevMax = c.hpMax;
    setRace(c, p.raceId || '', p.choice || {}, p.applyAbil !== false, p.text);
    cls.applyAutoHp(c, prevMax);
    itemsLib.applyAutoAc(c);
    return { race: c.race };
  },
  // gasta (n > 0) ou devolve (n < 0) usos de um recurso; "say" avisa no chat
  'character:useRes'(user, p) {
    const c = myChar(user, p.id);
    const def = resourceDefs(c).find((r) => r.id === p.res);
    if (!def) throw new Error('Recurso não encontrado');
    const n = int(p.n ?? 1, -999, 999);
    const max = def.max ?? 999;
    if (def.custom) {
      const r = c.customRes.find((x) => x.id === def.id);
      if (n > 0 && r.used + n > r.max) throw new Error(`Sem usos de ${r.name}`);
      r.used = int(r.used + n, 0, r.max);
    } else {
      const used = c.resUsed?.[def.id] || 0;
      if (n > 0 && def.max !== null && used + n > max) throw new Error(`Sem usos de ${def.name} (volta no descanso ${def.reset === 'short' ? 'curto' : 'longo'})`);
      c.resUsed = { ...(c.resUsed || {}), [def.id]: int(used + n, 0, max) };
    }
    if (p.say && n > 0) {
      const left = def.max === null ? '' : ` (restam ${max - (def.custom ? c.customRes.find((x) => x.id === def.id).used : c.resUsed[def.id])} de ${max})`;
      const what = str(p.say, 120).trim() || def.name;
      pushChat(chatBase(user, { type: 'text', text: `${c.name} usa ${what}${def.pool ? ` (${n})` : ''}${left}` }));
    }
    return {};
  },
  // descanso de um personagem só (os recursos dele): kind 'short' | 'long'
  'character:restRes'(user, p) {
    const c = myChar(user, p.id);
    Object.assign(c, D5.restResources(c, p.kind === 'long' ? 'long' : 'short'));
    return {};
  },

  // ---------- PV pela classe
  'hp:auto'(user, p) {
    const c = myChar(user, p.charId);
    if (!p.on) {
      requireGM(user);   // só o mestre volta para os PV digitados à mão
      c.hpAuto = false;
      return {};
    }
    const prevMax = c.hpMax;
    c.hpAuto = true;
    if (!Array.isArray(c.hpRolls)) c.hpRolls = [];
    cls.syncClasses(c);
    cls.applyAutoHp(c, prevMax);
    return { pending: cls.hpPending(c) };
  },
  'hp:level'(user, p) {
    const c = myChar(user, p.charId);
    if (!c.hpAuto) throw new Error('Ligue antes os PV pela classe');
    const pend = cls.hpPendingList(c);
    if (!pend.length) throw new Error('Não há nível novo para ganhar PV');
    const which = pend.find((x) => x.cid === p.cid) || pend[0];
    const rule = D().rules?.hp || 'choose';
    const mode = p.mode === 'avg' ? 'avg' : 'roll';
    if (user.role !== 'gm' && rule !== 'choose' && rule !== mode) {
      throw new Error(rule === 'roll' ? 'Nesta mesa os PV de cada nível são rolados' : 'Nesta mesa os PV de cada nível são a média fixa');
    }
    const k = c.classes.find((x) => x.id === which.cid);
    const sides = k.die;
    const done = cls.hpEntries(c).filter((r) => r.cid === k.id).length;
    const classLevel = done + (c.classes[0].id === k.id ? 2 : 1);
    const label = c.classes.length > 1 ? `${k.name || 'classe'} ${classLevel}` : `${classLevel}º nível`;
    const per = cls.conMod(c) + (Number(c.hpBonus) || 0);
    let value;
    if (mode === 'roll') {
      // rola o dado já com a CON (e o bônus por nível), para o chat mostrar o total ganho
      const r = roll(`1d${sides}${per ? (per > 0 ? '+' : '') + per : ''}`);
      value = r.total - per;
      pushChat(chatBase(user, { type: 'roll', label: `${c.name} — PV de ${label}`, roll: r }));
    } else {
      value = cls.dieAverage(sides);
    }
    const prevMax = c.hpMax;
    c.hpRolls = [...cls.hpEntries(c), { cid: k.id, v: value }];
    cls.applyAutoHp(c, prevMax);
    const gain = c.hpMax - prevMax;
    pushChat(chatBase(user, { type: 'system', text: `⬆ ${c.name}, ${label}: +${gain} PV (${mode === 'roll' ? `rolou ${value}` : `média ${value}`}${per ? ` ${per > 0 ? '+' : '−'} ${Math.abs(per)}` : ''}). PV máximos: ${c.hpMax}.` }));
    return { value, gain, hpMax: c.hpMax, pending: cls.hpPending(c) };
  },
  'hp:undo'(user, p) {
    requireGM(user);
    const c = myChar(user, p.charId);
    if (!c.hpRolls?.length) throw new Error('Não há rolagem de PV para desfazer');
    const prevMax = c.hpMax;
    c.hpRolls = cls.hpEntries(c).slice(0, -1);
    cls.applyAutoHp(c, prevMax);
    return { hpMax: c.hpMax };
  },
  'rules:set'(user, p) {
    requireGM(user);
    const cur = D().rules || {};
    D().rules = {
      ...cur,
      hp: p.hp === undefined ? cur.hp || 'choose' : ['choose', 'roll', 'avg'].includes(p.hp) ? p.hp : 'choose',
      fxAuto: p.fxAuto === undefined ? !!cur.fxAuto : !!p.fxAuto,
    };
  },

  // ---------- itens e equipamento (dono do personagem ou mestre)
  'item:save'(user, p) {
    const c = myChar(user, p.charId);
    const raw = p.item || {};
    let it;
    if (raw.id) {
      const i = c.items.findIndex((x) => x.id === raw.id);
      if (i < 0) throw new Error('Item não encontrado');
      it = itemsLib.normalizeItem(raw, c.items[i], imgUrl);
      c.items[i] = it;
    } else {
      if (c.items.length >= itemsLib.MAX_ITEMS) throw new Error('A mochila está cheia (máximo de 200 itens)');
      it = itemsLib.normalizeItem(raw, null, imgUrl);
      it.id = uid();
      c.items.push(it);
      notifyItem(user, c, it.name);
    }
    if (it.slot) {
      try { itemsLib.equip(c.items, it, it.slot, it.grip); } catch { it.slot = null; }
    }
    itemsLib.applyAutoAc(c);
    return { id: it.id };
  },
  // Vários itens de uma vez (Biblioteca do compêndio: um item, um pacote inteiro, um item mágico dado pelo mestre).
  // Itens iguais que não vão no corpo (tochas, rações…) juntam na mesma pilha.
  'item:addMany'(user, p) {
    const c = myChar(user, p.charId);
    const list = (Array.isArray(p.items) ? p.items : []).slice(0, 40);
    if (!list.length) throw new Error('Nenhum item');
    const names = [];
    for (const raw of list) {
      const it = itemsLib.normalizeItem(raw, null, imgUrl);
      const stack = !itemsLib.KINDS[it.kind].length && it.srd
        && c.items.find((x) => x.srd === it.srd && x.name === it.name && !x.slot);
      if (stack) {
        stack.qty = Math.min(9999, stack.qty + it.qty);
      } else {
        if (c.items.length >= itemsLib.MAX_ITEMS) throw new Error('A mochila está cheia (máximo de 200 itens)');
        it.id = uid();
        c.items.push(it);
      }
      names.push(it.qty > 1 ? `${it.name} (×${it.qty})` : it.name);
    }
    notifyItem(user, c, p.label ? str(p.label, 80) : names.join(', ').slice(0, 200));
    itemsLib.applyAutoAc(c);
    return { count: list.length };
  },
  'item:delete'(user, p) {
    const c = myChar(user, p.charId);
    c.items = c.items.filter((x) => x.id !== p.itemId);
    itemsLib.applyAutoAc(c);
  },
  'item:equip'(user, p) {
    const c = myChar(user, p.charId);
    const it = findItem(c, p.itemId);
    itemsLib.equip(c.items, it, p.slot ?? null, p.grip);
    itemsLib.applyAutoAc(c);
  },
  'item:attune'(user, p) {
    const c = myChar(user, p.charId);
    const it = findItem(c, p.itemId);
    if (p.on) {
      if (!it.attune) throw new Error('Esse item não precisa de sintonização');
      const n = c.items.filter((x) => x.attuned && x !== it).length;
      if (n >= itemsLib.MAX_ATTUNED) throw new Error(`Já há ${itemsLib.MAX_ATTUNED} itens sintonizados. Desfaça a sintonia de um antes.`);
      it.attuned = true;
    } else {
      it.attuned = false;
    }
    itemsLib.applyAutoAc(c);
  },
  'item:split'(user, p) {
    const c = myChar(user, p.charId);
    const it = findItem(c, p.itemId);
    if (it.qty < 2) throw new Error('Só há um');
    if (c.items.length >= itemsLib.MAX_ITEMS) throw new Error('A mochila está cheia');
    it.qty -= 1;
    const copy = { ...it, id: uid(), qty: 1, slot: null, attuned: false };
    c.items.splice(c.items.indexOf(it) + 1, 0, copy);
    return { id: copy.id };
  },
  'item:give'(user, p) {
    const from = myChar(user, p.charId);
    const it = findItem(from, p.itemId);
    const to = findChar(p.toCharId);
    if (to === from) throw new Error('Escolha outro personagem');
    if (to.items.length >= itemsLib.MAX_ITEMS) throw new Error(`A mochila de ${to.name} está cheia`);
    const qty = int(p.qty, 1, it.qty, it.qty);
    let moved;
    if (qty < it.qty) {
      it.qty -= qty;
      moved = { ...it, id: uid(), qty };
    } else {
      from.items = from.items.filter((x) => x !== it);
      moved = it;
    }
    moved.slot = null;
    moved.attuned = false;
    to.items.push(moved);
    itemsLib.applyAutoAc(from);
    notifyItem(user, to, qty > 1 ? `${moved.name} (×${qty})` : moved.name, from.name);
    return { name: moved.name, to: to.name };
  },
  // ---------- Deep Space
  // Profissão: marca as especializações dela, define o nível de acesso e põe as ferramentas iniciais na mochila
  'ds:profession'(user, p) {
    if (!isDS()) throw new Error('Esta campanha não é de Deep Space');
    const c = myChar(user, p.charId);
    const prof = dsr.PROF[p.prof];
    c.ds = dsr.normalize({}, c.ds);
    if (!prof) { c.ds.prof = ''; return { added: [] }; }
    c.ds.prof = prof.id;
    c.ds.access = prof.access;
    c.ds.bonus = c.ds.bonus.filter((k) => !prof.skills.includes(k));   // a de bônus não repete as da profissão
    const added = [];
    for (const id of prof.tools) {
      if (dsr.hasItem(c, id)) continue;
      if (c.items.length >= itemsLib.MAX_ITEMS) break;
      const it = itemsLib.normalizeItem(dsr.catalogItem(id), null, imgUrl);
      it.id = uid();
      c.items.push(it);
      added.push(it.name);
    }
    return { added };
  },
  // Teste: 1d10 + especializações + penalidades (+ itens), contra a dificuldade. Passa se for MAIOR.
  'ds:test'(user, p) {
    if (!isDS()) throw new Error('Esta campanha não é de Deep Space');
    let c = null, tracks, who;
    if (p.charId) {
      c = myChar(user, p.charId);
      tracks = c.ds;
      who = c.name;
    } else {
      requireGM(user);
      const t = findToken(p.sceneId, p.tokenId);
      if (t.characterId) {
        c = findChar(t.characterId);
        tracks = c.ds;
        who = c.name;
      } else {
        tracks = t.ds;
        who = t.name;
      }
    }
    const test = dsr.buildTest(c, tracks, p);
    let kit = null;
    if (p.useKit) {
      if (test.skill !== 'medicina') throw new Error('O Super KitPS serve para testes de Medicina');
      const it = (c?.items || []).find((x) => x.ds === 'kitps' && x.charges > 0);
      if (!it) throw new Error('O Super KitPS está sem cargas');
      it.charges -= 1;
      kit = `Super KitPS: 2º teste de Medicina no turno (restam ${it.charges} carga${it.charges === 1 ? '' : 's'})`;
      test.tools.push(kit);
    }
    const r = roll(test.formula);
    const pass = r.total > test.dc;
    const label = `${who} — ${test.what}${str(p.label, 60).trim() ? ` · ${str(p.label, 60).trim()}` : ''}`;
    pushChat(chatBase(user, {
      type: 'roll', label, roll: r, private: !!p.private,
      test: { dc: test.dc, dc0: test.dc0, dcLabel: test.dcLabel, pass, notes: test.notes, tools: test.tools },
    }));
    return { total: r.total, pass, dc: test.dc };
  },
  // Cargas de um item (Super KitPS): gastar ou recarregar
  'item:charges'(user, p) {
    const c = myChar(user, p.charId);
    const it = findItem(c, p.itemId);
    it.charges = int(p.value, 0, it.chargesMax || 0);
  },

  'character:delete'(user, p) {
    requireGM(user);
    const d = D();
    d.characters = d.characters.filter((c) => c.id !== p.id);
    for (const s of d.scenes) s.tokens = s.tokens.filter((t) => t.characterId !== p.id);
    d.initiative.entries = d.initiative.entries.filter((e) => e.characterId !== p.id);
  },

  // ---------- cenas
  'scene:create'(user, p) {
    requireGM(user);
    const s = {
      id: uid(), name: str(p.name, 80).trim() || 'Nova cena', img: imgUrl(p.img),
      gridSize: num(p.gridSize, 10, 1000, 70), gridOffsetX: 0, gridOffsetY: 0, showGrid: true, snap: true, tokens: [],
      fog: { enabled: false, ops: [] }, drawings: [], zones: [],
    };
    D().scenes.push(s);
    if (!D().activeSceneId) D().activeSceneId = s.id;
    return { id: s.id };
  },
  'scene:update'(user, p) {
    requireGM(user);
    const s = findScene(p.id);
    const f = p.patch || {};
    if (f.name !== undefined) s.name = str(f.name, 80).trim() || s.name;
    if (f.img !== undefined) s.img = imgUrl(f.img);
    if (f.gridSize !== undefined) s.gridSize = num(f.gridSize, 10, 1000, 70);
    if (f.gridOffsetX !== undefined) s.gridOffsetX = num(f.gridOffsetX, -500, 500);
    if (f.gridOffsetY !== undefined) s.gridOffsetY = num(f.gridOffsetY, -500, 500);
    if (f.showGrid !== undefined) s.showGrid = !!f.showGrid;
    if (f.snap !== undefined) s.snap = !!f.snap;
  },
  'scene:activate'(user, p) {
    requireGM(user);
    findScene(p.id);
    D().activeSceneId = p.id;
  },
  'scene:delete'(user, p) {
    requireGM(user);
    const d = D();
    d.scenes = d.scenes.filter((s) => s.id !== p.id);
    if (d.activeSceneId === p.id) d.activeSceneId = d.scenes[0]?.id || null;
  },

  // ---------- tokens
  'token:create'(user, p) {
    requireGM(user);
    const s = findScene(p.sceneId);
    let characterId = null;
    if (p.characterId) {
      characterId = findChar(p.characterId).id;
      if (s.tokens.some((t) => t.characterId === characterId)) throw new Error('Esse personagem já está nesta cena');
    }
    const monster = p.monsterId ? findMonster(p.monsterId) : null;
    const t = {
      id: uid(), characterId, monsterId: monster ? monster.id : null,
      name: str(p.name, 80).trim() || monster?.name || 'Token', img: imgUrl(p.img ?? monster?.img ?? ''),
      model: modelUrl(p.model ?? monster?.model ?? ''), modelScale: modelScale(p.modelScale ?? monster?.modelScale ?? 1),
      modelTurn: modelTurn(p.modelTurn ?? monster?.modelTurn ?? 0),
      x: num(p.x, -1e5, 1e5), y: num(p.y, -1e5, 1e5), size: num(p.size, 0.5, 10, 1),
      hidden: !!p.hidden, conditions: [],
      hp: int(p.hp ?? monster?.hp, -999, 9999), hpMax: int(p.hpMax ?? p.hp ?? monster?.hp, 0, 9999),
    };
    if (isDS() && !characterId) t.ds = dsr.normalizeTracks(p.ds);
    s.tokens.push(t);
    return { id: t.id };
  },
  // Coloca vários tokens de uma ficha do bestiário de uma vez (Goblin 1, Goblin 2…)
  'token:createMany'(user, p) {
    requireGM(user);
    const s = findScene(p.sceneId);
    const monster = findMonster(p.monsterId);
    const list = (Array.isArray(p.tokens) ? p.tokens : []).slice(0, 30);
    if (!list.length) throw new Error('Nada para colocar');
    const ids = [];
    for (const q of list) {
      const t = {
        id: uid(), characterId: null, monsterId: monster.id,
        name: str(q.name, 80).trim() || monster.name, img: monster.img || '',
        model: monster.model || '', modelScale: monster.modelScale || 1, modelTurn: monster.modelTurn || 0,
        x: num(q.x, -1e5, 1e5), y: num(q.y, -1e5, 1e5), size: num(q.size, 0.5, 10, 1),
        hidden: !!p.hidden, conditions: [],
        hp: int(q.hp ?? monster.hp, -999, 9999), hpMax: int(q.hp ?? monster.hp, 0, 9999),
      };
      s.tokens.push(t);
      ids.push(t.id);
    }
    return { ids };
  },
  'token:update'(user, p) {
    requireGM(user);
    const t = findToken(p.sceneId, p.id);
    const f = p.patch || {};
    if (f.name !== undefined) t.name = str(f.name, 80).trim() || t.name;
    if (f.img !== undefined) t.img = imgUrl(f.img);
    if (f.model !== undefined) t.model = modelUrl(f.model);
    if (f.modelScale !== undefined) t.modelScale = modelScale(f.modelScale);
    if (f.modelTurn !== undefined) t.modelTurn = modelTurn(f.modelTurn);
    if (f.size !== undefined) t.size = num(f.size, 0.5, 10, 1);
    if (f.hidden !== undefined) t.hidden = !!f.hidden;
    if (f.hp !== undefined) t.hp = int(f.hp, -999, 9999);
    if (f.hpMax !== undefined) t.hpMax = int(f.hpMax, 0, 9999);
    if (f.x !== undefined) t.x = num(f.x, -1e5, 1e5);
    if (f.y !== undefined) t.y = num(f.y, -1e5, 1e5);
    if (f.monsterId !== undefined) t.monsterId = f.monsterId ? findMonster(f.monsterId).id : null;
    if (f.conditions !== undefined) t.conditions = CHAR_FIELDS.conditions(f.conditions);
    if (f.ds !== undefined && !t.characterId) t.ds = dsr.normalizeTracks(f.ds, t.ds);
    if (f.notes !== undefined) t.notes = str(f.notes, 4000);
  },
  'token:delete'(user, p) {
    requireGM(user);
    const s = findScene(p.sceneId);
    s.tokens = s.tokens.filter((t) => t.id !== p.id);
    D().initiative.entries = D().initiative.entries.filter((e) => e.tokenId !== p.id);
  },
  // movimento: não reenvia o estado inteiro, só a posição (mais leve durante o arrasto)
  'token:move'(user, p) {
    const t = findToken(p.sceneId, p.id);
    if (!canMoveToken(user, t)) throw new Error('Você só pode mover o seu próprio token');
    const nx = num(p.x, -1e5, 1e5), ny = num(p.y, -1e5, 1e5);
    const z = blockingZone(user, findScene(p.sceneId), t, nx, ny);
    if (z) throw new Error(`🔒 ${z.name || 'Área restrita'}: precisa de ${ZONE_LEVEL[z.level]}`);
    t.x = nx;
    t.y = ny;
    const msg = { sceneId: p.sceneId, id: t.id, x: t.x, y: t.y, by: user.id };
    // jogador não fica sabendo onde está um NPC oculto ou debaixo da névoa (o estado completo já esconde)
    const sc = findScene(p.sceneId);
    const covered = !t.characterId && world.isCovered(sc.fog, t.x + (t.size * sc.gridSize) / 2, t.y + (t.size * sc.gridSize) / 2);
    eachSocket((s, u) => { if (u.role === 'gm' || (!t.hidden && !covered)) s.emit('token:moved', msg); });
    store.save();
    return { silent: true };
  },
  'ping'(user, p) {
    const msg = { x: num(p.x, -1e5, 1e5), y: num(p.y, -1e5, 1e5), color: user.color, name: user.name };
    io.emit('ping', msg);
    return { silent: true };
  },

  // ---------- dados e chat
  'roll'(user, p) {
    const result = roll(p.formula);
    pushChat(chatBase(user, {
      type: 'roll', label: str(p.label, 120), roll: result, private: !!p.private,
    }));
    return { total: result.total };
  },
  'chat:send'(user, p) {
    const text = str(p.text, 2000).trim();
    if (!text) throw new Error('Mensagem vazia');
    pushChat(chatBase(user, { type: 'text', text }));
  },
  'chat:clear'(user) {
    requireGM(user);
    D().chat = [];
    io.emit('chat:history', []);
  },

  // ---------- iniciativa
  'init:add'(user, p) {
    requireGM(user);
    D().initiative.entries.push({
      id: uid(), name: str(p.name, 80).trim() || '?', value: int(p.value, -50, 99),
      hidden: !!p.hidden, tokenId: null, characterId: null, img: '',
    });
    sortInitiative();
  },
  'init:addScene'(user) {
    requireGM(user);
    const s = activeScene();
    if (!s) throw new Error('Nenhuma cena ativa');
    const ini = D().initiative;
    const lines = [];
    for (const t of s.tokens) {
      if (ini.entries.some((e) => e.tokenId === t.id || (t.characterId && e.characterId === t.characterId))) continue;
      const c = t.characterId ? D().characters.find((x) => x.id === t.characterId) : null;
      const bonus = c ? initBonusOf(c) : 0;
      const r = roll(initDie() + (bonus ? (bonus > 0 ? '+' : '') + bonus : ''));
      ini.entries.push({
        id: uid(), name: c ? c.name : t.name, value: r.total, tiebreak: bonus,
        hidden: !!t.hidden, tokenId: t.id, characterId: c ? c.id : null, img: c ? c.img : t.img,
      });
      lines.push(`${c ? c.name : t.name}: ${r.total}`);
    }
    sortInitiative();
    if (lines.length) pushChat(chatBase(user, { type: 'text', text: 'Iniciativa (rolada pelo mestre)\n' + lines.join('\n'), private: true }));
  },
  'init:rollMine'(user) {
    const chars = D().characters.filter((c) => c.ownerId === user.id);
    if (!chars.length) throw new Error('Você não tem personagem vinculado');
    const ini = D().initiative;
    const scene = activeScene();
    for (const c of chars) {
      const bonus = initBonusOf(c);
      const r = roll(initDie() + (bonus ? (bonus > 0 ? '+' : '') + bonus : ''));
      pushChat(chatBase(user, { type: 'roll', label: `Iniciativa — ${c.name}`, roll: r }));
      const tok = scene?.tokens.find((t) => t.characterId === c.id);
      const existing = ini.entries.find((e) => e.characterId === c.id);
      if (existing) Object.assign(existing, { value: r.total, tiebreak: bonus });
      else ini.entries.push({
        id: uid(), name: c.name, value: r.total, tiebreak: bonus, hidden: false,
        tokenId: tok?.id || null, characterId: c.id, img: c.img,
      });
    }
    sortInitiative();
  },
  'init:update'(user, p) {
    requireGM(user);
    const e = D().initiative.entries.find((x) => x.id === p.id);
    if (!e) throw new Error('Entrada não encontrada');
    if (p.value !== undefined) e.value = int(p.value, -50, 99);
    if (p.name !== undefined) e.name = str(p.name, 80).trim() || e.name;
    if (p.hidden !== undefined) e.hidden = !!p.hidden;
    sortInitiative();
  },
  'init:remove'(user, p) {
    requireGM(user);
    const ini = D().initiative;
    if (ini.currentId === p.id) {
      const i = ini.entries.findIndex((e) => e.id === p.id);
      const next = ini.entries[i + 1] || ini.entries[0];
      ini.currentId = next && next.id !== p.id ? next.id : null;
    }
    ini.entries = ini.entries.filter((e) => e.id !== p.id);
  },
  'init:start'(user) {
    requireGM(user);
    const ini = D().initiative;
    if (!ini.entries.length) throw new Error('Adicione combatentes antes de começar');
    sortInitiative();
    Object.assign(ini, { active: true, round: 1, currentId: ini.entries[0].id });
    startTurn(ini.entries[0]);
    pushChat(chatBase(user, { type: 'system', text: '⚔ O combate começou! Rodada 1.' }));
  },
  'init:next'(user, p) {
    const ini = D().initiative;
    if (!ini.active || !ini.entries.length) throw new Error('Nenhum combate em andamento');
    const cur = ini.entries.find((e) => e.id === ini.currentId);
    const mine = cur?.characterId && D().characters.find((c) => c.id === cur.characterId)?.ownerId === user.id;
    if (user.role !== 'gm' && !mine) throw new Error('Não é a sua vez');
    const dir = user.role === 'gm' && p.dir === -1 ? -1 : 1;
    let i = ini.entries.findIndex((e) => e.id === ini.currentId);
    i += dir;
    if (i >= ini.entries.length) { i = 0; ini.round += 1; pushChat(chatBase(user, { type: 'system', text: `Rodada ${ini.round}.` })); }
    if (i < 0) { i = ini.entries.length - 1; ini.round = Math.max(1, ini.round - 1); }
    ini.currentId = ini.entries[i].id;
    if (dir === 1) startTurn(ini.entries[i]);
  },
  'init:end'(user) {
    requireGM(user);
    D().initiative = { entries: [], currentId: null, round: 1, active: false };
    pushChat(chatBase(user, { type: 'system', text: 'O combate terminou.' }));
  },

  // ---------- segredos / handouts
  'handout:create'(user, p) {
    requireGM(user);
    const queuedFor = p.queuedFor && D().users.some((u) => u.id === p.queuedFor) ? p.queuedFor : null;
    const order = queuedFor ? Math.max(0, ...D().handouts.filter((x) => x.queuedFor === queuedFor).map((x) => x.order)) + 1 : 0;
    const h = {
      id: uid(), title: str(p.title, 120).trim() || 'Sem título', body: str(p.body), img: imgUrl(p.img || ''),
      recipients: [], createdAt: Date.now(), queuedFor, order,
    };
    D().handouts.unshift(h);
    return { id: h.id };
  },
  'handout:update'(user, p) {
    requireGM(user);
    const h = D().handouts.find((x) => x.id === p.id);
    if (!h) throw new Error('Segredo não encontrado');
    const f = p.patch || {};
    const prev = h.recipients.slice();
    if (f.title !== undefined) h.title = str(f.title, 120).trim() || h.title;
    if (f.body !== undefined) h.body = str(f.body);
    if (f.img !== undefined) h.img = imgUrl(f.img);
    if (f.recipients !== undefined) {
      const ids = new Set(D().users.map((u) => u.id));
      h.recipients = (Array.isArray(f.recipients) ? f.recipients : []).filter((r) => r === 'all' || ids.has(r));
    }
    notifyHandout(h, prev);
  },
  'handout:delete'(user, p) {
    requireGM(user);
    D().handouts = D().handouts.filter((h) => h.id !== p.id);
  },

  // ---------- diário do grupo (todos escrevem; autor ou mestre editam/apagam)
  'journal:create'(user, p) {
    if (user.role === 'viewer') throw new Error('O telão não escreve no diário');
    const body = str(p.body, 20000).trim();
    const img = imgUrl(p.img || '');
    if (!body && !img) throw new Error('Escreva alguma coisa antes de publicar');
    const e = {
      id: uid(), userId: user.id, title: str(p.title, 120).trim(), body, img,
      createdAt: Date.now(), updatedAt: null,
    };
    D().journal.unshift(e);
    return { id: e.id };
  },
  'journal:update'(user, p) {
    const e = D().journal.find((x) => x.id === p.id);
    if (!e) throw new Error('Entrada não encontrada');
    if (e.userId !== user.id && user.role !== 'gm') throw new Error('Só quem escreveu (ou o mestre) pode editar');
    const f = p.patch || {};
    if (f.title !== undefined) e.title = str(f.title, 120).trim();
    if (f.body !== undefined) e.body = str(f.body, 20000).trim();
    if (f.img !== undefined) e.img = imgUrl(f.img);
    e.updatedAt = Date.now();
  },
  'journal:delete'(user, p) {
    const e = D().journal.find((x) => x.id === p.id);
    if (!e) return;
    if (e.userId !== user.id && user.role !== 'gm') throw new Error('Só quem escreveu (ou o mestre) pode apagar');
    D().journal = D().journal.filter((x) => x.id !== p.id);
  },

  // ---------- compêndio (só o mestre escreve; cada página é "só mestre" ou "todos")
  'compendium:create'(user, p) {
    requireGM(user);
    const page = {
      id: uid(), createdAt: Date.now(), updatedAt: Date.now(),
      ...compendiumFields(p, { title: 'Sem título', category: 'Geral', body: '', images: [], visibility: 'gm' }),
    };
    D().compendium.unshift(page);
    return { id: page.id };
  },
  'compendium:update'(user, p) {
    requireGM(user);
    const page = D().compendium.find((x) => x.id === p.id);
    if (!page) throw new Error('Página não encontrada');
    Object.assign(page, compendiumFields(p.patch || {}, page), { updatedAt: Date.now() });
  },
  'compendium:delete'(user, p) {
    requireGM(user);
    D().compendium = D().compendium.filter((x) => x.id !== p.id);
  },

  // ---------- névoa de guerra (mestre)
  'fog:set'(user, p) {
    requireGM(user);
    const s = findScene(p.sceneId);
    s.fog.enabled = !!p.enabled;
  },
  'fog:op'(user, p) {
    requireGM(user);
    const s = findScene(p.sceneId);
    const op = p.op === 'hide' ? 'hide' : 'reveal';
    let o;
    if (p.shape === 'circle') o = { op, shape: 'circle', x: num(p.x, -1e5, 1e5), y: num(p.y, -1e5, 1e5), r: num(p.r, 1, 1e5) };
    else if (p.shape === 'rect') o = { op, shape: 'rect', x: num(p.x, -1e5, 1e5), y: num(p.y, -1e5, 1e5), w: num(p.w, 1, 2e5), h: num(p.h, 1, 2e5) };
    else throw new Error('Forma inválida');
    s.fog.enabled = true;
    s.fog.ops.push(o);
    if (s.fog.ops.length > 600) s.fog.ops.splice(0, s.fog.ops.length - 600);
  },
  'fog:reset'(user, p) {
    requireGM(user);
    const s = findScene(p.sceneId);
    s.fog.ops = p.mode === 'reveal' ? [{ op: 'reveal', shape: 'all' }] : [];
    s.fog.enabled = true;
  },
  'fog:undo'(user, p) {
    requireGM(user);
    findScene(p.sceneId).fog.ops.pop();
  },

  // ---------- áreas restritas (Deep Space; mestre)
  'zone:add'(user, p) {
    requireGM(user);
    const s = findScene(p.sceneId);
    if (!Array.isArray(s.zones)) s.zones = [];
    if (s.zones.length >= 100) throw new Error('Áreas demais nesta cena');
    const z = {
      id: uid(), name: str(p.name, 40).trim(), level: dsr.LEVELS.includes(p.level) ? p.level : 'A', open: false,
      x: num(p.x, -1e5, 1e5), y: num(p.y, -1e5, 1e5), w: num(p.w, 10, 2e5, 70), h: num(p.h, 10, 2e5, 70),
    };
    s.zones.push(z);
    return { id: z.id };
  },
  'zone:update'(user, p) {
    requireGM(user);
    const z = (findScene(p.sceneId).zones || []).find((x) => x.id === p.id);
    if (!z) throw new Error('Área não encontrada');
    const f = p.patch || {};
    if (f.name !== undefined) z.name = str(f.name, 40).trim();
    if (f.level !== undefined && dsr.LEVELS.includes(f.level)) z.level = f.level;
    if (f.open !== undefined) z.open = !!f.open;
  },
  'zone:delete'(user, p) {
    requireGM(user);
    const s = findScene(p.sceneId);
    s.zones = (s.zones || []).filter((x) => x.id !== p.id);
  },

  // ---------- desenhos e áreas de magia (todos; cada um apaga o que é seu)
  'draw:add'(user, p) {
    if (user.role === 'viewer') throw new Error('O telão não desenha');
    const s = findScene(p.sceneId);
    const kinds = ['free', 'arrow', 'circle', 'cone', 'line', 'square'];
    if (!kinds.includes(p.kind)) throw new Error('Desenho inválido');
    const pts = (Array.isArray(p.pts) ? p.pts : []).slice(0, 2000).map((v) => Math.round(num(v, -1e5, 1e5)));
    if (pts.length < 4 || pts.length % 2) throw new Error('Desenho vazio');
    const d = { id: uid(), userId: user.id, kind: p.kind, pts, color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : user.color };
    s.drawings.push(d);
    if (s.drawings.length > 300) s.drawings.shift();
    return { id: d.id };
  },
  'draw:delete'(user, p) {
    const s = findScene(p.sceneId);
    const d = s.drawings.find((x) => x.id === p.id);
    if (!d) return;
    if (d.userId !== user.id && user.role !== 'gm') throw new Error('Só quem desenhou (ou o mestre) pode apagar');
    s.drawings = s.drawings.filter((x) => x.id !== p.id);
  },
  'draw:clear'(user, p) {
    const s = findScene(p.sceneId);
    s.drawings = user.role === 'gm' && p.all ? [] : s.drawings.filter((x) => x.userId !== user.id);
  },
  // régua: não salva nada, só mostra para todos enquanto alguém mede
  'measure'(user, p) {
    const msg = p.clear ? { userId: user.id, clear: true } : {
      userId: user.id, name: user.name, color: user.color,
      x1: num(p.x1, -1e5, 1e5), y1: num(p.y1, -1e5, 1e5), x2: num(p.x2, -1e5, 1e5), y2: num(p.y2, -1e5, 1e5), label: str(p.label, 40),
    };
    io.emit('measure', msg);
    return { silent: true };
  },

  // ---------- fila de memórias (segredos que o mestre libera em ordem)
  'handout:releaseNext'(user, p) {
    requireGM(user);
    const d = D();
    const targets = p.userId === 'all'
      ? [...new Set(d.handouts.filter((h) => h.queuedFor).map((h) => h.queuedFor))]
      : [p.userId];
    let n = 0;
    for (const uidT of targets) {
      const next = d.handouts.filter((h) => h.queuedFor === uidT).sort((a, b) => a.order - b.order)[0];
      if (!next) continue;
      const prev = next.recipients.slice();
      next.recipients = [uidT];
      next.queuedFor = null;
      next.createdAt = Date.now();
      notifyHandout(next, prev);
      n += 1;
    }
    if (!n) throw new Error('Não há memórias na fila');
    return { released: n };
  },
  'handout:queueMove'(user, p) {
    requireGM(user);
    const h = D().handouts.find((x) => x.id === p.id);
    if (!h || !h.queuedFor) return;
    const list = D().handouts.filter((x) => x.queuedFor === h.queuedFor).sort((a, b) => a.order - b.order);
    const i = list.indexOf(h);
    const j = i + (p.dir < 0 ? -1 : 1);
    if (j < 0 || j >= list.length) return;
    [list[i].order, list[j].order] = [list[j].order, list[i].order];
  },
  'handout:queue'(user, p) {
    requireGM(user);
    const h = D().handouts.find((x) => x.id === p.id);
    if (!h) throw new Error('Segredo não encontrado');
    const q = p.userId && D().users.some((u) => u.id === p.userId) ? p.userId : null;
    h.queuedFor = q;
    if (q) {
      h.recipients = [];
      h.order = Math.max(0, ...D().handouts.filter((x) => x.queuedFor === q && x !== h).map((x) => x.order)) + 1;
    }
  },

  // ---------- calendário e descansos
  // ---------------------------------------------------------- trilha sonora (o mestre comanda)
  'music:add'(user, p) {
    requireGM(user);
    const m = D().music;
    if (m.list.length >= 100) throw new Error('A lista já tem 100 faixas: tire alguma antes');
    const src = String(p.url ?? '').trim();
    let item;
    if (AUDIO_RE.test(src) || AUDIO_URL_RE.test(src)) item = { kind: 'file', src };
    else {
      const id = youtubeId(src);
      if (!id) throw new Error('Não reconheci esse link. Cole o link de um vídeo do YouTube ou de um arquivo de áudio (.mp3, .ogg…), ou envie o arquivo.');
      item = { kind: 'yt', src: id };
    }
    Object.assign(item, { id: uid(), title: str(p.title, 120).trim(), addedAt: Date.now() });
    m.list.push(item);
    return { id: item.id };
  },
  'music:rename'(user, p) {
    requireGM(user);
    const it = D().music.list.find((x) => x.id === p.id);
    if (!it) throw new Error('Faixa não encontrada');
    it.title = str(p.title, 120).trim();
  },
  'music:move'(user, p) {
    requireGM(user);
    const l = D().music.list, i = l.findIndex((x) => x.id === p.id), j = i + (p.dir === -1 ? -1 : 1);
    if (i < 0 || j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
  },
  'music:remove'(user, p) {
    requireGM(user);
    const m = D().music;
    m.list = m.list.filter((x) => x.id !== p.id);
    if (m.now?.id === p.id) m.now = null;
  },
  'music:play'(user, p) {
    requireGM(user);
    const m = D().music;
    if (!m.list.some((x) => x.id === p.id)) throw new Error('Faixa não encontrada');
    m.now = { id: p.id, playing: true, offset: 0, startedAt: Date.now() };
  },
  'music:pause'(user) {
    requireGM(user);
    const n = D().music.now;
    if (!n || !n.playing) return;
    n.offset = musicPos(n);
    n.playing = false;
  },
  'music:resume'(user) {
    requireGM(user);
    const n = D().music.now;
    if (!n || n.playing) return;
    n.startedAt = Date.now();
    n.playing = true;
  },
  'music:seek'(user, p) {
    requireGM(user);
    const n = D().music.now;
    if (!n) return;
    n.offset = num(p.t, 0, 24 * 3600);
    n.startedAt = Date.now();
  },
  'music:stop'(user) {
    requireGM(user);
    D().music.now = null;
  },
  'music:loop'(user, p) {
    requireGM(user);
    D().music.loop = !!p.on;
  },
  // a faixa acabou (sem repetir): passa para a próxima da lista. Qualquer tela avisa; "from" evita pular duas
  'music:next'(user, p) {
    const m = D().music;
    if (!m.now || m.now.id !== p.from || !m.now.playing || musicPos(m.now) < 3) return { silent: true };
    const i = m.list.findIndex((x) => x.id === m.now.id);
    const next = m.list[i + 1];
    m.now = next ? { id: next.id, playing: true, offset: 0, startedAt: Date.now() } : null;
  },
  'calendar:advance'(user, p) {
    requireGM(user);
    const before = world.describe(D().calendar);
    world.advance(D().calendar, int(p.minutes, -525600, 525600));
    if (p.announce) pushChat(chatBase(user, { type: 'system', text: `⏳ ${str(p.announce, 80)} — agora: ${world.describe(D().calendar)}` }));
    return { before };
  },
  'calendar:set'(user, p) {
    requireGM(user);
    const c = D().calendar;
    c.year = int(p.year, -99999, 99999, c.year);
    c.month = int(p.month, 0, c.months.length - 1, c.month);
    c.day = int(p.day, 1, c.months[c.month].days, 1);
    c.minutes = int(p.hour, 0, 23, 8) * 60 + int(p.minute, 0, 59, 0);
  },
  'calendar:config'(user, p) {
    requireGM(user);
    const months = (Array.isArray(p.months) ? p.months : []).slice(0, 40)
      .map((m) => ({ name: str(m?.name, 40).trim() || '?', days: int(m?.days, 1, 100, 30), festival: !!m?.festival }));
    if (!months.length) throw new Error('O calendário precisa de pelo menos um mês');
    D().calendar = world.normalizeCalendar({ ...D().calendar, months, era: str(p.era, 12).trim() });
  },
  'calendar:reset'(user) {
    requireGM(user);
    D().calendar = isDS() ? world.shipCalendar() : world.defaultCalendar();
  },
  'rest:long'(user) {
    requireGM(user);
    world.advance(D().calendar, 8 * 60);
    const players = new Set(D().users.filter((u) => u.role === 'player').map((u) => u.id));
    for (const c of D().characters) {
      if (!c.ownerId || !players.has(c.ownerId)) continue;
      c.hp = c.hpMax;
      c.hpTemp = 0;
      c.slots = c.slots.map((sl) => ({ ...sl, used: 0 }));
      cls.longRestHitDice(c);
      c.deathSaves = { s: 0, f: 0 };
      c.conditions = c.conditions.filter((x) => x !== 'inconsciente');
      if (D5) Object.assign(c, D5.restResources(c, 'long'));
    }
    pushChat(chatBase(user, { type: 'system', text: `🌙 Descanso longo — PV e espaços de magia recuperados. Agora: ${world.describe(D().calendar)}` }));
  },
  'rest:short'(user) {
    requireGM(user);
    world.advance(D().calendar, 60);
    const players = new Set(D().users.filter((u) => u.role === 'player').map((u) => u.id));
    for (const c of D().characters) if (c.ownerId && players.has(c.ownerId) && D5) Object.assign(c, D5.restResources(c, 'short'));
    pushChat(chatBase(user, { type: 'system', text: `☕ Descanso curto (1 hora). Quem quiser pode gastar dados de vida na ficha. Agora: ${world.describe(D().calendar)}` }));
  },

  // ---------- bestiário (só o mestre)
  'monster:create'(user, p) {
    requireGM(user);
    if (D().monsters.length >= 2000) throw new Error('Bestiário cheio');
    const m = { id: uid(), createdAt: Date.now(), updatedAt: Date.now(), ...monsterFields(p, null) };
    D().monsters.push(m);
    return { id: m.id };
  },
  'monster:update'(user, p) {
    requireGM(user);
    const m = findMonster(p.id);
    const oldImg = m.img;
    const old3d = [m.model || '', m.modelScale || 1, m.modelTurn || 0];
    Object.assign(m, monsterFields(p.patch || {}, m), { updatedAt: Date.now() });
    if (m.img !== oldImg) {
      for (const s of D().scenes) for (const t of s.tokens) if (t.monsterId === m.id && (!t.img || t.img === oldImg)) t.img = m.img;
    }
    // o modelo 3D da ficha vale para os tokens dela que ainda usam o modelo antigo
    if (m.model !== old3d[0] || m.modelScale !== old3d[1] || m.modelTurn !== old3d[2]) {
      for (const s of D().scenes) {
        for (const t of s.tokens) {
          if (t.monsterId !== m.id || (t.model || '') !== old3d[0]) continue;
          Object.assign(t, { model: m.model, modelScale: m.modelScale, modelTurn: m.modelTurn });
        }
      }
    }
  },
  'monster:delete'(user, p) {
    requireGM(user);
    const d = D();
    d.monsters = d.monsters.filter((x) => x.id !== p.id);
    for (const s of d.scenes) for (const t of s.tokens) if (t.monsterId === p.id) t.monsterId = null;
  },

  // ---------- backups e encerramento (mestre)
  'backup:list'(user) {
    requireGM(user);
    return { silent: true, list: store.listBackups(), folder: store.BACKUPS };
  },
  'backup:create'(user, p) {
    requireGM(user);
    store.flush();
    return { silent: true, file: store.snapshot(p.label || 'manual') };
  },
  'backup:restore'(user, p) {
    requireGM(user);
    restoreFrom(store.readBackup(p.file), user);
    return { silent: true };
  },
  'session:end'(user) {
    requireGM(user);
    closeTable('O mestre encerrou a sessão pelo navegador. Até a próxima!', 'fim-da-sessao');
    io.emit('server:closing', { by: user.name });
    setTimeout(() => process.exit(0), 800);
    return { silent: true };
  },
};

function findMonster(id) {
  const m = D().monsters.find((x) => x.id === id);
  if (!m) throw new Error('Ficha do bestiário não encontrada');
  return m;
}

const CR_OK = /^(0|1\/8|1\/4|1\/2|[1-9]|[12]\d|30)$/;
const SIZES = ['Miúdo', 'Pequeno', 'Médio', 'Grande', 'Enorme', 'Imenso'];
function abilityBlock(list) {
  return (Array.isArray(list) ? list : []).slice(0, 40).map((a) => {
    const out = { name: str(a?.name, 120).trim() || '—', text: str(a?.text, 4000) };
    if (a?.toHit !== undefined && a.toHit !== null && a.toHit !== '') out.toHit = int(a.toHit, -10, 40);
    if (a?.damage) out.damage = str(a.damage, 60).replace(/\s+/g, '');
    if (a?.damageType) out.damageType = str(a.damageType, 60);
    if (a?.dc !== undefined && a.dc !== null && a.dc !== '') out.dc = int(a.dc, 1, 40);
    if (a?.dcAbility) out.dcAbility = str(a.dcAbility, 10);
    return out;
  });
}
// Valida os campos de uma ficha de monstro/NPC. base = ficha atual (para atualizações parciais) ou null.
function monsterFields(f, base) {
  const pick = (k, fn, def) => (f[k] !== undefined ? fn(f[k]) : base ? base[k] : def);
  const text = (n) => (v) => str(v, n);
  return {
    name: pick('name', (v) => str(v, 80).trim() || 'Sem nome', 'Sem nome'),
    img: pick('img', imgUrl, ''),
    model: pick('model', modelUrl, ''),
    modelScale: pick('modelScale', modelScale, 1),
    modelTurn: pick('modelTurn', modelTurn, 0),
    size: pick('size', (v) => (SIZES.includes(v) ? v : 'Médio'), 'Médio'),
    type: pick('type', text(80), ''),
    alignment: pick('alignment', text(80), ''),
    ac: pick('ac', (v) => int(v, 0, 40, 10), 10),
    acNote: pick('acNote', text(80), ''),
    hp: pick('hp', (v) => int(v, 1, 9999, 1), 1),
    hpFormula: pick('hpFormula', (v) => str(v, 40).replace(/\s+/g, ''), ''),
    speed: pick('speed', text(120), '9 m'),
    attrs: pick('attrs', (v) => Object.fromEntries(ATTRS.map((a) => [a, int(v?.[a], 1, 30, 10)])),
      Object.fromEntries(ATTRS.map((a) => [a, 10]))),
    saves: pick('saves', (v) => Object.fromEntries(ATTRS.filter((a) => v?.[a] !== undefined && v[a] !== '').map((a) => [a, int(v[a], -10, 30)])), {}),
    skills: pick('skills', (v) => (Array.isArray(v) ? v : []).slice(0, 18).map((x) => ({ name: str(x?.name, 40), bonus: int(x?.bonus, -10, 30) })), []),
    vulnerabilities: pick('vulnerabilities', text(300), ''),
    resistances: pick('resistances', text(300), ''),
    immunities: pick('immunities', text(300), ''),
    conditionImmunities: pick('conditionImmunities', text(300), ''),
    senses: pick('senses', text(200), ''),
    languages: pick('languages', text(200), ''),
    cr: pick('cr', (v) => (CR_OK.test(String(v)) ? String(v) : '0'), '0'),
    traits: pick('traits', abilityBlock, []),
    actions: pick('actions', abilityBlock, []),
    reactions: pick('reactions', abilityBlock, []),
    legendary: pick('legendary', abilityBlock, []),
    notes: pick('notes', text(10000), ''),
    srd: pick('srd', (v) => str(v, 60), ''),
    variantOf: pick('variantOf', (v) => (v ? str(v, 40) : null), null),
  };
}

function compendiumFields(f, base) {
  return {
    title: f.title !== undefined ? str(f.title, 120).trim() || 'Sem título' : base.title,
    category: f.category !== undefined ? str(f.category, 40).trim() || 'Geral' : base.category,
    body: f.body !== undefined ? str(f.body, 50000) : base.body,
    images: f.images !== undefined ? (Array.isArray(f.images) ? f.images : []).slice(0, 20).map(imgUrl).filter(Boolean) : base.images,
    visibility: f.visibility !== undefined ? (f.visibility === 'all' ? 'all' : 'gm') : base.visibility,
  };
}

io.use((socket, next) => {
  const u = userByToken(socket.handshake.auth?.token);
  if (!u) return next(new Error('auth'));
  socket.data.userId = u.id;
  next();
});

io.on('connection', (socket) => {
  const id = socket.data.userId;
  const me = () => D().users.find((u) => u.id === id);
  socket.join('u:' + id);
  online.set(id, (online.get(id) || 0) + 1);
  socket.emit('chat:history', D().chat.filter((m) => canSeeMsg(me(), m)));
  broadcastState();

  socket.on('disconnect', () => {
    const n = (online.get(id) || 1) - 1;
    if (n <= 0) online.delete(id); else online.set(id, n);
    broadcastState();
  });

  for (const [ev, fn] of Object.entries(handlers)) {
    socket.on(ev, (payload, ack) => {
      const user = me();
      if (!user) return socket.disconnect(true);
      try {
        if (!store.campaign && !/^(campaign|user):/.test(ev)) throw new Error('Abra ou crie uma campanha antes');
        const r = fn(user, payload && typeof payload === 'object' ? payload : {}) || {};
        if (!r.silent) { store.save(); broadcastState(); }
        if (typeof ack === 'function') ack({ ok: true, ...r });
      } catch (e) {
        if (typeof ack === 'function') ack({ ok: false, error: e.message });
      }
    });
  }
});

// ------------------------------------------------- versão nova no GitHub
const REPO_RAW = process.env.TABULA_REPO_RAW || 'https://raw.githubusercontent.com/LP-IQ/tabula/main/package.json';
let latestVersion = null;
// nome do atalho de atualização em cada sistema (Windows: .bat; Linux e Mac: .sh)
const WIN = process.platform === 'win32';
const UPDATE_SCRIPT = WIN ? 'atualizar.bat' : './atualizar.sh';
function newer(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
}
async function checkUpdate() {
  if (process.env.TABULA_NO_UPDATE_CHECK) return;
  try {
    const r = await fetch(REPO_RAW, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return;
    const v = (await r.json()).version;
    if (v && v !== latestVersion) { latestVersion = v; broadcastState(); }
    if (newer(v, pkg.version)) console.log(`  ★ Versão nova disponível: ${v} (você tem ${pkg.version}). Feche a mesa e rode ${UPDATE_SCRIPT}`);
  } catch { /* sem internet: tudo bem */ }
}
setTimeout(checkUpdate, 3000).unref();
setInterval(checkUpdate, 6 * 60 * 60 * 1000).unref();

function shutdown() {
  closeTable('A mesa foi fechada. Até a próxima!', 'encerramento');
  io.emit('server:closing', {});
  setTimeout(() => process.exit(0), 300);
}
process.on('SIGINT', shutdown);   // Ctrl + C
process.on('SIGTERM', shutdown);
process.on('SIGHUP', shutdown);   // janela do Windows fechada no X

// backup automático a cada 30 minutos, se algo mudou
setInterval(() => {
  if (store.changedSinceSnapshot && D().users.length && store.campaign) store.snapshot('auto');
}, 30 * 60 * 1000).unref();

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`\n  [ERRO] Já tem uma mesa aberta na porta ${PORT} neste computador.`);
    console.error(WIN
      ? '  Feche a outra janela da mesa (ou rode: taskkill /IM node.exe /F) e tente de novo.\n'
      : '  Feche o outro terminal da mesa (ou rode: pkill -f "node server.js") e tente de novo.\n');
    process.exit(1);
  }
  throw e;
});

function resumeChunks() {
  for (const rec of D().aiRecs || []) {
    for (const ch of rec.chunks) {
      if (ch.status === 'ok' || ch.status === 'erro') continue;
      if (fs.existsSync(path.join(AI_DIR, rec.id, `${ch.i}${ch.ext}`))) { ch.status = 'fila'; enqueueChunk(store.campaign?.id, rec.id, ch.i); } else Object.assign(ch, { status: 'erro', error: 'O áudio desta parte se perdeu' });
    }
  }
}
d5Ready.then(() => { migrate(); resumeChunks(); server.listen(PORT, () => {
  const os = require('os');
  const lan = Object.values(os.networkInterfaces()).flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => `http://${i.address}:${PORT}`);
  console.log('\n  Tábula está no ar!');
  console.log(`  Neste computador:   http://localhost:${PORT}`);
  if (lan.length) console.log(`  Na mesma rede/Wi-Fi: ${lan.join('  ')}`);
  console.log(`  Dados da mesa em:   ${store.DATA_DIR}`);
  if (store.campaign) console.log(`  Campanha aberta:    ${store.campaign.name} (${store.SYSTEM_LABEL[store.campaign.system]})`);
  if (store.migratedFromV5) console.log('  ✓ A campanha da versão anterior virou "Campanha principal" (D&D 5e). Agora dá para ter várias.');
  if (D().users.length && store.campaign) store.snapshot('abertura');
  console.log('  (salva sozinha a cada alteração; pontos de backup ficam na pasta "backups")\n');
}); });

module.exports = { server };
