// Regras de D&D 5e usadas pela ficha e pelo servidor (o mesmo arquivo nos dois lados):
// raças com os bônus e proficiências que elas dão, recursos de classe (Fúria, Ki…) e as ações de cada
// turno. Os números seguem o Livro do Jogador (5ª edição); os textos são resumos curtos, escritos
// para a ficha. Sem dependências: o servidor carrega com import() e o navegador como módulo.

export const ATTR_SHORT = { str: 'FOR', dex: 'DES', con: 'CON', int: 'INT', wis: 'SAB', cha: 'CAR' };
export const SKILL_NAME = {
  acrobatics: 'Acrobacia', animal: 'Adestrar Animais', arcana: 'Arcanismo', athletics: 'Atletismo',
  performance: 'Atuação', deception: 'Enganação', stealth: 'Furtividade', history: 'História',
  intimidation: 'Intimidação', insight: 'Intuição', investigation: 'Investigação', medicine: 'Medicina',
  nature: 'Natureza', perception: 'Percepção', persuasion: 'Persuasão', sleight: 'Prestidigitação',
  religion: 'Religião', survival: 'Sobrevivência',
};

const mod = (score) => Math.floor(((Number(score) || 10) - 10) / 2);
export const profOf = (level) => 2 + Math.floor(((Number(level) || 1) - 1) / 4);
const byLevel = (lv, table) => { let v = 0; for (const [l, x] of table) if (lv >= l) v = x; return v; };
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const fmtM = (m) => `${String(m).replace('.', ',')} m`;

// ------------------------------------------------------------------ raças
// Ancestralidade dracônica: tipo de dano, forma do sopro e o teste de resistência
export const DRAGONS = [
  ['azul', 'Azul', 'elétrico', 'linha', 'dex'], ['branco', 'Branco', 'frio', 'cone', 'con'],
  ['bronze', 'Bronze', 'elétrico', 'linha', 'dex'], ['cobre', 'Cobre', 'ácido', 'linha', 'dex'],
  ['latao', 'Latão', 'fogo', 'linha', 'dex'], ['negro', 'Negro', 'ácido', 'linha', 'dex'],
  ['ouro', 'Ouro', 'fogo', 'cone', 'dex'], ['prata', 'Prata', 'frio', 'cone', 'con'],
  ['verde', 'Verde', 'veneno', 'cone', 'con'], ['vermelho', 'Vermelho', 'fogo', 'cone', 'dex'],
];
const SHAPE = { linha: 'linha de 1,5 m × 9 m', cone: 'cone de 4,5 m' };

const FEERICO = ['Ancestral Feérico', 'Vantagem nos testes de resistência contra ficar enfeitiçado; magia não faz você dormir.'];
const TRANSE = ['Transe', 'Não precisa dormir: 4 horas de meditação valem por um descanso longo.'];
const ANAO = [
  ['Resiliência Anã', 'Vantagem nos testes de resistência contra veneno e resistência a dano de veneno.'],
  ['Especialização em Rochas', 'Em testes de História sobre trabalhos em pedra, conta como proficiente e soma o dobro do bônus de proficiência.'],
  ['Armadura pesada', 'O deslocamento não diminui usando armadura pesada.'],
];
const GNOMO = ['Esperteza Gnômica', 'Vantagem nos testes de resistência de Inteligência, Sabedoria e Carisma contra magia.'];
const HALFLING = [
  ['Sortudo', 'Ao tirar 1 no d20 de um ataque, teste de habilidade ou de resistência, role de novo e use o novo resultado.'],
  ['Bravura', 'Vantagem nos testes de resistência contra ficar amedrontado.'],
  ['Agilidade Halfling', 'Pode atravessar o espaço de criaturas maiores que você.'],
];
const ANAO_ARMAS = ['machado de batalha', 'machadinha', 'martelo leve', 'martelo de guerra'];
const ELFO_ARMAS = ['espada longa', 'espada curta', 'arco curto', 'arco longo'];

export const RACES = [
  {
    id: 'anao-colina', name: 'Anão da Colina', base: 'Anão', size: 'Médio', speed: 7.5, dark: 18,
    abil: { con: 2, wis: 1 }, hpPerLevel: 1, resist: ['veneno'], weapons: ANAO_ARMAS,
    tools: 'uma ferramenta de artesão: ferreiro, cervejeiro ou pedreiro', langs: ['Comum', 'Anão'],
    traits: [...ANAO, ['Tenacidade Anã', '+1 PV máximo por nível (já somado nos PV).']],
  },
  {
    id: 'anao-montanha', name: 'Anão da Montanha', base: 'Anão', size: 'Médio', speed: 7.5, dark: 18,
    abil: { con: 2, str: 2 }, resist: ['veneno'], weapons: ANAO_ARMAS, armor: ['leve', 'média'],
    tools: 'uma ferramenta de artesão: ferreiro, cervejeiro ou pedreiro', langs: ['Comum', 'Anão'],
    traits: [...ANAO, ['Treinamento com Armaduras Anãs', 'Proficiência com armaduras leves e médias.']],
  },
  {
    id: 'alto-elfo', name: 'Alto Elfo', base: 'Elfo', size: 'Médio', speed: 9, dark: 18,
    abil: { dex: 2, int: 1 }, skills: ['perception'], weapons: ELFO_ARMAS, langs: ['Comum', 'Élfico', 'mais um à escolha'],
    traits: [['Sentidos Aguçados', 'Proficiência em Percepção.'], FEERICO, TRANSE,
      ['Truque', 'Conhece um truque da lista de mago, à sua escolha (Inteligência).']],
  },
  {
    id: 'elfo-floresta', name: 'Elfo da Floresta', base: 'Elfo', size: 'Médio', speed: 10.5, dark: 18,
    abil: { dex: 2, wis: 1 }, skills: ['perception'], weapons: ELFO_ARMAS, langs: ['Comum', 'Élfico'],
    traits: [['Sentidos Aguçados', 'Proficiência em Percepção.'], FEERICO, TRANSE,
      ['Pés Ligeiros', 'Deslocamento de 10,5 m.'],
      ['Máscara da Natureza', 'Pode tentar se esconder mesmo só levemente encoberto por folhagem, chuva, neve ou névoa.']],
  },
  {
    id: 'elfo-negro', name: 'Elfo Negro (Drow)', base: 'Elfo', size: 'Médio', speed: 9, dark: 36,
    abil: { dex: 2, cha: 1 }, skills: ['perception'], weapons: ['rapieira', 'espada curta', 'besta de mão'], langs: ['Comum', 'Élfico'],
    traits: [['Sentidos Aguçados', 'Proficiência em Percepção.'], FEERICO, TRANSE,
      ['Visão no Escuro Superior', 'Enxerga no escuro até 36 m.'],
      ['Sensibilidade à Luz Solar', 'Desvantagem em ataques e em testes de Percepção pela visão sob luz do sol.'],
      ['Magia Drow', 'Conhece o truque globos de luz. No 3º nível, fogo das fadas e, no 5º, escuridão, uma vez por descanso longo cada (Carisma).']],
  },
  {
    id: 'halfling-pes-leves', name: 'Halfling Pés Leves', base: 'Halfling', size: 'Pequeno', speed: 7.5, dark: 0,
    abil: { dex: 2, cha: 1 }, langs: ['Comum', 'Halfling'],
    traits: [...HALFLING, ['Furtividade Natural', 'Pode tentar se esconder atrás de uma criatura pelo menos um tamanho maior.']],
  },
  {
    id: 'halfling-robusto', name: 'Halfling Robusto', base: 'Halfling', size: 'Pequeno', speed: 7.5, dark: 0,
    abil: { dex: 2, con: 1 }, resist: ['veneno'], langs: ['Comum', 'Halfling'],
    traits: [...HALFLING, ['Resiliência dos Robustos', 'Vantagem nos testes de resistência contra veneno e resistência a dano de veneno.']],
  },
  {
    id: 'humano', name: 'Humano', base: 'Humano', size: 'Médio', speed: 9, dark: 0,
    abil: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }, langs: ['Comum', 'mais um à escolha'], traits: [],
  },
  {
    id: 'humano-variante', name: 'Humano (variante)', base: 'Humano', size: 'Médio', speed: 9, dark: 0,
    abil: {}, choose: { abil: 2, skills: 1 }, langs: ['Comum', 'mais um à escolha'],
    traits: [['Talento', 'Um talento à sua escolha (anote em Características e talentos).']],
  },
  {
    id: 'draconato', name: 'Draconato', base: 'Draconato', size: 'Médio', speed: 9, dark: 0,
    abil: { str: 2, cha: 1 }, choose: { dragon: true }, langs: ['Comum', 'Dracônico'],
    traits: [['Ancestral Dracônico', 'Define o tipo de dano do sopro e da resistência.']],
  },
  {
    id: 'gnomo-floresta', name: 'Gnomo da Floresta', base: 'Gnomo', size: 'Pequeno', speed: 7.5, dark: 18,
    abil: { int: 2, dex: 1 }, langs: ['Comum', 'Gnômico'],
    traits: [GNOMO, ['Ilusionista Nato', 'Conhece o truque ilusão menor (Inteligência).'],
      ['Falar com Bestas Pequenas', 'Comunica ideias simples a bestas Pequenas ou menores.']],
  },
  {
    id: 'gnomo-rochas', name: 'Gnomo das Rochas', base: 'Gnomo', size: 'Pequeno', speed: 7.5, dark: 18,
    abil: { int: 2, con: 1 }, tools: 'ferramentas de funileiro', langs: ['Comum', 'Gnômico'],
    traits: [GNOMO, ['Conhecimento de Artífice', 'Em testes de História sobre itens mágicos, alquímicos ou mecânicos, soma o dobro do bônus de proficiência.'],
      ['Engenhoqueiro', 'Com ferramentas de funileiro, monta pequenos mecanismos (brinquedo, isqueiro, caixinha de música).']],
  },
  {
    id: 'meio-elfo', name: 'Meio-Elfo', base: 'Meio-Elfo', size: 'Médio', speed: 9, dark: 18,
    abil: { cha: 2 }, choose: { abil: 2, abilExcept: ['cha'], skills: 2 }, langs: ['Comum', 'Élfico', 'mais um à escolha'],
    traits: [FEERICO, ['Versatilidade em Perícia', 'Proficiência em duas perícias à sua escolha.']],
  },
  {
    id: 'meio-orc', name: 'Meio-Orc', base: 'Meio-Orc', size: 'Médio', speed: 9, dark: 18,
    abil: { str: 2, con: 1 }, skills: ['intimidation'], langs: ['Comum', 'Orc'],
    traits: [['Ameaçador', 'Proficiência em Intimidação.'],
      ['Resistência Implacável', 'Ao cair a 0 PV sem morrer, fica com 1 PV. Uma vez por descanso longo.'],
      ['Ataques Selvagens', 'No acerto crítico com arma corpo a corpo, role mais um dado de dano da arma.']],
  },
  {
    id: 'tiefling', name: 'Tiefling', base: 'Tiefling', size: 'Médio', speed: 9, dark: 18,
    abil: { cha: 2, int: 1 }, resist: ['fogo'], langs: ['Comum', 'Infernal'],
    traits: [['Resistência Infernal', 'Resistência a dano de fogo.'],
      ['Legado Infernal', 'Conhece o truque taumaturgia. No 3º nível, repreensão infernal (2º círculo) e, no 5º, escuridão, uma vez por descanso longo cada (Carisma).']],
  },
];
export const raceById = (id) => RACES.find((r) => r.id === id) || null;

// Escolhas da raça (meio-elfo, humano variante, draconato), já conferidas
export function cleanChoice(race, choice) {
  const ch = race?.choose || {};
  const out = {};
  if (ch.abil) {
    const ok = Object.keys(ATTR_SHORT).filter((a) => !(ch.abilExcept || []).includes(a));
    out.abil = [...new Set((choice?.abil || []).filter((a) => ok.includes(a)))].slice(0, ch.abil);
  }
  if (ch.skills) out.skills = [...new Set((choice?.skills || []).filter((s) => SKILL_NAME[s]))].slice(0, ch.skills);
  if (ch.dragon) out.dragon = DRAGONS.some(([k]) => k === choice?.dragon) ? choice.dragon : 'vermelho';
  return out;
}

// O que a raça muda na ficha: atributos, perícias, deslocamento e PV por nível
export function raceGrants(race, choice) {
  if (!race) return { abil: {}, skills: [], speed: null, hpPerLevel: 0 };
  const c = cleanChoice(race, choice);
  const abil = { ...race.abil };
  for (const a of c.abil || []) abil[a] = (abil[a] || 0) + 1;
  return {
    abil,
    skills: [...new Set([...(race.skills || []), ...(c.skills || [])])],
    speed: fmtM(race.speed),
    hpPerLevel: race.hpPerLevel || 0,
  };
}

// Tudo o que a raça dá, para mostrar na ficha
export function raceSummary(race, choice) {
  if (!race) return null;
  const c = cleanChoice(race, choice);
  const g = raceGrants(race, choice);
  const dragon = race.choose?.dragon ? DRAGONS.find(([k]) => k === c.dragon) : null;
  const resist = [...(race.resist || []), ...(dragon ? [dragon[2]] : [])];
  const traits = [...race.traits];
  if (dragon) {
    traits.push(['Arma de Sopro', `${SHAPE[dragon[3]]} de ${dragon[2]}; resistência de ${ATTR_SHORT[dragon[4]]} (CD 8 + CON + proficiência) para metade. Uma vez por descanso curto.`]);
    traits.push(['Resistência a Dano', `Resistência a dano de ${dragon[2]}.`]);
  }
  return {
    name: race.name,
    abil: Object.entries(g.abil).map(([k, v]) => `${ATTR_SHORT[k]} +${v}`).join(', '),
    size: race.size, speed: g.speed, dark: race.dark ? fmtM(race.dark) : '',
    resist, skills: g.skills.map((s) => SKILL_NAME[s]), weapons: race.weapons || [], armor: race.armor || [],
    tools: race.tools || '', langs: race.langs || [], traits,
  };
}

// ------------------------------------------------------------------ classes do personagem
const CLASS_KEYS = ['barbaro', 'bardo', 'bruxo', 'clerigo', 'druida', 'feiticeiro', 'guerreiro', 'ladino', 'mago', 'monge', 'paladino', 'patrulheiro', 'artifice'];
const CLASS_ALIAS = {
  barbarian: 'barbaro', bard: 'bardo', warlock: 'bruxo', cleric: 'clerigo', druid: 'druida', sorcerer: 'feiticeiro',
  fighter: 'guerreiro', rogue: 'ladino', wizard: 'mago', monk: 'monge', paladin: 'paladino', ranger: 'patrulheiro', artificer: 'artifice',
};
export function classKeyOf(text) {
  for (const w of norm(text).split(/[^a-z]+/)) {
    if (CLASS_KEYS.includes(w)) return w;
    if (CLASS_ALIAS[w]) return CLASS_ALIAS[w];
  }
  return null;
}
// { guerreiro: 5, ladino: 2 }
export function classLevels(c) {
  const out = {};
  const list = Array.isArray(c?.classes) && c.classes.length ? c.classes : [{ name: c?.class, level: c?.level }];
  for (const k of list) {
    const key = classKeyOf(k.name);
    if (key) out[key] = (out[key] || 0) + (Number(k.level) || 1);
  }
  return out;
}

// ------------------------------------------------------------------ recursos (usos por descanso)
// max: número de usos (null = ilimitado); pool: um total de pontos (Cura pelas Mãos); reset: 'short' | 'long'
export function resourcesFor(c) {
  const L = classLevels(c);
  const lv = Number(c?.level) || 1;
  const prof = profOf(lv);
  const m = (a) => mod(c?.attrs?.[a]);
  const out = [];
  const add = (r) => out.push(r);
  if (L.barbaro) {
    const n = L.barbaro >= 20 ? null : byLevel(L.barbaro, [[1, 2], [3, 3], [6, 4], [12, 5], [17, 6]]);
    add({ id: 'furia', name: 'Fúria', max: n, reset: 'long', src: 'Bárbaro',
      info: `+${byLevel(L.barbaro, [[1, 2], [9, 3], [16, 4]])} no dano corpo a corpo com Força; vantagem em testes e resistências de Força; resistência a dano de concussão, cortante e perfurante. Dura 1 minuto.` });
  }
  if (L.bardo) {
    const die = byLevel(L.bardo, [[1, 6], [5, 8], [10, 10], [15, 12]]);
    add({ id: 'inspiracao', name: 'Inspiração de Bardo', max: Math.max(1, m('cha')), reset: L.bardo >= 5 ? 'short' : 'long', src: 'Bardo', die: `d${die}`,
      info: `Um aliado que ouve você ganha um d${die} para somar a um teste, ataque ou resistência nos próximos 10 minutos.` });
  }
  if (L.clerigo >= 2) {
    add({ id: 'canalizar', name: 'Canalizar Divindade', max: byLevel(L.clerigo, [[2, 1], [6, 2], [18, 3]]), reset: 'short', src: 'Clérigo',
      info: 'Expulsar Mortos-Vivos ou o efeito do seu domínio.' });
  }
  if (L.druida >= 2) {
    add({ id: 'forma', name: 'Forma Selvagem', max: L.druida >= 20 ? null : 2, reset: 'short', src: 'Druida',
      info: `Vira uma besta que já viu (ND até ${L.druida >= 8 ? '1' : L.druida >= 4 ? '1/2, sem voo' : '1/4, sem voo nem natação'}) por até ${Math.max(1, Math.floor(L.druida / 2))} hora(s).` });
  }
  if (L.feiticeiro >= 2) {
    add({ id: 'feiticaria', name: 'Pontos de Feitiçaria', max: L.feiticeiro, reset: 'long', src: 'Feiticeiro', pool: true,
      info: 'Gaste em Metamagia ou troque por espaços de magia (Fonte de Magia).' });
  }
  if (L.guerreiro) {
    add({ id: 'folego', name: 'Retomar o Fôlego', max: 1, reset: 'short', src: 'Guerreiro', info: `Ação bônus: recupera 1d10+${L.guerreiro} PV.` });
    if (L.guerreiro >= 2) add({ id: 'surto', name: 'Surto de Ação', max: L.guerreiro >= 17 ? 2 : 1, reset: 'short', src: 'Guerreiro', info: 'Uma ação a mais no seu turno.' });
    if (L.guerreiro >= 9) add({ id: 'indomavel', name: 'Indomável', max: byLevel(L.guerreiro, [[9, 1], [13, 2], [17, 3]]), reset: 'long', src: 'Guerreiro', info: 'Rola de novo um teste de resistência que falhou.' });
  }
  if (L.monge >= 2) {
    add({ id: 'ki', name: 'Pontos de Ki', max: L.monge, reset: 'short', src: 'Monge', pool: true,
      info: `CD de ki: ${8 + prof + m('wis')}. Rajada de Golpes, Defesa Paciente, Passo do Vento${L.monge >= 5 ? ', Ataque Atordoante' : ''}.` });
  }
  if (L.paladino) {
    add({ id: 'sentido', name: 'Sentido Divino', max: 1 + Math.max(0, m('cha')), reset: 'long', src: 'Paladino', info: 'Sente celestiais, corruptores e mortos-vivos a até 18 m.' });
    add({ id: 'maos', name: 'Cura pelas Mãos', max: 5 * L.paladino, reset: 'long', src: 'Paladino', pool: true,
      info: 'Ação: toca uma criatura e cura quantos pontos quiser da reserva (5 pontos curam uma doença ou veneno).' });
    if (L.paladino >= 3) add({ id: 'canalizar-pal', name: 'Canalizar Divindade', max: 1, reset: 'short', src: 'Paladino', info: 'Efeito do seu juramento sagrado.' });
  }
  if (L.mago) add({ id: 'recuperacao', name: 'Recuperação Arcana', max: 1, reset: 'long', src: 'Mago',
    info: `Num descanso curto, recupera espaços de magia que somem até ${Math.ceil(L.mago / 2)} círculos (nenhum de 6º ou maior).` });
  if (L.bruxo >= 11) {
    for (const [lvReq, circ] of [[11, 6], [13, 7], [15, 8], [17, 9]]) {
      if (L.bruxo >= lvReq) add({ id: `arcana${circ}`, name: `Arcana Mística (${circ}º)`, max: 1, reset: 'long', src: 'Bruxo', info: `Conjura sua magia de ${circ}º círculo sem gastar espaço.` });
    }
  }
  if (L.artifice >= 7) add({ id: 'genialidade', name: 'Lampejo de Genialidade', max: Math.max(1, m('int')), reset: 'long', src: 'Artífice', info: `Reação: +${Math.max(1, m('int'))} num teste de habilidade ou resistência de alguém a até 9 m.` });

  const race = raceById(c?.raceId);
  if (race?.id === 'draconato') add({ id: 'sopro', name: 'Arma de Sopro', max: 1, reset: 'short', src: 'Draconato', info: 'Veja em Ações no turno.' });
  if (race?.id === 'meio-orc') add({ id: 'implacavel', name: 'Resistência Implacável', max: 1, reset: 'long', src: 'Meio-Orc', info: 'Ao cair a 0 PV sem morrer, fica com 1 PV.' });
  if (race?.id === 'tiefling') {
    if (lv >= 3) add({ id: 'repreensao', name: 'Repreensão Infernal', max: 1, reset: 'long', src: 'Tiefling', info: 'Reação ao sofrer dano: 3d10 de fogo (resistência de DES para metade).' });
    if (lv >= 5) add({ id: 'escuridao', name: 'Escuridão', max: 1, reset: 'long', src: 'Tiefling', info: 'Conjura escuridão sem gastar espaço.' });
  }
  if (race?.id === 'elfo-negro') {
    if (lv >= 3) add({ id: 'fogo-fadas', name: 'Fogo das Fadas', max: 1, reset: 'long', src: 'Drow', info: 'Conjura fogo das fadas sem gastar espaço.' });
    if (lv >= 5) add({ id: 'escuridao', name: 'Escuridão', max: 1, reset: 'long', src: 'Drow', info: 'Conjura escuridão sem gastar espaço.' });
  }
  return out;
}

// ------------------------------------------------------------------ ações no turno
// kind: action | bonus | reaction | free (sem custo de ação, como Surto de Ação e Golpe Furtivo)
// res/cost: recurso gasto; roll: fórmula para rolar; skill: perícia para rolar; heal: o resultado cura
export const BASIC_ACTIONS = [
  { id: 'atacar', kind: 'action', name: 'Atacar', text: 'Um ataque com arma ou desarmado.' },
  { id: 'magia', kind: 'action', name: 'Conjurar Magia', text: 'Uma magia de 1 ação.' },
  { id: 'disparada', kind: 'action', name: 'Disparada', text: 'Ganha deslocamento extra igual ao seu deslocamento neste turno.' },
  { id: 'desengajar', kind: 'action', name: 'Desengajar', text: 'Seu movimento não provoca ataques de oportunidade até o fim do turno.' },
  { id: 'esquivar', kind: 'action', name: 'Esquivar', text: 'Até o seu próximo turno, ataques contra você têm desvantagem e você tem vantagem em resistências de Destreza.' },
  { id: 'ajudar', kind: 'action', name: 'Ajudar', text: 'Um aliado ganha vantagem no próximo teste ou ataque contra uma criatura perto de você.' },
  { id: 'esconder', kind: 'action', name: 'Esconder', text: 'Teste de Destreza (Furtividade).', skill: 'stealth' },
  { id: 'preparar', kind: 'action', name: 'Preparar', text: 'Escolhe um gatilho e uma ação; quando acontecer, usa a reação para agir.' },
  { id: 'procurar', kind: 'action', name: 'Procurar', text: 'Teste de Sabedoria (Percepção) ou Inteligência (Investigação).', skill: 'perception' },
  { id: 'objeto', kind: 'action', name: 'Usar Objeto', text: 'Usa um objeto que precisa de uma ação (poção, alavanca…).' },
  { id: 'segunda', kind: 'bonus', name: 'Segunda arma', text: 'Depois de atacar com uma arma leve, ataca com outra arma leve na outra mão (sem somar o modificador ao dano, se positivo).' },
  { id: 'oportunidade', kind: 'reaction', name: 'Ataque de Oportunidade', text: 'Um ataque corpo a corpo quando uma criatura que você vê sai do seu alcance.' },
];

export function attacksPerAction(c) {
  const L = classLevels(c);
  if (L.guerreiro >= 20) return 4;
  if (L.guerreiro >= 11) return 3;
  if (L.guerreiro >= 5 || L.barbaro >= 5 || L.monge >= 5 || L.paladino >= 5 || L.patrulheiro >= 5) return 2;
  return 1;
}

export function classActions(c) {
  const L = classLevels(c);
  const lv = Number(c?.level) || 1;
  const prof = profOf(lv);
  const m = (a) => mod(c?.attrs?.[a]);
  const out = [];
  const add = (a) => out.push(a);
  if (L.barbaro) {
    add({ id: 'furia', kind: 'bonus', name: 'Fúria', res: 'furia', src: 'Bárbaro', text: 'Entra em fúria por 1 minuto.' });
    if (L.barbaro >= 2) add({ id: 'descuidado', kind: 'free', name: 'Ataque Descuidado', src: 'Bárbaro', text: 'No primeiro ataque do turno: vantagem nos ataques corpo a corpo com Força, mas ataques contra você também têm vantagem até seu próximo turno.' });
  }
  if (L.bardo) {
    const die = byLevel(L.bardo, [[1, 6], [5, 8], [10, 10], [15, 12]]);
    add({ id: 'inspiracao', kind: 'bonus', name: 'Inspiração de Bardo', res: 'inspiracao', src: 'Bardo', text: `Dá um d${die} de inspiração a um aliado.` });
  }
  if (L.clerigo >= 2) add({ id: 'expulsar', kind: 'action', name: 'Expulsar Mortos-Vivos', res: 'canalizar', src: 'Clérigo', text: `Mortos-vivos a até 9 m fazem resistência de Sabedoria (CD ${8 + prof + m('wis')}) ou fogem por 1 minuto.` });
  if (L.druida >= 2) add({ id: 'forma', kind: L.druida >= 2 ? 'action' : 'action', name: 'Forma Selvagem', res: 'forma', src: 'Druida', text: 'Assume a forma de uma besta.' });
  if (L.feiticeiro >= 2) add({ id: 'fonte', kind: 'bonus', name: 'Fonte de Magia', src: 'Feiticeiro', text: 'Troca pontos de feitiçaria por um espaço de magia (ou o contrário, sem gastar ação).' });
  if (L.guerreiro) {
    add({ id: 'folego', kind: 'bonus', name: 'Retomar o Fôlego', res: 'folego', src: 'Guerreiro', roll: `1d10+${L.guerreiro}`, heal: true, text: `Recupera 1d10+${L.guerreiro} PV.` });
    if (L.guerreiro >= 2) add({ id: 'surto', kind: 'free', name: 'Surto de Ação', res: 'surto', src: 'Guerreiro', text: 'Ganha uma ação a mais neste turno.' });
  }
  if (L.ladino) {
    const n = Math.ceil(L.ladino / 2);
    add({ id: 'furtivo', kind: 'free', name: 'Ataque Furtivo', src: 'Ladino', roll: `${n}d6`, text: `Uma vez por turno, +${n}d6 de dano num acerto com vantagem (ou com um aliado ao lado do alvo), usando arma de acuidade ou à distância.` });
    if (L.ladino >= 2) add({ id: 'ardilosa', kind: 'bonus', name: 'Ação Ardilosa', src: 'Ladino', text: 'Disparada, Desengajar ou Esconder como ação bônus.' });
    if (L.ladino >= 5) add({ id: 'esquiva', kind: 'reaction', name: 'Esquiva Sobrenatural', src: 'Ladino', text: 'Quando um atacante que você vê acerta, o dano cai pela metade.' });
  }
  if (L.monge) {
    const die = byLevel(L.monge, [[1, 4], [5, 6], [11, 8], [17, 10]]);
    const bonus = Math.max(m('str'), m('dex'));
    add({ id: 'artes', kind: 'bonus', name: 'Artes Marciais', src: 'Monge', roll: `1d${die}${bonus ? (bonus > 0 ? '+' : '') + bonus : ''}`, text: `Depois de atacar com arma de monge ou desarmado, um golpe desarmado (1d${die}).` });
    if (L.monge >= 2) {
      add({ id: 'rajada', kind: 'bonus', name: 'Rajada de Golpes', res: 'ki', cost: 1, src: 'Monge', text: 'Depois de Atacar, dois golpes desarmados.' });
      add({ id: 'paciente', kind: 'bonus', name: 'Defesa Paciente', res: 'ki', cost: 1, src: 'Monge', text: 'Esquivar como ação bônus.' });
      add({ id: 'vento', kind: 'bonus', name: 'Passo do Vento', res: 'ki', cost: 1, src: 'Monge', text: 'Disparada ou Desengajar como ação bônus; o salto dobra.' });
    }
    if (L.monge >= 3) add({ id: 'defletir', kind: 'reaction', name: 'Defletir Projéteis', src: 'Monge', roll: `1d10+${m('dex') + L.monge}`, text: `Reduz o dano de um ataque à distância em 1d10+${m('dex') + L.monge}; se zerar, pode devolver o projétil (1 ki).` });
    if (L.monge >= 4) add({ id: 'queda', kind: 'reaction', name: 'Queda Lenta', src: 'Monge', text: `Reduz o dano de queda em ${5 * L.monge}.` });
    if (L.monge >= 5) add({ id: 'atordoante', kind: 'free', name: 'Ataque Atordoante', res: 'ki', cost: 1, src: 'Monge', text: `Ao acertar um golpe corpo a corpo: resistência de Constituição (CD ${8 + prof + m('wis')}) ou fica atordoado até o fim do seu próximo turno.` });
  }
  if (L.paladino) {
    add({ id: 'sentido', kind: 'action', name: 'Sentido Divino', res: 'sentido', src: 'Paladino', text: 'Sente celestiais, corruptores e mortos-vivos a até 18 m até o fim do próximo turno.' });
    add({ id: 'maos', kind: 'action', name: 'Cura pelas Mãos', src: 'Paladino', pool: 'maos', text: 'Cura pontos da reserva com um toque.' });
    if (L.paladino >= 2) add({ id: 'destruicao', kind: 'free', name: 'Destruição Divina', src: 'Paladino', roll: '2d8', text: 'Ao acertar com arma corpo a corpo, gasta um espaço de magia: +2d8 radiante (+1d8 por círculo acima do 1º, +1d8 contra mortos-vivos e corruptores; máximo 5d8).' });
    if (L.paladino >= 3) add({ id: 'canalizar-pal', kind: 'action', name: 'Canalizar Divindade', res: 'canalizar-pal', src: 'Paladino', text: 'O efeito do seu juramento.' });
  }
  const race = raceById(c?.raceId);
  if (race?.id === 'draconato') {
    const d = DRAGONS.find(([k]) => k === c?.raceChoice?.dragon) || DRAGONS[9];
    const n = byLevel(lv, [[1, 2], [6, 3], [11, 4], [16, 5]]);
    add({ id: 'sopro', kind: 'action', name: 'Arma de Sopro', res: 'sopro', src: 'Draconato', roll: `${n}d6`, dmgType: d[2],
      text: `${SHAPE[d[3]]}: ${n}d6 de ${d[2]}; resistência de ${ATTR_SHORT[d[4]]} CD ${8 + m('con') + prof} para metade.` });
  }
  if (race?.id === 'meio-orc') add({ id: 'implacavel', kind: 'free', name: 'Resistência Implacável', res: 'implacavel', src: 'Meio-Orc', text: 'Ao cair a 0 PV sem morrer, fica com 1 PV.' });
  if (race?.id === 'tiefling') {
    if (lv >= 3) add({ id: 'repreensao', kind: 'reaction', name: 'Repreensão Infernal', res: 'repreensao', src: 'Tiefling', roll: '3d10', dmgType: 'fogo', text: `Ao sofrer dano: 3d10 de fogo em quem causou; resistência de DES CD ${8 + prof + m('cha')} para metade.` });
    if (lv >= 5) add({ id: 'escuridao', kind: 'action', name: 'Escuridão', res: 'escuridao', src: 'Tiefling', text: 'Esfera de escuridão mágica de 4,5 m (concentração, 10 min).' });
  }
  if (race?.id === 'elfo-negro') {
    if (lv >= 3) add({ id: 'fogo-fadas', kind: 'action', name: 'Fogo das Fadas', res: 'fogo-fadas', src: 'Drow', text: `Cubo de 6 m; resistência de DES CD ${8 + prof + m('cha')} ou fica iluminado (ataques contra têm vantagem).` });
    if (lv >= 5) add({ id: 'escuridao', kind: 'action', name: 'Escuridão', res: 'escuridao', src: 'Drow', text: 'Esfera de escuridão mágica de 4,5 m (concentração, 10 min).' });
  }
  return out;
}

// Reinicia os usos que voltam com o descanso: 'short' zera os de descanso curto; 'long', todos
export function restResources(c, kind) {
  const used = { ...(c?.resUsed || {}) };
  for (const r of resourcesFor(c)) if (kind === 'long' || r.reset === 'short') delete used[r.id];
  const custom = (c?.customRes || []).map((r) => (kind === 'long' || r.reset === 'short' ? { ...r, used: 0 } : r));
  return { resUsed: used, customRes: custom };
}

// ------------------------------------------------------------------ efeitos de ataques e magias (v6.8)
// O que cada magia de combate faz, para o mapa e as regras: ataque de magia, teste de resistência, dano
// automático ou cura. dmg/heal: dado no círculo base; up: o que soma por círculo acima; cantrip: o dado cresce
// nos níveis 5, 11 e 17; area: forma e tamanho (m) a partir do ponto escolhido (cone e linha saem do conjurador).
const SPELL_DEF = {
  'fire-bolt': { kind: 'attack', dmg: '1d10', type: 'fogo', cantrip: true, fx: 'bolt' },
  'ray-of-frost': { kind: 'attack', dmg: '1d8', type: 'frio', cantrip: true, fx: 'bolt' },
  'shocking-grasp': { kind: 'attack', melee: true, dmg: '1d8', type: 'elétrico', cantrip: true, fx: 'melee' },
  'chill-touch': { kind: 'attack', dmg: '1d8', type: 'necrótico', cantrip: true, fx: 'bolt' },
  'produce-flame': { kind: 'attack', dmg: '1d8', type: 'fogo', cantrip: true, fx: 'bolt' },
  'eldritch-blast': { kind: 'attack', dmg: '1d10', type: 'energia', beams: true, fx: 'beam' },
  'sacred-flame': { kind: 'save', save: 'dex', dmg: '1d8', type: 'radiante', cantrip: true, fx: 'pillar' },
  'acid-splash': { kind: 'save', save: 'dex', dmg: '1d6', type: 'ácido', cantrip: true, targets: 2, fx: 'bolt' },
  'poison-spray': { kind: 'save', save: 'con', dmg: '1d12', type: 'veneno', cantrip: true, fx: 'bolt' },
  'vicious-mockery': { kind: 'save', save: 'wis', dmg: '1d4', type: 'psíquico', cantrip: true, fx: 'pillar' },
  'magic-missile': { kind: 'auto', dmg: '1d4+1', type: 'energia', rays: 3, upRays: 1, fx: 'missile' },
  'burning-hands': { kind: 'save', save: 'dex', half: true, dmg: '3d6', up: '1d6', type: 'fogo', area: { shape: 'cone', size: 4.5 }, fx: 'cone' },
  'thunderwave': { kind: 'save', save: 'con', half: true, dmg: '2d8', up: '1d8', type: 'trovejante', area: { shape: 'cube', size: 4.5 }, fx: 'burst' },
  'guiding-bolt': { kind: 'attack', dmg: '4d6', up: '1d6', type: 'radiante', fx: 'bolt' },
  'inflict-wounds': { kind: 'attack', melee: true, dmg: '3d10', up: '1d10', type: 'necrótico', fx: 'melee' },
  'hellish-rebuke': { kind: 'save', save: 'dex', half: true, dmg: '2d10', up: '1d10', type: 'fogo', fx: 'pillar' },
  'cure-wounds': { kind: 'heal', heal: '1d8', up: '1d8', fx: 'heal' },
  'healing-word': { kind: 'heal', heal: '1d4', up: '1d4', fx: 'heal' },
  'scorching-ray': { kind: 'attack', dmg: '2d6', type: 'fogo', rays: 3, upRays: 1, fx: 'bolt' },
  'shatter': { kind: 'save', save: 'con', half: true, dmg: '3d8', up: '1d8', type: 'trovejante', area: { shape: 'sphere', size: 3 }, fx: 'burst' },
  'acid-arrow': { kind: 'attack', dmg: '4d4', up: '1d4', type: 'ácido', fx: 'bolt' },
  'moonbeam': { kind: 'save', save: 'con', half: true, dmg: '2d10', up: '1d10', type: 'radiante', area: { shape: 'cylinder', size: 1.5 }, fx: 'pillar' },
  'spiritual-weapon': { kind: 'attack', melee: true, dmg: '1d8', upEvery: 2, up: '1d8', type: 'energia', addMod: true, fx: 'melee' },
  'flaming-sphere': { kind: 'save', save: 'dex', half: true, dmg: '2d6', up: '1d6', type: 'fogo', area: { shape: 'sphere', size: 1.5 }, fx: 'burst' },
  'prayer-of-healing': { kind: 'heal', heal: '2d8', up: '1d8', targets: 6, fx: 'heal' },
  'fireball': { kind: 'save', save: 'dex', half: true, dmg: '8d6', up: '1d6', type: 'fogo', area: { shape: 'sphere', size: 6 }, fx: 'burst' },
  'lightning-bolt': { kind: 'save', save: 'dex', half: true, dmg: '8d6', up: '1d6', type: 'elétrico', area: { shape: 'line', size: 30, width: 1.5 }, fx: 'line' },
  'call-lightning': { kind: 'save', save: 'dex', half: true, dmg: '3d10', up: '1d10', type: 'elétrico', area: { shape: 'cylinder', size: 1.5 }, fx: 'pillar' },
  'spirit-guardians': { kind: 'save', save: 'wis', half: true, dmg: '3d8', up: '1d8', type: 'radiante', area: { shape: 'sphere', size: 4.5 }, fx: 'burst' },
  'vampiric-touch': { kind: 'attack', melee: true, dmg: '3d6', up: '1d6', type: 'necrótico', fx: 'melee' },
  'mass-healing-word': { kind: 'heal', heal: '1d4', up: '1d4', targets: 6, fx: 'heal' },
  'ice-storm': { kind: 'save', save: 'dex', half: true, dmg: '2d8+4d6', up: '1d8', type: 'concussão e frio', area: { shape: 'cylinder', size: 6 }, fx: 'burst' },
  'blight': { kind: 'save', save: 'con', half: true, dmg: '8d8', up: '1d8', type: 'necrótico', fx: 'pillar' },
  'cone-of-cold': { kind: 'save', save: 'con', half: true, dmg: '8d8', up: '1d8', type: 'frio', area: { shape: 'cone', size: 18 }, fx: 'cone' },
  'flame-strike': { kind: 'save', save: 'dex', half: true, dmg: '8d6', up: '1d6', type: 'fogo e radiante', area: { shape: 'cylinder', size: 3 }, fx: 'pillar' },
  'mass-cure-wounds': { kind: 'heal', heal: '3d8', up: '1d8', targets: 6, fx: 'heal' },
  'chain-lightning': { kind: 'save', save: 'dex', half: true, dmg: '10d8', type: 'elétrico', targets: 4, upTargets: 1, fx: 'beam' },
  'disintegrate': { kind: 'save', save: 'dex', dmg: '10d6+40', up: '3d6', type: 'energia', fx: 'beam' },
  'harm': { kind: 'save', save: 'con', half: true, dmg: '14d6', type: 'necrótico', fx: 'pillar' },
  'heal': { kind: 'heal', heal: '70', up: '10', noMod: true, fx: 'heal' },
  'circle-of-death': { kind: 'save', save: 'con', half: true, dmg: '8d6', up: '2d6', type: 'necrótico', area: { shape: 'sphere', size: 18 }, fx: 'burst' },
  'finger-of-death': { kind: 'save', save: 'con', half: true, dmg: '7d8+30', type: 'necrótico', fx: 'beam' },
  'sunburst': { kind: 'save', save: 'con', half: true, dmg: '12d6', type: 'radiante', area: { shape: 'sphere', size: 18 }, fx: 'burst' },
  'meteor-swarm': { kind: 'save', save: 'dex', half: true, dmg: '20d6+20d6', type: 'fogo e concussão', area: { shape: 'sphere', size: 12 }, fx: 'burst' },
};
export const spellHasFx = (id) => !!SPELL_DEF[id];

const CAST_ATTR = { bardo: 'cha', bruxo: 'cha', clerigo: 'wis', druida: 'wis', feiticeiro: 'cha', mago: 'int', paladino: 'cha', patrulheiro: 'wis', artifice: 'int' };
// Atributo, CD e bônus de ataque de magia do personagem (a primeira classe conjuradora; senão, Carisma)
export function spellStats(c) {
  const key = Object.keys(classLevels(c)).find((k) => CAST_ATTR[k]);
  const attr = key ? CAST_ATTR[key] : 'cha';
  const prof = profOf(c?.level);
  const m = mod(c?.attrs?.[attr]);
  return { attr, mod: m, dc: 8 + prof + m, atk: prof + m };
}

// Soma dados ("2d6" + "1d6" vezes n). Só mexe no primeiro termo de dados quando o tipo bate.
function addDice(formula, extra, times) {
  if (!extra || times <= 0) return formula;
  const m = /^(\d+)d(\d+)$/.exec(extra);
  const f = /^(\d+)d(\d+)(.*)$/.exec(formula);
  if (m && f && m[2] === f[2]) return `${Number(f[1]) + Number(m[1]) * times}d${f[2]}${f[3]}`;
  if (/^\d+$/.test(extra)) return `${formula}+${Number(extra) * times}`;
  return `${formula}+${Number(m?.[1] || 1) * times}d${m?.[2] || 6}`;
}
const scaleCantrip = (formula, lv) => {
  const n = lv >= 17 ? 4 : lv >= 11 ? 3 : lv >= 5 ? 2 : 1;
  return formula.replace(/^(\d+)d/, (_, a) => `${Number(a) * n}d`);
};

// O plano de uma magia lançada por este personagem neste círculo: o que rolar, contra o quê e onde
export function spellPlan(c, id, slot, base) {
  const d = SPELL_DEF[id];
  if (!d) return null;
  const st = spellStats(c);
  const lv = Number(c?.level) || 1;
  const baseLv = Number(base) || 0;
  const s = Math.max(baseLv, Number(slot) || baseLv);
  const above = d.upEvery ? Math.floor((s - baseLv) / d.upEvery) : s - baseLv;
  let formula = d.kind === 'heal' ? d.heal : d.dmg;
  if (d.cantrip) formula = scaleCantrip(formula, lv);
  formula = addDice(formula, d.up, above);
  if ((d.kind === 'heal' && !d.noMod) || d.addMod) formula += st.mod ? (st.mod > 0 ? `+${st.mod}` : `${st.mod}`) : '';
  const rays = d.beams ? (lv >= 17 ? 4 : lv >= 11 ? 3 : lv >= 5 ? 2 : 1) : d.rays ? d.rays + (d.upRays || 0) * above : 0;
  return {
    id, kind: d.kind, melee: !!d.melee, formula, type: d.type || '', save: d.save || null, half: !!d.half,
    area: d.area || null, rays, targets: rays || (d.targets || 1) + (d.upTargets || 0) * above,
    fx: d.fx, dc: st.dc, atk: st.atk, slot: s,
  };
}

// A Arma de Sopro do draconato como efeito (mesmo formato do plano de magia)
export function breathPlan(c) {
  if (c?.raceId !== 'draconato') return null;
  const dr = DRAGONS.find(([k]) => k === c?.raceChoice?.dragon) || DRAGONS[9];
  const lv = Number(c?.level) || 1;
  const n = byLevel(lv, [[1, 2], [6, 3], [11, 4], [16, 5]]);
  return {
    id: 'sopro', kind: 'save', formula: `${n}d6`, type: dr[2], save: dr[4], half: true,
    area: dr[3] === 'cone' ? { shape: 'cone', size: 4.5 } : { shape: 'line', size: 9, width: 1.5 },
    targets: 1, rays: 0, fx: dr[3] === 'cone' ? 'cone' : 'line', dc: 8 + mod(c?.attrs?.con) + profOf(lv), slot: 0,
  };
}

// Dentro da área? origin = centro do conjurador; point = ponto escolhido; p = centro da criatura; reach = raio dela.
// Medidas em pixels do mapa (grid = pixels de um quadrado de 1,5 m).
export function inArea(area, origin, point, p, reach, grid) {
  const px = (m) => (m / 1.5) * grid;
  const L = px(area.size);
  if (area.shape === 'sphere' || area.shape === 'cylinder') return Math.hypot(p.x - point.x, p.y - point.y) <= L + reach * 0.6;
  if (area.shape === 'cube') return Math.abs(p.x - point.x) <= L / 2 + reach * 0.6 && Math.abs(p.y - point.y) <= L / 2 + reach * 0.6;
  const dx = point.x - origin.x, dy = point.y - origin.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const vx = p.x - origin.x, vy = p.y - origin.y;
  const along = vx * ux + vy * uy;
  const across = Math.abs(vx * uy - vy * ux);
  if (along <= 0 || along > L + reach * 0.6) return false;
  if (area.shape === 'line') return across <= px(area.width || 1.5) / 2 + reach * 0.6;
  // cone: a largura em cada ponto é igual à distância até a origem (meia-abertura de ~26,6°)
  return across <= along / 2 + reach * 0.6;
}
