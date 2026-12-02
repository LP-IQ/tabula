// Exportar e importar fichas: arquivo do Tábula (.json, completo), a ficha oficial de D&D 5e em PDF
// (preenche e lê os campos da ficha editável da Wizards) e uma versão para imprimir. Vale para
// personagens e, no bestiário, para as fichas de NPCs e monstros.
// O pdf-lib (MIT, public/vendor/pdf-lib) só é baixado quando alguém mexe com PDF.
import { icon } from './icons.js';
import { app, emit } from './core.js';
import { h, toast, openModal, abilityMod, fmtMod, profBonus, pickFile, uploadImage } from './util.js';
import { loadSpells } from './library.js';
import { weaponAttacks } from './itemdata.js';
import { RACES, raceById, raceSummary, classLevels, classKeyOf, resourcesFor, SKILL_NAME, ATTR_SHORT } from './dnd5e.mjs';

const ATTRS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const ATTR_LONG = { str: 'Força', dex: 'Destreza', con: 'Constituição', int: 'Inteligência', wis: 'Sabedoria', cha: 'Carisma' };
const SKILL_ATTR = {
  acrobatics: 'dex', animal: 'wis', arcana: 'int', athletics: 'str', deception: 'cha', history: 'int', insight: 'wis',
  intimidation: 'cha', investigation: 'int', medicine: 'wis', nature: 'int', perception: 'wis', performance: 'cha',
  persuasion: 'cha', religion: 'int', sleight: 'dex', stealth: 'dex', survival: 'wis',
};
const CLASS_PT = {
  barbaro: 'Bárbaro', bardo: 'Bardo', bruxo: 'Bruxo', clerigo: 'Clérigo', druida: 'Druida', feiticeiro: 'Feiticeiro',
  guerreiro: 'Guerreiro', ladino: 'Ladino', mago: 'Mago', monge: 'Monge', paladino: 'Paladino', patrulheiro: 'Patrulheiro', artifice: 'Artífice',
};
const CAST_ATTR = { bardo: 'cha', bruxo: 'cha', clerigo: 'wis', druida: 'wis', feiticeiro: 'cha', mago: 'int', paladino: 'cha', patrulheiro: 'wis', artifice: 'int' };
const OFFICIAL_URL = 'https://media.wizards.com/2016/dnd/downloads/5E_CharacterSheet_Fillable.pdf';

const plain = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const slug = (s) => plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ficha';
const saveTotal = (c, a) => abilityMod(c.attrs?.[a]) + (c.saves?.[a] ? profBonus(c.level) : 0);
const skillTotal = (c, k) => abilityMod(c.attrs?.[SKILL_ATTR[k]]) + (c.skills?.[k] || 0) * profBonus(c.level);

function download(name, blob) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
async function toDataUrl(url) {
  if (!url || !url.startsWith('/uploads/')) return null;
  try {
    const b = await (await fetch(url)).blob();
    if (b.size > 4 * 1024 * 1024) return null;
    return await new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
  } catch { return null; }
}
async function uploadDataUrl(dataUrl) {
  if (!/^data:image\/(png|jpeg|webp|gif);base64,/.test(dataUrl || '')) return '';
  try {
    const blob = await (await fetch(dataUrl)).blob();
    return await uploadImage(new File([blob], 'imagem.' + blob.type.split('/')[1], { type: blob.type }));
  } catch { return ''; }
}

// ------------------------------------------------------------------ arquivo do Tábula
const STRIP = new Set(['id', 'ownerId', 'turnUsed', 'aspect', 'ring']);
export async function exportJson(c) {
  const ficha = Object.fromEntries(Object.entries(c).filter(([k]) => !STRIP.has(k)));
  const out = {
    formato: 'tabula-personagem', versao: 1, sistema: app.state?.campaign?.system || 'dnd5e',
    exportadoEm: new Date().toISOString(), personagem: ficha, imagem: await toDataUrl(c.img),
  };
  download(`${slug(c.name)}.tabula.json`, new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }));
}
async function readJson(file) {
  let d;
  try { d = JSON.parse(await file.text()); } catch { throw new Error('Esse arquivo não é um .json válido'); }
  if (d?.formato === 'tabula-monstro') throw new Error('Esse arquivo é de um monstro/NPC: importe pelo Bestiário');
  if (d?.formato !== 'tabula-personagem' || !d.personagem) throw new Error('Esse arquivo não é uma ficha do Tábula');
  const sys = app.state?.campaign?.system || 'dnd5e';
  if ((d.sistema || 'dnd5e') !== sys) throw new Error(`Essa ficha é de ${d.sistema === 'deepspace' ? 'Deep Space' : 'D&D'}, e a campanha aberta é de ${sys === 'deepspace' ? 'Deep Space' : 'D&D'}`);
  const data = { ...d.personagem };
  if (d.imagem) data.img = (await uploadDataUrl(d.imagem)) || '';
  else if (!String(data.img || '').startsWith('/')) data.img = '';
  return data;
}

// ------------------------------------------------------------------ ficha oficial (PDF)
let pdfLib = null;
const loadPdfLib = () => (pdfLib ||= import('/vendor/pdf-lib/pdf-lib.esm.min.js').catch((e) => { pdfLib = null; throw e; }));

// a ficha em branco fica guardada neste aparelho (IndexedDB), para não pedir toda vez
function idb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('tabula', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function idbGet(key) {
  try { const db = await idb(); return await new Promise((res) => { const q = db.transaction('files').objectStore('files').get(key); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch { return null; }
}
async function idbSet(key, val) {
  try { const db = await idb(); await new Promise((res) => { const t = db.transaction('files', 'readwrite'); t.objectStore('files').put(val, key); t.oncomplete = res; t.onerror = res; }); } catch { /* ok */ }
}

// Nomes dos campos da ficha editável oficial (5E_CharacterSheet_Fillable.pdf, 2014). Alguns têm espaço no fim
// no PDF; aqui ficam sem, e a busca compara sem os espaços.
const F_SKILL = [
  ['acrobatics', 'Acrobatics', 23], ['animal', 'Animal', 24], ['arcana', 'Arcana', 25], ['athletics', 'Athletics', 26],
  ['deception', 'Deception', 27], ['history', 'History', 28], ['insight', 'Insight', 29], ['intimidation', 'Intimidation', 30],
  ['investigation', 'Investigation', 31], ['medicine', 'Medicine', 32], ['nature', 'Nature', 33], ['perception', 'Perception', 34],
  ['performance', 'Performance', 35], ['persuasion', 'Persuasion', 36], ['religion', 'Religion', 37], ['sleight', 'SleightofHand', 38],
  ['stealth', 'Stealth', 39], ['survival', 'Survival', 40],
];
const F_SAVE = { str: ['ST Strength', 11], dex: ['ST Dexterity', 18], con: ['ST Constitution', 19], int: ['ST Intelligence', 20], wis: ['ST Wisdom', 21], cha: ['ST Charisma', 22] };
const F_MOD = { str: 'STRmod', dex: 'DEXmod', con: 'CONmod', int: 'INTmod', wis: 'WISmod', cha: 'CHamod' };
// magias por círculo: [nome do campo, caixinha de preparada]
const SPELL_FIELDS = [
  [1014, 1016, 1017, 1018, 1019, 1020, 1021, 1022],
  [1015, 1023, 1024, 1025, 1026, 1027, 1028, 1029, 1030, 1031, 1032, 1033],
  [1046, 1034, 1035, 1036, 1037, 1038, 1039, 1040, 1041, 1042, 1043, 1044, 1045],
  [1048, 1047, 1049, 1050, 1051, 1052, 1053, 1054, 1055, 1056, 1057, 1058, 1059],
  [1061, 1060, 1062, 1063, 1064, 1065, 1066, 1067, 1068, 1069, 1070, 1071, 1072],
  [1074, 1073, 1075, 1076, 1077, 1078, 1079, 1080, 1081],
  [1083, 1082, 1084, 1085, 1086, 1087, 1088, 1089, 1090],
  [1092, 1091, 1093, 1094, 1095, 1096, 1097, 1098, 1099],
  [10101, 10100, 10102, 10103, 10104, 10105, 10106],
  [10108, 10107, 10109, 101010, 101011, 101012, 101013],
];
const PREP_FIELDS = [
  null,
  [251, 309, 3010, 3011, 3012, 3013, 3014, 3015, 3016, 3017, 3018, 3019],
  [313, 310, 3020, 3021, 3022, 3023, 3024, 3025, 3026, 3027, 3028, 3029, 3030],
  [315, 314, 3031, 3032, 3033, 3034, 3035, 3036, 3037, 3038, 3039, 3040, 3041],
  [317, 316, 3042, 3043, 3044, 3045, 3046, 3047, 3048, 3049, 3050, 3051, 3052],
  [319, 318, 3053, 3054, 3055, 3056, 3057, 3058, 3059],
  [321, 320, 3060, 3061, 3062, 3063, 3064, 3065, 3066],
  [323, 322, 3067, 3068, 3069, 3070, 3071, 3072, 3073],
  [325, 324, 3074, 3075, 3076, 3077, 3078],
  [327, 326, 3079, 3080, 3081, 3082, 3083],
];
// caixas de texto extras com estes títulos vão para os campos da ficha oficial (e voltam com esses títulos)
const BOX_FIELDS = [
  ['PersonalityTraits', 'Traços de personalidade', /tracos? de personalidade|personalidade/],
  ['Ideals', 'Ideais', /^ideais?$/], ['Bonds', 'Vínculos', /^vinculos?$/], ['Flaws', 'Defeitos', /^defeitos?|fraquezas?$/],
  ['Backstory', 'História do personagem', /historia|antecedente|backstory/], ['Allies', 'Aliados e organizações', /aliados|organiza/],
  ['Treasure', 'Tesouro', /^tesouros?$/],
];
const EN_RACE = {
  'hill dwarf': 'anao-colina', 'mountain dwarf': 'anao-montanha', 'high elf': 'alto-elfo', 'wood elf': 'elfo-floresta',
  'dark elf': 'elfo-negro', drow: 'elfo-negro', 'lightfoot halfling': 'halfling-pes-leves', 'stout halfling': 'halfling-robusto',
  human: 'humano', 'variant human': 'humano-variante', 'human (variant)': 'humano-variante', dragonborn: 'draconato',
  'forest gnome': 'gnomo-floresta', 'rock gnome': 'gnomo-rochas', 'half-elf': 'meio-elfo', 'half elf': 'meio-elfo',
  'half-orc': 'meio-orc', 'half orc': 'meio-orc', tiefling: 'tiefling',
};
export function raceFromText(text) {
  const n = plain(text);
  if (!n) return null;
  return RACES.find((r) => plain(r.name) === n)?.id || EN_RACE[n]
    || RACES.find((r) => plain(r.base) === n && RACES.filter((x) => x.base === r.base).length === 1)?.id || null;
}

// Só o que a fonte padrão do PDF (WinAnsi) consegue escrever
const WIN = /[^\x20-\x7e\xa0-\xff–—‘’“”•…€\n]/g;
const pdfText = (s) => String(s ?? '').replace(/[−]/g, '-').replace(WIN, '');
const ft = (m) => `${String(Math.round(m / 0.3)).replace('.', ',')} ft`;

async function blankSheet(ask) {
  let bytes = ask ? null : await idbGet('fichaOficial');
  if (!bytes) {
    const f = await pickFile('application/pdf,.pdf');
    if (!f) return null;
    bytes = await f.arrayBuffer();
    const { PDFDocument } = await loadPdfLib();
    const doc = await PDFDocument.load(bytes);
    const names = doc.getForm().getFields().map((x) => x.getName().trim());
    if (!names.includes('CharacterName') || !names.includes('STR')) throw new Error('Esse PDF não é a ficha oficial editável de D&D 5e');
    await idbSet('fichaOficial', bytes);
  }
  return bytes;
}

export async function exportOfficialPdf(c, { askFile = false } = {}) {
  const bytes = await blankSheet(askFile);
  if (!bytes) return;
  const { PDFDocument, StandardFonts } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const form = doc.getForm();
  const byName = new Map(form.getFields().map((f) => [f.getName().trim(), f]));
  // as caixinhas usam o desenho do próprio PDF (só muda o estado); os textos ganham o desenho com a fonte
  // num tamanho que caiba (campos de várias linhas e a lista de magias vêm com tamanho "automático")
  const set = (name, v) => {
    const f = byName.get(name);
    if (!f || v === undefined || v === null) return;
    try {
      if (typeof f.check === 'function') { if (v) f.check(); else f.uncheck(); return; }
      const text = pdfText(v);
      const size = f.isMultiline?.() ? (text.length > 900 ? 6 : text.length > 400 ? 7 : 8) : /^Spells /.test(name) ? 8 : 0;
      if (size) { try { f.setFontSize(size); } catch { f.acroField.setDefaultAppearance(`/Helv ${size} Tf 0 g`); } }
      f.setText(text);
      try { f.updateAppearances(font); } catch { /* fica com o desenho do leitor de PDF */ }
    } catch { /* campo que não aceita o texto: pula */ }
  };
  const L = classLevels(c);
  const prof = profBonus(c.level);
  const race = raceById(c.raceId);
  const sum = race ? raceSummary(race, c.raceChoice) : null;
  const owner = app.user(c.ownerId);
  const boxes = c.extraBoxes || [];
  const used = new Set();
  const boxFor = (re) => { const b = boxes.find((x) => !used.has(x.id) && re.test(plain(x.title))); if (b) used.add(b.id); return b; };

  set('CharacterName', c.name); set('CharacterName 2', c.name);
  set('ClassLevel', (c.classes || []).length > 1 ? c.class : `${c.class || ''} ${c.level}`.trim());
  set('Background', c.background); set('PlayerName', owner?.name || ''); set('Race', c.race);
  set('XP', String(c.xp || 0)); set('Inspiration', c.inspiration ? 'Sim' : '');
  for (const a of ATTRS) {
    set(a.toUpperCase(), String(c.attrs?.[a] ?? 10)); set(F_MOD[a], fmtMod(abilityMod(c.attrs?.[a])));
    set(F_SAVE[a][0], fmtMod(saveTotal(c, a))); set('Check Box ' + F_SAVE[a][1], !!c.saves?.[a]);
  }
  set('ProfBonus', fmtMod(prof)); set('AC', String(c.ac ?? 10));
  set('Initiative', fmtMod(abilityMod(c.attrs?.dex) + (c.initBonus || 0)));
  set('Speed', c.speed || '9 m');
  set('HPMax', String(c.hpMax ?? '')); set('HPCurrent', String(c.hp ?? '')); set('HPTemp', c.hpTemp ? String(c.hpTemp) : '');
  const pools = {};
  for (const k of (c.classes?.length ? c.classes : [{ level: c.level, die: Number(String(c.hitDie || 'd8').slice(1)) }])) pools['d' + k.die] = (pools['d' + k.die] || 0) + k.level;
  set('HDTotal', Object.entries(pools).map(([d, n]) => `${n}${d}`).join(' + '));
  set('HD', Object.entries(pools).map(([d, n]) => `${n - (c.hdUsedBy?.[d] || 0)}${d}`).join(' + '));
  const ds = c.deathSaves || {};
  [12, 13, 14].forEach((n, i) => set('Check Box ' + n, i < (ds.s || 0)));
  [15, 16, 17].forEach((n, i) => set('Check Box ' + n, i < (ds.f || 0)));
  for (const [k, field, box] of F_SKILL) { set(field, fmtMod(skillTotal(c, k))); set('Check Box ' + box, (c.skills?.[k] || 0) > 0); }
  set('Passive', String(10 + skillTotal(c, 'perception')));
  // ataques: as armas equipadas e os ataques escritos
  const atks = [
    ...weaponAttacks(c).map((g) => ({ name: g.name, bonus: g.toHit, dmg: `${g.damage}${g.type ? ' ' + g.type : ''}` })),
    ...(c.attacks || []).map((a) => ({ name: a.name, bonus: a.bonus, dmg: a.damage })),
  ];
  atks.slice(0, 3).forEach((a, i) => {
    const n = i ? ` ${i + 1}` : '';
    set('Wpn Name' + n, a.name); set(`Wpn${i + 1} AtkBonus`, fmtMod(a.bonus)); set(`Wpn${i + 1} Damage`, a.dmg);
  });
  const res = resourcesFor(c);
  set('AttacksSpellcasting', [
    ...atks.slice(3).map((a) => `${a.name}: ${fmtMod(a.bonus)}, ${a.dmg}`),
    res.length ? 'Recursos: ' + res.map((r) => `${r.name} ${r.max === null ? 'ilimitado' : `${r.max - (c.resUsed?.[r.id] || 0)}/${r.max}`}`).join('; ') : '',
  ].filter(Boolean).join('\n'));
  set('ProficienciesLang', sum ? [
    sum.langs.length ? `Idiomas: ${sum.langs.join(', ')}` : '', sum.weapons.length ? `Armas: ${sum.weapons.join(', ')}` : '',
    sum.armor.length ? `Armaduras: ${sum.armor.join(', ')}` : '', sum.tools ? `Ferramentas: ${sum.tools}` : '',
    sum.resist.length ? `Resistência: ${sum.resist.join(', ')}` : '', sum.dark ? `Visão no escuro ${sum.dark}` : '',
  ].filter(Boolean).join('\n') : '');
  const coins = c.coins || {};
  set('CP', String(coins.pc || 0)); set('SP', String(coins.pp || 0)); set('EP', String(coins.pe || 0)); set('GP', String(coins.po || 0)); set('PP', String(coins.pl || 0));
  set('Equipment', [...(c.items || []).map((it) => `${it.qty > 1 ? it.qty + '× ' : ''}${it.name}${it.slot ? ' (equipado)' : ''}`), c.inventory || ''].filter(Boolean).join('\n'));
  set('Features and Traits', [
    sum ? sum.traits.map(([n, t]) => `${n}. ${t}`).join('\n') : '',
    c.features || '',
  ].filter(Boolean).join('\n\n'));
  for (const [field, , re] of BOX_FIELDS) { const b = boxFor(re); if (b) set(field, b.text); }
  set('Feat+Traits', [...boxes.filter((b) => !used.has(b.id)).map((b) => `${b.title ? b.title + ': ' : ''}${b.text}`), c.notes || ''].filter(Boolean).join('\n\n'));
  // magias
  const castKey = Object.keys(L).find((k) => CAST_ATTR[k]);
  if (castKey) {
    const a = CAST_ATTR[castKey];
    set('Spellcasting Class 2', CLASS_PT[castKey]); set('SpellcastingAbility 2', ATTR_SHORT[a]);
    set('SpellSaveDC  2', String(8 + prof + abilityMod(c.attrs?.[a]))); set('SpellSaveDC 2', String(8 + prof + abilityMod(c.attrs?.[a])));
    set('SpellAtkBonus 2', fmtMod(prof + abilityMod(c.attrs?.[a])));
  }
  (c.slots || []).forEach((sl, i) => { if (sl.max) { set(`SlotsTotal ${19 + i}`, String(sl.max)); set(`SlotsRemaining ${19 + i}`, sl.used ? String(sl.used) : ''); } });
  const book = [...(c.spellbook || [])].sort((x, y) => x.name.localeCompare(y.name, 'pt-BR'));
  for (let lv = 0; lv <= 9; lv++) {
    book.filter((s) => s.level === lv).slice(0, SPELL_FIELDS[lv].length).forEach((s, i) => {
      set('Spells ' + SPELL_FIELDS[lv][i], s.name);
      if (lv && PREP_FIELDS[lv][i]) set('Check Box ' + PREP_FIELDS[lv][i], !!s.prep);
    });
  }
  const out = await doc.save({ updateFieldAppearances: false });
  download(`${slug(c.name)}-ficha-oficial.pdf`, new Blob([out], { type: 'application/pdf' }));
}

// Lê uma ficha oficial preenchida e devolve os campos do Tábula
export async function readOfficialPdf(file) {
  const { PDFDocument } = await loadPdfLib();
  let doc;
  try { doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true }); } catch { throw new Error('Não consegui abrir esse PDF'); }
  const fields = new Map();
  for (const f of doc.getForm().getFields()) {
    const name = f.getName().trim();
    try {
      if (typeof f.isChecked === 'function') fields.set(name, f.isChecked());
      else if (typeof f.getText === 'function') fields.set(name, (f.getText() || '').trim());
    } catch { /* campo estranho: pula */ }
  }
  if (!fields.has('CharacterName') || !fields.has('STR')) throw new Error('Esse PDF não é a ficha oficial editável de D&D 5e');
  const t = (n) => String(fields.get(n) ?? '').trim();
  const chk = (n) => fields.get(n) === true;
  const num = (n, def = 0) => { const m = t(n).match(/-?\d+/); return m ? Number(m[0]) : def; };
  const attrs = Object.fromEntries(ATTRS.map((a) => [a, Math.min(30, Math.max(1, num(a.toUpperCase(), 10)))]));
  // classes: "Fighter 5", "Guerreiro 3 / Mago 2"
  const classes = [];
  for (const m of t('ClassLevel').matchAll(/([^\d/,]+?)\s*(\d+)/g)) {
    const key = classKeyOf(m[1]);
    classes.push({ name: key ? CLASS_PT[key] : m[1].trim(), level: Math.min(20, Math.max(1, Number(m[2]))) });
  }
  const level = classes.reduce((s, k) => s + k.level, 0) || 1;
  const prof = profBonus(level);
  const saves = Object.fromEntries(ATTRS.filter((a) => chk('Check Box ' + F_SAVE[a][1])).map((a) => [a, true]));
  const skills = {};
  for (const [k, field, box] of F_SKILL) {
    const base = abilityMod(attrs[SKILL_ATTR[k]]);
    const total = t(field) ? num(field, base) : base;
    if (chk('Check Box ' + box) || total >= base + prof) skills[k] = total >= base + 2 * prof ? 2 : 1;
  }
  // deslocamento: "30 ft" ou "30" (pés) vira metros; "9 m" fica
  const sp = t('Speed');
  const speedNum = Number((sp.match(/[\d.,]+/) || ['0'])[0].replace(',', '.'));
  const speed = !sp ? '9 m' : /m\b|metro/i.test(sp) ? sp : `${String(Math.round(speedNum * 0.3 * 2) / 2).replace('.', ',')} m`;
  const raceId = raceFromText(t('Race'));
  const race = raceById(raceId);
  const attacks = [1, 2, 3].map((i) => {
    const name = t('Wpn Name' + (i > 1 ? ' ' + i : ''));
    if (!name) return null;
    const dmgText = t(`Wpn${i} Damage`);
    const dice = (dmgText.match(/\d*d\d+(\s*[+-]\s*\d+)?/i) || [''])[0].replace(/\s+/g, '');
    const type = dmgText.replace(dice, '').replace(/[^\p{L} ]/gu, '').trim();
    return { name: type ? `${name} (${type})` : name, bonus: num(`Wpn${i} AtkBonus`), damage: dice };
  }).filter(Boolean);
  const boxes = [];
  for (const [field, title] of BOX_FIELDS) if (t(field)) boxes.push({ title, text: t(field) });
  if (t('AttacksSpellcasting')) boxes.push({ title: 'Ataques e conjuração (ficha oficial)', text: t('AttacksSpellcasting') });
  if (t('ProficienciesLang')) boxes.push({ title: 'Proficiências e idiomas', text: t('ProficienciesLang') });
  const details = ['Age', 'Height', 'Weight', 'Eyes', 'Skin', 'Hair'].map((k) => [k, t(k)]).filter(([, v]) => v);
  const detailPt = { Age: 'Idade', Height: 'Altura', Weight: 'Peso', Eyes: 'Olhos', Skin: 'Pele', Hair: 'Cabelo' };
  if (details.length || t('Alignment')) boxes.push({ title: 'Aparência', text: [t('Alignment') ? `Tendência: ${t('Alignment')}` : '', ...details.map(([k, v]) => `${detailPt[k]}: ${v}`)].filter(Boolean).join('\n') });
  // magias: casa com a Biblioteca pelo nome (português ou inglês)
  const spellbook = [];
  let lib = [];
  try { lib = await loadSpells(); } catch { /* sem biblioteca: entram escritas à mão */ }
  for (let lv = 0; lv <= 9; lv++) {
    SPELL_FIELDS[lv].forEach((n, i) => {
      const name = t('Spells ' + n);
      if (!name) return;
      const s = lib.find((x) => plain(x.n) === plain(name) || plain(x.en) === plain(name));
      spellbook.push({ id: s?.id || '', name: s?.n || name, level: s ? s.l : lv, prep: lv > 0 && PREP_FIELDS[lv][i] ? chk('Check Box ' + PREP_FIELDS[lv][i]) : false });
    });
  }
  const slots = Array.from({ length: 9 }, (_, i) => {
    const max = num(`SlotsTotal ${19 + i}`);
    return { max, used: Math.min(max, num(`SlotsRemaining ${19 + i}`)) };
  });
  // o que o próprio Tábula escreveu ao exportar (traços da raça, recursos) não volta duplicado
  const raceLines = new Set(race ? raceSummary(race, {}).traits.map(([n, tt]) => `${n}. ${tt}`) : []);
  const clean = (txt) => txt.split('\n').filter((l) => !raceLines.has(l.trim()) && !/^Recursos: /.test(l)).join('\n').replace(/^\s+|\s+$/g, '');
  for (const b of boxes) b.text = clean(b.text);
  return {
    name: t('CharacterName') || 'Sem nome', background: t('Background'), race: race ? race.name : t('Race'),
    raceId: race ? race.id : '', raceChoice: {}, raceApplied: race ? { abil: {}, skills: [], speed, hpPerLevel: 0 } : null,
    classes: classes.length ? classes : undefined, class: classes.length ? undefined : t('ClassLevel'), level,
    attrs, saves, skills, ac: num('AC', 10), speed, hp: num('HPCurrent', num('HPMax', 10)), hpMax: num('HPMax', 10), hpTemp: num('HPTemp'),
    xp: num('XP'), inspiration: !!t('Inspiration'), initBonus: 0,
    coins: { pc: num('CP'), pp: num('SP'), pe: num('EP'), po: num('GP'), pl: num('PP') },
    deathSaves: { s: [12, 13, 14].filter((n) => chk('Check Box ' + n)).length, f: [15, 16, 17].filter((n) => chk('Check Box ' + n)).length },
    attacks, features: clean([t('Features and Traits'), t('Feat+Traits')].filter(Boolean).join('\n\n')),
    inventory: t('Equipment'), extraBoxes: boxes.filter((b) => b.text).slice(0, 12), spellbook, slots,
  };
}

// ------------------------------------------------------------------ versão para imprimir
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const PRINT_CSS = `
@font-face { font-family: 'Cinzel'; font-weight: 700; src: url(/fonts/cinzel-latin-700-normal.woff2) format('woff2'); }
@font-face { font-family: 'Source Sans 3'; font-weight: 400; src: url(/fonts/source-sans-3-latin-400-normal.woff2) format('woff2'); }
@font-face { font-family: 'Source Sans 3'; font-weight: 700; src: url(/fonts/source-sans-3-latin-700-normal.woff2) format('woff2'); }
@font-face { font-family: 'Alegreya SC'; font-weight: 500; src: url(/fonts/alegreya-sc-latin-500-normal.woff2) format('woff2'); }
@page { size: A4; margin: 12mm; }
* { box-sizing: border-box; }
body { margin: 0; font: 10pt/1.35 'Source Sans 3', sans-serif; color: #221a12; background: #fff; }
.page { max-width: 186mm; margin: 0 auto; }
h1 { font: 700 22pt 'Cinzel', serif; margin: 0; letter-spacing: .02em; }
h2 { font: 500 11pt 'Alegreya SC', serif; margin: 10pt 0 4pt; color: #7a1e14; border-bottom: 1px solid #c9b48a; padding-bottom: 2pt; }
.sub { color: #5a4a36; margin-top: 2pt; }
.head { display: flex; gap: 10pt; align-items: center; border-bottom: 2px solid #7a1e14; padding-bottom: 6pt; }
.head img { width: 54pt; height: 54pt; border-radius: 50%; object-fit: cover; border: 1px solid #c9b48a; }
.row { display: flex; gap: 6pt; flex-wrap: wrap; }
.box { border: 1px solid #c9b48a; border-radius: 4pt; padding: 4pt 6pt; text-align: center; min-width: 46pt; }
.box small { display: block; font: 500 7.5pt 'Alegreya SC', serif; color: #7a5a36; }
.box b { font: 700 14pt 'Cinzel', serif; }
.box i { display: block; font-style: normal; font-size: 9pt; color: #5a4a36; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14pt; }
table { width: 100%; border-collapse: collapse; }
td { padding: 1.5pt 3pt; border-bottom: 1px solid #eee3cc; vertical-align: top; }
td.n { text-align: right; width: 34pt; font-variant-numeric: tabular-nums; }
.dot { color: #7a1e14; }
p, li { margin: 0 0 3pt; }
ul { margin: 0; padding-left: 14pt; }
.pre { white-space: pre-wrap; }
.muted { color: #7a6a56; font-size: 8.5pt; }
.foot { margin-top: 10pt; color: #9a8a76; font-size: 7.5pt; text-align: right; }
@media screen { body { background: #e9e1cf; padding: 12mm 0; } .page { background: #fff; padding: 12mm; box-shadow: 0 2px 12px #0003; } }
`;
function printWindow(title, body) {
  const w = window.open('', '_blank');
  if (!w) { toast('O navegador bloqueou a janela de impressão. Libere os pop-ups deste site.', 'error'); return; }
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body><div class="page">${body}</div></body></html>`);
  w.document.close();
  w.document.fonts.ready.then(() => setTimeout(() => { w.focus(); w.print(); }, 250));
}

export function printCharacter(c) {
  const race = raceById(c.raceId);
  const sum = race ? raceSummary(race, c.raceChoice) : null;
  const prof = profBonus(c.level);
  const box = (label, val, sub = '') => `<div class="box"><small>${esc(label)}</small><b>${esc(val)}</b>${sub ? `<i>${esc(sub)}</i>` : ''}</div>`;
  const atks = [
    ...weaponAttacks(c).map((g) => [g.name, fmtMod(g.toHit), `${g.damage}${g.type ? ' ' + g.type : ''}`]),
    ...(c.attacks || []).map((a) => [a.name, fmtMod(a.bonus), a.damage]),
  ];
  const res = resourcesFor(c);
  const book = [...(c.spellbook || [])].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'pt-BR'));
  const levels = [...new Set(book.map((s) => s.level))];
  const L = classLevels(c);
  const castKey = Object.keys(L).find((k) => CAST_ATTR[k]);
  const owner = app.user(c.ownerId);
  const body = `
  <div class="head">${c.img ? `<img src="${esc(c.img)}" alt="">` : ''}<div>
    <h1>${esc(c.name)}</h1>
    <div class="sub">${esc([c.race, c.class && `${c.class}${(c.classes || []).length > 1 ? '' : ' ' + c.level}`, c.background].filter(Boolean).join(' · '))}${owner ? ` — jogador: ${esc(owner.name)}` : ''}</div></div></div>
  <div class="row" style="margin-top:8pt">
    ${ATTRS.map((a) => box(ATTR_SHORT[a], c.attrs?.[a] ?? 10, fmtMod(abilityMod(c.attrs?.[a])))).join('')}
  </div>
  <div class="row" style="margin-top:6pt">
    ${box('CA', c.ac ?? 10)}${box('PV', `${c.hp}/${c.hpMax}`, c.hpTemp ? `+${c.hpTemp} temp.` : '')}${box('Iniciativa', fmtMod(abilityMod(c.attrs?.dex) + (c.initBonus || 0)))}
    ${box('Deslocamento', c.speed || '9 m')}${box('Proficiência', fmtMod(prof))}${box('Percepção passiva', 10 + skillTotal(c, 'perception'))}${box('Nível', c.level, `${c.xp || 0} XP`)}
  </div>
  <div class="cols">
    <div>
      <h2>Testes de resistência</h2>
      <table>${ATTRS.map((a) => `<tr><td>${c.saves?.[a] ? '<span class="dot">●</span>' : '○'} ${ATTR_LONG[a]}</td><td class="n">${fmtMod(saveTotal(c, a))}</td></tr>`).join('')}</table>
      <h2>Perícias</h2>
      <table>${Object.keys(SKILL_ATTR).sort((a, b) => SKILL_NAME[a].localeCompare(SKILL_NAME[b], 'pt-BR')).map((k) => `<tr><td>${['○', '<span class="dot">●</span>', '<span class="dot">◉</span>'][c.skills?.[k] || 0]} ${SKILL_NAME[k]} <span class="muted">${ATTR_SHORT[SKILL_ATTR[k]]}</span></td><td class="n">${fmtMod(skillTotal(c, k))}</td></tr>`).join('')}</table>
    </div>
    <div>
      <h2>Ataques</h2>
      ${atks.length ? `<table>${atks.map(([n, b, d]) => `<tr><td>${esc(n)}</td><td class="n">${esc(b)}</td><td>${esc(d)}</td></tr>`).join('')}</table>` : '<p class="muted">—</p>'}
      ${res.length ? `<h2>Recursos</h2><table>${res.map((r) => `<tr><td>${esc(r.name)} <span class="muted">${r.reset === 'short' ? 'descanso curto' : 'descanso longo'}</span></td><td class="n">${r.max === null ? '∞' : `${r.max - (c.resUsed?.[r.id] || 0)}/${r.max}`}</td></tr>`).join('')}</table>` : ''}
      ${sum ? `<h2>Traços de ${esc(sum.name)}</h2><ul>${sum.traits.map(([n, t]) => `<li><b>${esc(n)}.</b> ${esc(t)}</li>`).join('')}</ul>
        <p class="muted">${esc([sum.dark && `Visão no escuro ${sum.dark}`, sum.resist.length && `Resistência: ${sum.resist.join(', ')}`, sum.langs.length && `Idiomas: ${sum.langs.join(', ')}`].filter(Boolean).join(' · '))}</p>` : ''}
    </div>
  </div>
  ${c.features ? `<h2>Características e talentos</h2><div class="pre">${esc(c.features)}</div>` : ''}
  ${(c.extraBoxes || []).filter((b) => b.text).map((b) => `<h2>${esc(b.title || 'Anotações')}</h2><div class="pre">${esc(b.text)}</div>`).join('')}
  ${book.length ? `<h2>Magias${castKey ? ` — ${CLASS_PT[castKey]}, CD ${8 + prof + abilityMod(c.attrs?.[CAST_ATTR[castKey]])}, ataque ${fmtMod(prof + abilityMod(c.attrs?.[CAST_ATTR[castKey]]))}` : ''}</h2>
    ${levels.map((lv) => `<p><b>${lv ? `${lv}º círculo` : 'Truques'}${lv && c.slots?.[lv - 1]?.max ? ` (${c.slots[lv - 1].max} espaços)` : ''}:</b> ${book.filter((s) => s.level === lv).map((s) => esc(s.name) + (s.prep ? ' ●' : '')).join(', ')}</p>`).join('')}` : ''}
  <h2>Equipamento</h2>
  <p>${(c.items || []).map((it) => `${it.qty > 1 ? it.qty + '× ' : ''}${esc(it.name)}${it.slot ? ' <span class="muted">(equipado)</span>' : ''}`).join(', ') || '—'}</p>
  <p class="muted">Moedas: ${['pc', 'pp', 'pe', 'po', 'pl'].map((k) => `${c.coins?.[k] || 0} ${k.toUpperCase()}`).join(' · ')}</p>
  ${c.inventory ? `<div class="pre">${esc(c.inventory)}</div>` : ''}
  ${c.notes ? `<h2>Anotações</h2><div class="pre">${esc(c.notes)}</div>` : ''}
  <div class="foot">Tábula · ${new Date().toLocaleDateString('pt-BR')}</div>`;
  printWindow(`${c.name} — ficha`, body);
}

// ------------------------------------------------------------------ janela de exportar/importar de um personagem
export function openSheetIO(charId) {
  const c = app.char(charId);
  if (!c) return;
  const ds = app.state?.campaign?.system === 'deepspace';
  const run = (fn) => async () => {
    try { await fn(); } catch (e) { toast(e.message || 'Não deu certo', 'error', 6000); }
  };
  const replace = async (data, from) => {
    if (!confirm(`Substituir a ficha de "${c.name}" pela ${from} "${data.name}"? Tudo o que está na ficha agora será trocado.`)) return;
    if (await emit('character:import', { id: c.id, data })) { toast(`Ficha importada: ${data.name}`, 'ok'); m.close(); }
  };
  const m = openModal(`Exportar ou importar — ${c.name}`, h('div', { class: 'stack io-box' },
    h('h4', {}, 'Exportar'),
    h('div', { class: 'io-grid' },
      ds ? null : h('button', { class: 'btn', type: 'button', onclick: run(() => exportOfficialPdf(app.char(c.id))) },
        h('b', {}, icon('pergaminho'), ' Ficha oficial (PDF)'), h('small', { class: 'muted' }, 'Preenche a ficha editável da Wizards')),
      ds ? null : h('button', { class: 'btn', type: 'button', onclick: () => printCharacter(app.char(c.id)) },
        h('b', {}, icon('imprimir'), ' Para imprimir'), h('small', { class: 'muted' }, 'Abre a impressão; escolha "Salvar como PDF"')),
      h('button', { class: 'btn', type: 'button', onclick: run(() => exportJson(app.char(c.id))) },
        h('b', {}, icon('baixar'), ' Arquivo do Tábula (.json)'), h('small', { class: 'muted' }, 'Tudo: itens, magias, imagem — para outra mesa'))),
    h('h4', {}, 'Importar (substitui esta ficha)'),
    h('div', { class: 'io-grid' },
      ds ? null : h('button', { class: 'btn', type: 'button', onclick: run(async () => { const f = await pickFile('application/pdf,.pdf'); if (f) await replace(await readOfficialPdf(f), 'ficha oficial de'); }) },
        h('b', {}, icon('pergaminho'), ' De uma ficha oficial (PDF)'), h('small', { class: 'muted' }, 'A ficha editável já preenchida')),
      h('button', { class: 'btn', type: 'button', onclick: run(async () => { const f = await pickFile('application/json,.json'); if (f) await replace(await readJson(f), 'ficha do arquivo de'); }) },
        h('b', {}, icon('enviar'), ' De um arquivo do Tábula'), h('small', { class: 'muted' }, '.json exportado antes'))),
    ds ? null : h('p', { class: 'muted small' }, 'A ficha oficial é a editável da Wizards (5ª edição, em inglês): baixe em ',
      h('a', { href: OFFICIAL_URL, target: '_blank', rel: 'noopener' }, 'media.wizards.com'),
      '. Na primeira exportação, escolha esse PDF em branco; o Tábula guarda neste aparelho. ',
      h('button', { class: 'link', type: 'button', onclick: run(() => exportOfficialPdf(app.char(c.id), { askFile: true })) }, 'Usar outro PDF em branco'), '.')));
}

// O mestre cria um personagem novo a partir de um arquivo (na aba Mestre)
export async function importNewCharacter(ownerId = null) {
  try {
    const ds = app.state?.campaign?.system === 'deepspace';
    const f = await pickFile(ds ? 'application/json,.json' : 'application/json,.json,application/pdf,.pdf');
    if (!f) return null;
    const data = /\.pdf$/i.test(f.name) || f.type === 'application/pdf' ? await readOfficialPdf(f) : await readJson(f);
    const r = await emit('character:import', { data, ownerId });
    if (r) toast(`Personagem importado: ${r.name}`, 'ok');
    return r;
  } catch (e) { toast(e.message || 'Não deu certo', 'error', 6000); return null; }
}

// ------------------------------------------------------------------ NPCs e monstros do bestiário
export async function exportMonsterJson(m) {
  const { id, createdAt, updatedAt, _i, ...data } = m;
  const out = { formato: 'tabula-monstro', versao: 1, exportadoEm: new Date().toISOString(), monstro: data, imagem: await toDataUrl(m.img) };
  download(`${slug(m.name)}.tabula.json`, new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }));
}
export async function importMonsters() {
  const f = await pickFile('application/json,.json');
  if (!f) return null;
  let d;
  try { d = JSON.parse(await f.text()); } catch { toast('Esse arquivo não é um .json válido', 'error'); return null; }
  if (d?.formato === 'tabula-personagem') { toast('Esse arquivo é de um personagem: importe na ficha ou na aba Mestre', 'error'); return null; }
  if (d?.formato !== 'tabula-monstro' || !d.monstro) { toast('Esse arquivo não é uma ficha de monstro do Tábula', 'error'); return null; }
  const data = { ...d.monstro };
  data.img = d.imagem ? await uploadDataUrl(d.imagem) : (String(data.img || '').startsWith('/') ? data.img : '');
  const r = await emit('monster:create', data);
  if (r) toast(`Ficha importada: ${data.name}`, 'ok');
  return r;
}
export function printMonster(m) {
  const abil = (list, title) => (list?.length ? `<h2>${title}</h2>${list.map((a) => `<p><b>${esc(a.name)}.</b> ${a.toHit != null ? `Ataque ${fmtMod(a.toHit)}. ` : ''}${a.damage ? `Dano ${esc(a.damage)}${a.damageType ? ' ' + esc(a.damageType) : ''}. ` : ''}${a.dc != null ? `CD ${a.dc}. ` : ''}${esc(a.text || '')}</p>`).join('')}` : '');
  const line = (k, v) => (v ? `<p><b>${k}</b> ${esc(v)}</p>` : '');
  const body = `
  <div class="head">${m.img ? `<img src="${esc(m.img)}" alt="">` : ''}<div><h1>${esc(m.name)}</h1>
    <div class="sub">${esc([m.size, m.type].filter(Boolean).join(' ') + (m.alignment ? `, ${m.alignment}` : ''))}</div></div></div>
  <div class="row" style="margin-top:8pt">${[['CA', `${m.ac}`], ['PV', `${m.hp}${m.hpFormula ? ` (${m.hpFormula})` : ''}`], ['Deslocamento', m.speed], ['ND', m.cr]]
    .map(([k, v]) => `<div class="box"><small>${k}</small><b style="font-size:11pt">${esc(v)}</b></div>`).join('')}</div>
  <div class="row" style="margin-top:6pt">${ATTRS.map((a) => `<div class="box"><small>${ATTR_SHORT[a]}</small><b>${m.attrs?.[a] ?? 10}</b><i>${fmtMod(abilityMod(m.attrs?.[a]))}</i></div>`).join('')}</div>
  <h2>Detalhes</h2>
  ${line('Testes de Resistência', Object.entries(m.saves || {}).map(([k, v]) => `${ATTR_SHORT[k]} ${fmtMod(v)}`).join(', '))}
  ${line('Perícias', (m.skills || []).map((s) => `${s.name} ${fmtMod(s.bonus)}`).join(', '))}
  ${line('Vulnerabilidades', m.vulnerabilities)}${line('Resistências', m.resistances)}${line('Imunidades', m.immunities)}
  ${line('Imunidades a Condição', m.conditionImmunities)}${line('Sentidos', m.senses)}${line('Idiomas', m.languages)}
  ${abil(m.traits, 'Traços')}${abil(m.actions, 'Ações')}${abil(m.reactions, 'Reações')}${abil(m.legendary, 'Ações Lendárias')}
  ${m.notes ? `<h2>Anotações do mestre</h2><div class="pre">${esc(m.notes)}</div>` : ''}
  <div class="foot">Tábula · ${new Date().toLocaleDateString('pt-BR')}</div>`;
  printWindow(`${m.name} — ficha`, body);
}
