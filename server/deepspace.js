// Regras do Deep Space (sistema do amigo do grupo): ficha, testes de d10, trilhas de Saúde e Sanidade,
// profissões e níveis de acesso da nave. Os dados (nomes, profissões, itens) ficam em
// public/data/deepspace.json, o mesmo arquivo que o navegador lê.
const DS = require('../public/data/deepspace.json');

const ATTR_IDS = DS.attrs.map(([k]) => k);
const SKILL_IDS = DS.groups.flatMap((g) => g.items.map(([k]) => k));
const HEALTH_IDS = DS.health.map(([k]) => k);
const SANITY_IDS = DS.sanity.map(([k]) => k);
const PROF = Object.fromEntries(DS.professions.map((p) => [p.id, p]));
const ITEM = Object.fromEntries(DS.items.map((i) => [i.id, i]));
const DCS = DS.difficulties.map(([v]) => v);
const DC_LABEL = Object.fromEntries(DS.difficulties);
const LABEL = Object.fromEntries([...DS.attrs, ...DS.groups.flatMap((g) => g.items)]);
const RANK = { C: 1, B: 2, A: 3 };
const LEVELS = ['A', 'B', 'C', 'E'];

const pickList = (v, allowed, max) => [...new Set((Array.isArray(v) ? v : []).filter((x) => allowed.includes(x)))].slice(0, max);
const str = (v, max) => String(v ?? '').slice(0, max);

function defaults() {
  return { prof: '', look: '', attrs: [], bonus: [], health: [], sanity: [], access: '' };
}

// Valida os campos do Deep Space numa ficha (atualização parcial: o que não veio fica como estava)
function normalize(v, prev) {
  const base = { ...defaults(), ...(prev || {}) };
  const f = v && typeof v === 'object' ? v : {};
  const out = { ...base };
  if (f.prof !== undefined) out.prof = PROF[f.prof] ? f.prof : '';
  if (f.look !== undefined) out.look = str(f.look, 2000);
  if (f.attrs !== undefined) out.attrs = pickList(f.attrs, ATTR_IDS, 6);
  if (f.bonus !== undefined) out.bonus = pickList(f.bonus, SKILL_IDS, 15);
  if (f.health !== undefined) out.health = pickList(f.health, HEALTH_IDS, 6);
  if (f.sanity !== undefined) out.sanity = pickList(f.sanity, SANITY_IDS, 6);
  if (f.access !== undefined) out.access = ['A', 'B', 'C'].includes(f.access) ? f.access : '';
  return out;
}
// Trilhas de um NPC/criatura (token)
function normalizeTracks(v, prev) {
  const p = prev || { health: [], sanity: [] };
  const f = v && typeof v === 'object' ? v : {};
  return {
    health: f.health !== undefined ? pickList(f.health, HEALTH_IDS, 6) : p.health || [],
    sanity: f.sanity !== undefined ? pickList(f.sanity, SANITY_IDS, 6) : p.sanity || [],
  };
}

const profSkills = (ds) => PROF[ds?.prof]?.skills || [];
// Especializações: os atributos escolhidos, as da profissão e a(s) de bônus
function specs(ds) {
  return new Set([...(ds?.attrs || []), ...profSkills(ds), ...(ds?.bonus || [])]);
}
// Penalidade nos testes: todas as marcas com penalidade, de Saúde e de Sanidade, se somam
function penalty(tracks) {
  let p = 0;
  for (const [k, , v] of DS.health) if (tracks?.health?.includes(k)) p += v;
  for (const [k, , v] of DS.sanity) if (tracks?.sanity?.includes(k)) p += v;
  return p;
}
// Para o mapa: a trilha de Saúde vira uma barra (6 marcas); "Inconsciente" derruba o token
function vitals(tracks) {
  const n = tracks?.health?.length || 0;
  return { hp: tracks?.health?.includes('inconsciente') ? 0 : DS.health.length - n, hpMax: DS.health.length };
}

const hasItem = (c, id) => (c?.items || []).some((it) => it.ds === id && (it.qty || 0) > 0);

// Nível de acesso de uma área: A abre A, B e C; B abre B e C; C só C; E só com a Chave de Autorização Especial
function canEnter(c, level) {
  if (level === 'E') return hasItem(c, 'especial');
  return (RANK[c?.ds?.access] || 0) >= (RANK[level] || 0);
}

// Item do guia pronto para a mochila
function catalogItem(id) {
  const it = ITEM[id];
  if (!it) throw new Error('Item desconhecido');
  return { name: it.name, kind: 'ferramenta', desc: it.desc, ds: it.id, charges: it.charges || 0, chargesMax: it.charges || 0, qty: 1 };
}

// Um grau mais fácil (a Chave Multifuncional): Difícil 8 → Mediano 6; Fácil continua Fácil
function easier(dc) {
  const i = DCS.indexOf(dc);
  if (i > 0) return DCS[i - 1];
  if (i === 0) return dc;
  return Math.max(DCS[0], dc - 2);
}

// Monta um teste: d10 + especializações + penalidades + modificador, contra a dificuldade.
// Passa quando o total é MAIOR que a dificuldade.
function buildTest(c, tracks, p) {
  const attr = ATTR_IDS.includes(p.attr) ? p.attr : null;
  const skill = SKILL_IDS.includes(p.skill) ? p.skill : null;
  if (!attr && !skill && c) throw new Error('Escolha um atributo e uma perícia, habilidade ou sentido');
  const dc0 = Math.round(Number(p.dc));
  if (!Number.isFinite(dc0) || dc0 < 1 || dc0 > 20) throw new Error('Escolha a dificuldade');
  const sp = c ? specs(c.ds) : new Set();
  const notes = [];
  let bonus = 0;
  if (attr && sp.has(attr)) { bonus += 1; notes.push(`+1 ${LABEL[attr]}`); }
  if (skill && sp.has(skill)) { bonus += 1; notes.push(`+1 ${LABEL[skill]}`); }
  const pen = penalty(tracks);
  if (pen) notes.push(`${pen} condição`);
  const mod = Math.max(-10, Math.min(10, Math.round(Number(p.mod) || 0)));
  if (mod) notes.push(`${mod > 0 ? '+' : ''}${mod} outros`);
  let dc = dc0;
  const tools = [];
  if (p.useTool !== false && c && skill && hasItem(c, 'chave') && ITEM.chave.lowers.includes(skill)) {
    dc = easier(dc0);
    if (dc !== dc0) tools.push('Chave Multifuncional: um grau mais fácil');
  }
  const total = bonus + pen + mod;
  const formula = '1d10' + (total ? (total > 0 ? '+' : '') + total : '');
  const what = [attr && LABEL[attr], skill && LABEL[skill]].filter(Boolean).join(' + ') || 'Teste';
  return { formula, dc, dc0, dcLabel: DC_LABEL[dc] || `${dc}`, what, notes, tools, attr, skill };
}

// Ordem dos turnos no Deep Space: 1d10, +1 se Velocidade é especialização
const initBonus = (c) => (specs(c?.ds).has('velocidade') ? 1 : 0);

module.exports = {
  DS, ATTR_IDS, SKILL_IDS, PROF, ITEM, LEVELS, LABEL,
  defaults, normalize, normalizeTracks, specs, penalty, vitals, hasItem, canEnter, catalogItem, buildTest, easier, initBonus,
};
