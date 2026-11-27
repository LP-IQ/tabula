// Guarda os dados da mesa em JSON:
//   data/mesa.json                 usuários, sessões e a lista de campanhas (qual está aberta)
//   data/campanhas/<id>.json       cada campanha (sistema de jogo, fichas, cenas, chat, compêndio…)
//   data/backups/<id>/…            pontos de backup de cada campanha
// Salva com atraso curto (para não escrever no disco a cada movimento de token)
// e de forma atômica (escreve num .tmp e renomeia), para não corromper o arquivo.
//
// Pontos de backup: cópias datadas da campanha aberta — ao abrir a mesa, a cada 30 min
// de jogo (se algo mudou), ao fechar, ao trocar de campanha e quando o mestre pede.
//
// Mesas da v5 (um campaign.json só) são convertidas sozinhas na primeira vez: a campanha vira
// "Campanha principal" (D&D 5e), os backups vão para a pasta dela e o arquivo antigo fica como campaign-v5.json.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.resolve(process.env.TABULA_DATA || path.join(__dirname, '..', 'data'));
const MESA = path.join(DATA_DIR, 'mesa.json');
const CAMP_DIR = path.join(DATA_DIR, 'campanhas');
const OLD_FILE = path.join(DATA_DIR, 'campaign.json');
const UPLOADS = path.join(DATA_DIR, 'uploads');
const BACKUP_ROOT = path.join(DATA_DIR, 'backups');
const SYSTEMS = ['dnd5e', 'deepspace'];
const SYSTEM_LABEL = { dnd5e: 'D&D 5e', deepspace: 'Deep Space' };

const uid = () => crypto.randomBytes(8).toString('hex');
const validSystem = (s) => (SYSTEMS.includes(s) ? s : 'dnd5e');

function campaignDefaults(system = 'dnd5e') {
  return {
    version: 1,
    system: validSystem(system),
    characters: [],
    scenes: [],         // { id, name, img, gridSize, gridOffsetX, gridOffsetY, showGrid, snap, tokens: [], fog, drawings, zones }
    activeSceneId: null,
    initiative: { entries: [], currentId: null, round: 1, active: false },
    handouts: [],       // { id, title, body, img, recipients: ['all' | userId], createdAt }
    chat: [],
    journal: [],        // diário do grupo: { id, userId, title, body, img, createdAt, updatedAt }
    compendium: [],     // { id, title, category, body, images: [], visibility: 'gm'|'all', createdAt, updatedAt }
    monsters: [],       // bestiário do mestre (fichas de NPC/monstro) — ver monsterFields em server.js
  };
}
function mesaDefaults() {
  return { version: 2, users: [], sessions: {}, campaigns: [], activeCampaignId: null };
}

// O objeto da campanha aberta também "enxerga" os usuários e as sessões da mesa
// (propriedades não enumeráveis: não vão para o arquivo da campanha nem para os backups).
function attach(camp) {
  Object.defineProperty(camp, 'users', { get: () => mesa.users, set: (v) => { mesa.users = v; }, enumerable: false, configurable: true });
  Object.defineProperty(camp, 'sessions', { get: () => mesa.sessions, set: (v) => { mesa.sessions = v; }, enumerable: false, configurable: true });
  return camp;
}
function normalizeCampaign(obj, system) {
  const src = obj && typeof obj === 'object' ? obj : {};
  const { users, sessions, campaignName, ...rest } = src;   // backups antigos traziam usuários junto
  const d = Object.assign(campaignDefaults(), rest);
  d.system = validSystem(rest.system || system);
  d.initiative = Object.assign(campaignDefaults().initiative, rest.initiative || {});
  for (const k of ['characters', 'scenes', 'handouts', 'chat', 'journal', 'compendium', 'monsters']) if (!Array.isArray(d[k])) d[k] = [];
  return attach(d);
}
function normalizeMesa(obj) {
  const m = Object.assign(mesaDefaults(), obj || {});
  if (!Array.isArray(m.users)) m.users = [];
  if (!m.sessions || typeof m.sessions !== 'object') m.sessions = {};
  if (!Array.isArray(m.campaigns)) m.campaigns = [];
  m.campaigns = m.campaigns.filter((c) => c && /^[a-f0-9]{16}$/.test(c.id)).map((c) => ({
    id: c.id, name: String(c.name || 'Campanha').slice(0, 60), system: validSystem(c.system),
    createdAt: Number(c.createdAt) || Date.now(), lastUsed: Number(c.lastUsed) || 0,
  }));
  return m;
}

const campFile = (id) => path.join(CAMP_DIR, `${id}.json`);
const backupDir = (id) => path.join(BACKUP_ROOT, id);

function writeAtomic(file, json) {
  const tmp = file + '.tmp';
  try {
    fs.writeFileSync(tmp, json);
    fs.renameSync(tmp, file);
  } catch {
    // No Windows, antivírus ou indexador às vezes seguram o arquivo por um instante: grava direto
    fs.writeFileSync(file, json);
  }
}
function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    console.error(`\n[ERRO] Não consegui ler ${file}: ${e.message}`);
    console.error('Restaure um arquivo da pasta "backups" (ou o .backup.json ao lado) antes de iniciar.\n');
    process.exit(1);
  }
}

fs.mkdirSync(UPLOADS, { recursive: true });
fs.mkdirSync(CAMP_DIR, { recursive: true });
fs.mkdirSync(BACKUP_ROOT, { recursive: true });

// ------------------------------------------------------------ carregar (e converter a v5)
let mesa = mesaDefaults();
let data = attach(campaignDefaults());
let migratedFromV5 = false;

if (fs.existsSync(MESA)) {
  mesa = normalizeMesa(readJson(MESA));
  fs.copyFileSync(MESA, MESA.replace(/\.json$/, '.backup.json'));
} else if (fs.existsSync(OLD_FILE)) {
  const old = readJson(OLD_FILE);
  const id = uid();
  mesa = normalizeMesa({
    users: old.users, sessions: old.sessions,
    campaigns: [{ id, name: 'Campanha principal', system: 'dnd5e', createdAt: Date.now(), lastUsed: Date.now() }],
    activeCampaignId: id,
  });
  const camp = normalizeCampaign(old, 'dnd5e');
  fs.writeFileSync(campFile(id), JSON.stringify(camp, null, 1));
  // os pontos de backup antigos passam para a pasta desta campanha
  fs.mkdirSync(backupDir(id), { recursive: true });
  for (const f of fs.readdirSync(BACKUP_ROOT)) {
    if (f.endsWith('.json')) fs.renameSync(path.join(BACKUP_ROOT, f), path.join(backupDir(id), f));
  }
  fs.writeFileSync(MESA, JSON.stringify(mesa, null, 1));
  fs.renameSync(OLD_FILE, path.join(DATA_DIR, 'campaign-v5.json'));
  migratedFromV5 = true;
}

function loadCampaign(id) {
  const meta = mesa.campaigns.find((c) => c.id === id);
  if (!meta) return false;
  const file = campFile(id);
  data = normalizeCampaign(fs.existsSync(file) ? readJson(file) : {}, meta.system);
  data.system = meta.system;
  mesa.activeCampaignId = id;
  return true;
}
if (!mesa.campaigns.some((c) => c.id === mesa.activeCampaignId)) mesa.activeCampaignId = mesa.campaigns[0]?.id || null;
if (mesa.activeCampaignId) {
  const f = campFile(mesa.activeCampaignId);
  if (fs.existsSync(f)) fs.copyFileSync(f, f.replace(/\.json$/, '.backup.json'));
  loadCampaign(mesa.activeCampaignId);
}

// ------------------------------------------------------------ salvar
let timer = null;
let changedSinceSnapshot = false;
function save() {
  changedSinceSnapshot = true;
  clearTimeout(timer);
  timer = setTimeout(flush, 400);
}
function flush() {
  clearTimeout(timer);
  timer = null;
  try {
    writeAtomic(MESA, JSON.stringify(mesa, null, 1));
    if (mesa.activeCampaignId) writeAtomic(campFile(mesa.activeCampaignId), JSON.stringify(data, null, 1));
  } catch (e) {
    console.error(`[aviso] Não consegui salvar agora (${e.code || e.message}); tento de novo em 2 s.`);
    timer = setTimeout(flush, 2000);
  }
}

// ------------------------------------------------------------ campanhas
const activeMeta = () => mesa.campaigns.find((c) => c.id === mesa.activeCampaignId) || null;

function listCampaigns() {
  return mesa.campaigns.map((c) => ({ ...c, active: c.id === mesa.activeCampaignId, systemLabel: SYSTEM_LABEL[c.system] }));
}
function cleanName(name) {
  const n = String(name ?? '').trim().slice(0, 60);
  if (!n) throw new Error('Dê um nome à campanha');
  return n;
}
// Cria a campanha (vazia) e devolve o id. Não abre: quem chama decide se troca para ela.
function createCampaign(name, system) {
  if (mesa.campaigns.length >= 50) throw new Error('Já há campanhas demais nesta mesa');
  const id = uid();
  const meta = { id, name: cleanName(name), system: validSystem(system), createdAt: Date.now(), lastUsed: 0 };
  writeAtomic(campFile(id), JSON.stringify(normalizeCampaign({}, meta.system), null, 1));
  mesa.campaigns.push(meta);
  if (!mesa.activeCampaignId) { loadCampaign(id); meta.lastUsed = Date.now(); }
  save();
  return id;
}
// Fecha a campanha aberta (salva e, se mudou, guarda um ponto de backup) e abre outra.
function switchCampaign(id) {
  if (!mesa.campaigns.some((c) => c.id === id)) throw new Error('Campanha não encontrada');
  if (id === mesa.activeCampaignId) return false;
  flush();
  if (changedSinceSnapshot && mesa.activeCampaignId) snapshot('troca-de-campanha');
  loadCampaign(id);
  activeMeta().lastUsed = Date.now();
  changedSinceSnapshot = false;
  flush();
  return true;
}
function renameCampaign(id, name) {
  const c = mesa.campaigns.find((x) => x.id === id);
  if (!c) throw new Error('Campanha não encontrada');
  c.name = cleanName(name);
  save();
}
// Apagar não destrói: o arquivo vai para campanhas/apagadas/ (os backups ficam onde estão).
function deleteCampaign(id) {
  if (id === mesa.activeCampaignId) throw new Error('Abra outra campanha antes de apagar esta');
  const c = mesa.campaigns.find((x) => x.id === id);
  if (!c) throw new Error('Campanha não encontrada');
  const trash = path.join(CAMP_DIR, 'apagadas');
  fs.mkdirSync(trash, { recursive: true });
  try { fs.renameSync(campFile(id), path.join(trash, `${id}_${stamp()}.json`)); } catch { /* já não existia */ }
  mesa.campaigns = mesa.campaigns.filter((x) => x.id !== id);
  save();
}

// ------------------------------------------------------------ backups (da campanha aberta)
const AUTO_KINDS = new Set(['abertura', 'auto']);
const pad = (n) => String(n).padStart(2, '0');
function stamp(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
}
function slug(label) {
  return String(label || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'manual';
}
const FILE_RE = /^(\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2})(?:-\d+)?_([a-z0-9-]+)\.json$/;
const backupsHere = () => {
  const dir = backupDir(mesa.activeCampaignId || '_');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};

// Conteúdo da campanha para backup/baixar: sem usuários nem sessões, com o nome da campanha junto.
function exportCampaign() {
  return { ...JSON.parse(JSON.stringify(data)), campaignName: activeMeta()?.name || '' };
}

// Cria um ponto de backup. Devolve o nome do arquivo.
function snapshot(label) {
  if (!mesa.activeCampaignId) return null;
  const dir = backupsHere();
  let name = `${stamp()}_${slug(label)}.json`;
  for (let i = 2; fs.existsSync(path.join(dir, name)); i++) name = `${stamp()}-${i}_${slug(label)}.json`;
  fs.writeFileSync(path.join(dir, name), JSON.stringify(exportCampaign()));
  changedSinceSnapshot = false;
  prune();
  return name;
}

function listBackups() {
  const dir = backupsHere();
  return fs.readdirSync(dir)
    .map((file) => {
      const m = FILE_RE.exec(file);
      if (!m) return null;
      const [date, time] = m[1].split('_');
      const ts = new Date(`${date}T${time.replace(/-/g, ':')}`).getTime();
      let size = 0;
      try { size = fs.statSync(path.join(dir, file)).size; } catch { /* ok */ }
      return { file, label: m[2], ts, size };
    })
    .filter(Boolean)
    .sort((a, b) => b.ts - a.ts || b.file.localeCompare(a.file));
}

// guarda até 30 backups automáticos e 100 dos outros (manuais, fim de sessão, antes de restaurar)
function prune() {
  const all = listBackups();
  const auto = all.filter((b) => AUTO_KINDS.has(b.label));
  const other = all.filter((b) => !AUTO_KINDS.has(b.label));
  for (const b of [...auto.slice(30), ...other.slice(100)]) {
    try { fs.unlinkSync(path.join(backupsHere(), b.file)); } catch { /* ok */ }
  }
}

function readBackup(file) {
  if (!FILE_RE.test(String(file))) throw new Error('Backup inválido');
  const p = path.join(backupsHere(), file);
  if (!fs.existsSync(p)) throw new Error('Esse backup não existe mais');
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

// Troca o conteúdo da campanha aberta pelo de um backup. Usuários e senhas não mudam.
// Backups da v5 (que traziam os usuários junto) também servem: viram uma campanha de D&D 5e.
function replace(obj) {
  const looks = obj && typeof obj === 'object' && (Array.isArray(obj.characters) || Array.isArray(obj.scenes))
    && (!obj.users || Array.isArray(obj.users));
  if (!looks) throw new Error('Esse arquivo não parece um backup da Tábula');
  if (!mesa.activeCampaignId) throw new Error('Abra uma campanha antes');
  data = normalizeCampaign(obj, 'dnd5e');
  activeMeta().system = data.system;
  save();
  flush();
}

module.exports = {
  get data() { return data; },
  get mesa() { return mesa; },
  get campaign() { return activeMeta(); },
  get FILE() { return mesa.activeCampaignId ? campFile(mesa.activeCampaignId) : MESA; },
  get BACKUPS() { return backupsHere(); },
  get changedSinceSnapshot() { return changedSinceSnapshot; },
  migratedFromV5,
  save,
  flush,
  snapshot,
  listBackups,
  readBackup,
  replace,
  exportCampaign,
  listCampaigns,
  createCampaign,
  switchCampaign,
  renameCampaign,
  deleteCampaign,
  SYSTEMS,
  SYSTEM_LABEL,
  DATA_DIR,
  MESA,
  UPLOADS,
};
