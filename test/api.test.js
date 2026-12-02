// Teste rápido do servidor: sobe uma mesa temporária e confere permissões e segredos.
// Rode com: npm test
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.TABULA_DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'tabula-test-'));
process.env.PORT = '3999';
process.env.TABULA_NO_UPDATE_CHECK = '1';
// Groq de mentira (o teste não fala com a internet): responde o chat e a transcrição; o primeiro pedido dá 429
process.env.TABULA_GROQ_URL = 'http://localhost:3998';
const groqLog = [];
require('http').createServer((req, res) => {
  let body = [];
  req.on('data', (c) => body.push(c));
  req.on('end', () => {
    body = Buffer.concat(body);
    groqLog.push({ url: req.url, auth: req.headers.authorization, size: body.length, text: body.toString('utf8').slice(0, 20000) });
    if (groqLog.length === 1) { res.writeHead(429, { 'retry-after': '1' }); return res.end('{}'); }
    if (req.headers.authorization !== 'Bearer gsk_teste_1234567890abcdefghij') { res.writeHead(401); return res.end('{"error":{"message":"bad key"}}'); }
    res.writeHead(200, { 'content-type': 'application/json' });
    if (req.url.endsWith('/audio/transcriptions')) return res.end(JSON.stringify({ text: 'O ogro avança. Eu ataco com o machado!', duration: 12.5, segments: [{ start: 0, end: 4, text: 'O ogro avança.' }, { start: 4, end: 7, text: 'Eu ataco com o machado!' }] }));
    const j = JSON.parse(body.toString('utf8'));
    const ask = j.messages[1].content;
    const reply = /Reescreva como diálogo/.test(ask) ? 'Mestre: O ogro avança.\nPatrique: Eu ataco com o machado!' : '## RESUMO\n**O grupo** enfrentou um ogro.\n- Tharkino atacou com o machado.';
    res.end(JSON.stringify({ choices: [{ message: { content: reply } }] }));
  });
}).listen(3998);
const { io } = require('socket.io-client');
const { server } = require('../server');

const URL = 'http://localhost:3999';
const post = async (p, body, token) => {
  const r = await fetch(URL + p, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { 'x-token': token } : {}) }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
const connect = (token) => new Promise((resolve, reject) => {
  const s = io(URL, { auth: { token }, transports: ['websocket'] });
  s.once('state', (st) => { s.last = st; resolve(s); });
  s.on('state', (st) => { s.last = st; });
  s.once('connect_error', reject);
});
const call = (s, ev, p = {}) => new Promise((r) => s.emit(ev, p, r));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  let ok = 0;
  const check = (cond, msg) => { assert.ok(cond, msg); ok++; console.log('  ✓', msg); };

  await new Promise((r) => server.once('listening', r));
  const setup = await post('/api/setup', { name: 'Lucas', password: 'mestre123' });
  check(setup.status === 200 && setup.body.token, 'mestre cria a mesa');
  check((await post('/api/setup', { name: 'X', password: 'xxxx' })).status === 403, 'não dá pra configurar a mesa duas vezes');

  const gm = await connect(setup.body.token);
  check(gm.last.me.role === 'gm', 'mestre conectado em tempo real');

  const pat = await call(gm, 'user:create', { name: 'Patrique', password: 'tharkino', role: 'player' });
  const and = await call(gm, 'user:create', { name: 'Andrei', password: 'bao123', role: 'player' });
  check(pat.ok && and.ok, 'mestre cria usuários dos jogadores');
  const cT = await call(gm, 'character:create', { name: 'Tharkino', ownerId: pat.id });
  const cB = await call(gm, 'character:create', { name: 'Bao, O Errante', ownerId: and.id });
  const sc = await call(gm, 'scene:create', { name: 'Torre', img: '' });
  const tT = await call(gm, 'token:create', { sceneId: sc.id, characterId: cT.id, x: 0, y: 0 });
  const tB = await call(gm, 'token:create', { sceneId: sc.id, characterId: cB.id, x: 70, y: 0 });
  const tG = await call(gm, 'token:create', { sceneId: sc.id, name: 'Goblin', hp: 7, x: 140, y: 0, hidden: true });
  check(tT.ok && tB.ok && tG.ok, 'mestre cria cena e tokens');

  check((await post('/api/login', { userId: pat.id, password: 'errada' })).status === 401, 'senha errada é recusada');
  const lp = await post('/api/login', { userId: pat.id, password: 'tharkino' });
  const p = await connect(lp.body.token);
  check(p.last.me.name === 'Patrique' && p.last.me.role === 'player', 'jogador entra com a senha');

  check((await call(p, 'token:move', { sceneId: sc.id, id: tT.id, x: 210, y: 70 })).ok, 'jogador move o próprio token');
  const r2 = await call(p, 'token:move', { sceneId: sc.id, id: tB.id, x: 999, y: 999 });
  check(!r2.ok && /próprio/.test(r2.error), 'jogador NÃO move token de outro jogador');
  check(!(await call(p, 'token:move', { sceneId: sc.id, id: tG.id, x: 1, y: 1 })).ok, 'jogador NÃO move NPC');
  check(!p.last.scene.tokens.some((t) => t.id === tG.id), 'jogador não vê token oculto');
  check(!(await call(p, 'scene:create', { name: 'hack' })).ok, 'jogador não cria cenas');

  check((await call(p, 'character:update', { id: cT.id, patch: { hp: 3, attrs: { dex: 16 } } })).ok, 'jogador edita a própria ficha');
  check(!(await call(p, 'character:update', { id: cB.id, patch: { hp: 0 } })).ok, 'jogador NÃO edita ficha alheia');
  check(!(await call(p, 'character:update', { id: cT.id, patch: { ownerId: and.id } })).ok, 'jogador não troca o dono do personagem');
  await wait(50);
  const otherChar = p.last.characters.find((c) => c.id === cB.id);
  check(otherChar && otherChar.attrs === undefined && otherChar.notes === undefined, 'jogador vê só o básico da ficha dos outros');

  // segredos
  let newHandout = null;
  p.on('handout:new', (x) => { newHandout = x; });
  const ho = await call(gm, 'handout:create', { title: 'Memória: o anel', body: 'Você se lembra…' });
  await wait(50);
  check(p.last.handouts.length === 0, 'segredo novo fica invisível até o mestre liberar');
  await call(gm, 'handout:update', { id: ho.id, patch: { recipients: [and.id] } });
  await wait(50);
  check(p.last.handouts.length === 0 && newHandout === null, 'segredo do Andrei não aparece para o Patrique');
  await call(gm, 'handout:update', { id: ho.id, patch: { recipients: [and.id, pat.id] } });
  await wait(50);
  check(p.last.handouts.length === 1 && newHandout?.title === 'Memória: o anel', 'Patrique recebe o segredo e é avisado');

  // dados
  const msgs = [];
  p.on('chat', (m) => msgs.push(m));
  check((await call(p, 'roll', { formula: '2d20kh1+5', label: 'Ataque' })).ok, 'rolagem com vantagem');
  check(!(await call(p, 'roll', { formula: '1d20+abc' })).ok, 'fórmula inválida é recusada');
  await call(gm, 'roll', { formula: '1d20', private: true });
  await wait(50);
  check(msgs.length === 1 && msgs[0].roll.total >= 6 && msgs[0].roll.total <= 25, 'jogador vê a própria rolagem (total válido)');
  check(!msgs.some((m) => m.private), 'rolagem oculta do mestre não chega ao jogador');

  // iniciativa
  check((await call(p, 'init:rollMine')).ok, 'jogador rola a própria iniciativa');
  await call(gm, 'init:addScene');
  await wait(50);
  check(gm.last.initiative.entries.length === 3, 'mestre adiciona os tokens da cena sem duplicar o do jogador');
  check(p.last.initiative.entries.length === 2, 'jogador não vê o goblin oculto na iniciativa');
  await call(gm, 'init:start');
  await wait(50);
  check(p.last.initiative.active && p.last.initiative.round === 1, 'combate iniciado e visível ao jogador');

  // diário
  const j = await call(p, 'journal:create', { title: 'Sessão 1', body: 'Acordamos na torre.' });
  check(j.ok, 'jogador escreve no diário');
  const lb = await post('/api/login', { userId: and.id, password: 'bao123' });
  const a = await connect(lb.body.token);
  check(a.last.journal.length === 1 && a.last.journal[0].body === 'Acordamos na torre.', 'outro jogador lê o diário');
  check(!(await call(a, 'journal:update', { id: j.id, patch: { body: 'hackeado' } })).ok, 'jogador NÃO edita entrada alheia do diário');
  check(!(await call(a, 'journal:delete', { id: j.id })).ok, 'jogador NÃO apaga entrada alheia do diário');
  check((await call(p, 'journal:update', { id: j.id, patch: { body: 'Acordamos na torre dos sonhos.' } })).ok, 'autor edita a própria entrada');
  check((await call(gm, 'journal:delete', { id: j.id })).ok, 'mestre pode apagar qualquer entrada');

  // compêndio
  const cp1 = await call(gm, 'compendium:create', { title: 'Tabela de XP', category: 'Regras', body: 'nível 2: 300 XP', visibility: 'all' });
  const cp2 = await call(gm, 'compendium:create', { title: 'Plano do Oziel', category: 'Segredos do mestre', body: 'spoiler' });
  await wait(50);
  check(cp1.ok && cp2.ok && gm.last.compendium.length === 2, 'mestre cria páginas no compêndio');
  check(a.last.compendium.length === 1 && a.last.compendium[0].title === 'Tabela de XP', 'jogador só vê páginas públicas do compêndio');
  check(!(await call(a, 'compendium:create', { title: 'x' })).ok, 'jogador NÃO cria páginas no compêndio');
  await call(gm, 'compendium:update', { id: cp2.id, patch: { visibility: 'all' } });
  await wait(50);
  check(a.last.compendium.length === 2, 'mestre libera página e ela aparece para os jogadores');
  check(!(await call(gm, 'compendium:create', { title: 'x', images: ['javascript:alert(1)'] })).ok, 'imagem com endereço inválido é recusada');

  // bestiário
  const mon = await call(gm, 'monster:create', {
    name: 'Goblin', size: 'Pequeno', cr: '1/4', ac: 15, hp: 7, hpFormula: '2d6',
    attrs: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
    actions: [{ name: 'Cimitarra', text: 'Ataque…', toHit: 4, damage: '1d6 + 2' }],
  });
  await wait(50);
  check(mon.ok && gm.last.monsters.length === 1 && gm.last.monsters[0].actions[0].damage === '1d6+2', 'mestre cria ficha no bestiário');
  check(p.last.monsters.length === 0, 'jogador NÃO recebe as fichas do bestiário');
  check(!(await call(p, 'monster:create', { name: 'x' })).ok, 'jogador NÃO cria fichas de monstro');
  const odd = await call(gm, 'monster:create', { name: 'ND estranho', cr: '99' }); await wait(50);
  check(gm.last.monsters.find((x) => x.id === odd.id)?.cr === '0', 'ND inválido vira 0'); await call(gm, 'monster:delete', { id: odd.id });
  const many = await call(gm, 'token:createMany', {
    sceneId: sc.id, monsterId: mon.id, hidden: false,
    tokens: [{ name: 'Goblin 1', x: 0, y: 0, size: 1 }, { name: 'Goblin 2', x: 70, y: 0, size: 1, hp: 9 }],
  });
  await wait(50);
  const gTok = gm.last.scene.tokens.filter((t) => t.monsterId === mon.id);
  check(many.ok && gTok.length === 2 && gTok[1].hp === 9 && gTok[0].hp === 7, 'mestre coloca vários tokens de uma ficha (PV de cada um)');
  const pTok = p.last.scene.tokens.find((t) => t.name === 'Goblin 1');
  check(pTok && pTok.monsterId === undefined && pTok.hp === undefined, 'jogador vê o token, mas não a ficha nem os PV');
  await call(gm, 'monster:update', { id: mon.id, patch: { ac: 16 } });
  await wait(50);
  check(gm.last.monsters[0].ac === 16 && gm.last.monsters[0].hp === 7, 'editar a ficha muda só o que foi alterado');
  await call(gm, 'monster:delete', { id: mon.id });
  await wait(50);
  check(gm.last.monsters.length === 0 && gm.last.scene.tokens.filter((t) => t.name.startsWith('Goblin ')).every((t) => t.monsterId === null),
    'apagar a ficha mantém os tokens no mapa');

  // backups
  const bk = await call(gm, 'backup:create', { label: 'Antes do chefão!' });
  check(bk.ok && /antes-do-chefao\.json$/.test(bk.file), 'mestre cria ponto de backup com nome');
  check(!(await call(p, 'backup:list')).ok, 'jogador NÃO vê a lista de backups');
  await call(gm, 'compendium:create', { title: 'Página nova depois do backup', visibility: 'all' });
  await wait(50);
  const pagesBefore = a.last.compendium.length;
  let restoredMsg = null;
  a.on('restored', (m) => { restoredMsg = m; });
  check((await call(gm, 'backup:restore', { file: bk.file })).ok, 'mestre restaura o backup');
  await wait(100);
  check(a.last.compendium.length === pagesBefore - 1 && restoredMsg, 'campanha volta ao ponto salvo e jogadores são avisados');
  const list = (await call(gm, 'backup:list')).list;
  check(list.some((b) => b.label === 'antes-de-restaurar'), 'estado anterior fica guardado antes de restaurar');
  check(!(await call(gm, 'backup:restore', { file: '../campaign.json' })).ok, 'nome de backup malicioso é recusado');
  const bad = await post('/api/restore', { qualquer: 'coisa' }, setup.body.token);
  check(bad.status === 400, 'arquivo que não é backup da Tábula é recusado');
  const backupJson = await (await fetch(URL + '/api/backup', { headers: { 'x-token': setup.body.token } })).json();
  check((await post('/api/restore', backupJson, setup.body.token)).status === 200, 'carregar arquivo de backup baixado funciona');
  check((await post('/api/restore', backupJson, lp.body.token)).status === 403, 'jogador NÃO carrega backup');

  // ---------- v5: névoa, desenhos, condições, fila de memórias, calendário, ficha
  const sid = sc.id;
  await call(gm, 'token:create', { sceneId: sid, name: 'Espreitador', x: 1400, y: 1400, hp: 5 });
  await call(gm, 'fog:reset', { sceneId: sid, mode: 'cover' });
  await wait(50);
  check(!p.last.scene.tokens.some((t) => t.name === 'Espreitador') && p.last.scene.tokens.some((t) => t.characterId === cT.id),
    'névoa esconde NPC do jogador, mas não o próprio personagem');
  {
    const moved = [];
    p.on('token:moved', (m) => moved.push(m));
    const esp = gm.last.scene.tokens.find((t) => t.name === 'Espreitador');
    await call(gm, 'token:move', { sceneId: sid, id: esp.id, x: 1410, y: 1400 });
    await wait(50);
    check(!moved.some((m) => m.id === esp.id), 'jogador não recebe o movimento de NPC debaixo da névoa');
    p.off('token:moved');
  }
  await call(gm, 'fog:op', { sceneId: sid, op: 'reveal', shape: 'rect', x: 1300, y: 1300, w: 300, h: 300 });
  await wait(50);
  check(p.last.scene.tokens.some((t) => t.name === 'Espreitador'), 'revelar a área mostra o NPC');
  check(!(await call(p, 'fog:op', { sceneId: sid, op: 'reveal', shape: 'rect', x: 0, y: 0, w: 9, h: 9 })).ok, 'jogador NÃO mexe na névoa');
  await call(gm, 'fog:set', { sceneId: sid, enabled: false });

  const dr = await call(p, 'draw:add', { sceneId: sid, kind: 'circle', pts: [100, 100, 160, 100] });
  await wait(50);
  check(dr.ok && gm.last.scene.drawings.length === 1, 'jogador desenha uma área de magia e o mestre vê');
  check(!(await call(a, 'draw:delete', { sceneId: sid, id: dr.id })).ok, 'outro jogador NÃO apaga o desenho alheio');
  check((await call(gm, 'draw:delete', { sceneId: sid, id: dr.id })).ok, 'mestre apaga qualquer desenho');

  check((await call(p, 'character:update', { id: cT.id, patch: { conditions: ['envenenado', 'xyz', 'envenenado'] } })).ok, 'jogador marca condição no próprio personagem');
  await wait(50);
  check(a.last.characters.find((c) => c.id === cT.id).conditions.join() === 'envenenado', 'condição válida aparece para os outros (inválida e repetida descartadas)');
  check(!(await call(p, 'character:update', { id: cT.id, patch: { aspect: { name: 'trapaça' } } })).ok, 'jogador NÃO edita o próprio aspecto mágico');
  check((await call(gm, 'character:update', { id: cT.id, patch: { aspect: { month: 'Hammer', name: 'Centelha', base: 'choque', upgraded: 'raio' } } })).ok, 'mestre define o aspecto mágico');

  const m1 = await call(gm, 'handout:create', { title: 'Memória 1', body: 'a', queuedFor: pat.id });
  const m2 = await call(gm, 'handout:create', { title: 'Memória 2', body: 'b', queuedFor: pat.id });
  await call(gm, 'handout:create', { title: 'Memória do Bao', body: 'c', queuedFor: and.id });
  await wait(50);
  const before = p.last.handouts.length;
  check(!p.last.handouts.some((x) => x.title.startsWith('Memória ')), 'memórias na fila ficam invisíveis');
  await call(gm, 'handout:queueMove', { id: m2.id, dir: -1 });
  await call(gm, 'handout:releaseNext', { userId: pat.id });
  await wait(50);
  check(p.last.handouts.length === before + 1 && p.last.handouts.some((x) => x.title === 'Memória 2'), 'liberar próxima entrega a primeira da fila (respeitando a ordem)');
  const rAll = await call(gm, 'handout:releaseNext', { userId: 'all' });
  await wait(50);
  check(rAll.released === 2 && a.last.handouts.some((x) => x.title === 'Memória do Bao') && !a.last.handouts.some((x) => x.title === 'Memória 1'),
    'liberar para todos entrega uma de cada, cada um só vê a sua');

  check(gm.last.calendar.months.length === 17 && gm.last.calendar.year === 1492, 'calendário padrão (Harptos)');
  await call(gm, 'calendar:set', { year: 1492, month: 0, day: 30, hour: 20, minute: 0 });
  await call(gm, 'calendar:advance', { minutes: 6 * 60 });
  await wait(50);
  const cal = p.last.calendar;
  check(cal.month === 1 && cal.day === 1 && cal.minutes === 120, 'passar o tempo vira o dia e o mês (Hammer 30 → Midwinter, 02:00)');
  check(!(await call(p, 'calendar:advance', { minutes: 60 })).ok, 'jogador NÃO mexe no calendário');

  await call(p, 'character:update', { id: cT.id, patch: { hpMax: 20, hp: 3, slots: [{ max: 2, used: 2 }, { max: 9, used: 99 }], hdUsed: 2, level: 4 } });
  await wait(50);
  check(p.last.characters.find((c) => c.id === cT.id).slots[1].used === 9, 'espaços de magia não passam do máximo');
  await call(gm, 'rest:long');
  await wait(50);
  const th = p.last.characters.find((c) => c.id === cT.id);
  check(th.hp === 20 && th.slots[0].used === 0 && th.hdUsed === 0, 'descanso longo recupera PV, espaços e dados de vida');
  const rr = await call(p, 'roll', { formula: '1d8+2' });
  check(rr.ok && rr.total >= 3 && rr.total <= 10, 'rolagem devolve o total (para gastar dado de vida)');

  // ---------- v5.2: itens e equipamento
  let gift = null;
  p.on('item:new', (x) => { gift = x; });
  const th0 = () => p.last.characters.find((c) => c.id === cT.id);
  await call(p, 'character:update', { id: cT.id, patch: { ac: 13 } });
  const sw = await call(p, 'item:save', { charId: cT.id, item: { name: 'Espada longa', kind: 'espada', dmg: '1d8', dmg2: '1d10', hands: 'versatile', weight: 1.5 } });
  const sh = await call(p, 'item:save', { charId: cT.id, item: { name: 'Escudo', kind: 'escudo', acBase: 2, weight: 3 } });
  const ar = await call(p, 'item:save', { charId: cT.id, item: { name: 'Cota de malha', kind: 'armadura', armorType: 'pesada', acBase: 16, weight: 27.5 } });
  check(sw.ok && sh.ok && ar.ok && th0().items.length === 3, 'jogador cria itens na própria mochila');
  check(th0().ac === 13, 'sem nada equipado, vale a CA digitada');
  check(!(await call(p, 'item:save', { charId: cB.id, item: { name: 'roubo' } })).ok, 'jogador NÃO mexe na mochila de outro');
  check(!(await call(p, 'item:equip', { charId: cT.id, itemId: sh.id, slot: 'head' })).ok, 'item só vai no espaço certo (escudo na cabeça, não)');
  await call(p, 'item:equip', { charId: cT.id, itemId: ar.id, slot: 'body' });
  await wait(30);
  check(th0().ac === 16, 'cota de malha (pesada) dá CA 16 sem somar Destreza');
  await call(p, 'item:equip', { charId: cT.id, itemId: sw.id, slot: 'main', grip: 'two' });
  await call(p, 'item:equip', { charId: cT.id, itemId: sh.id, slot: 'off' });
  await wait(30);
  let it = (id) => th0().items.find((x) => x.id === id);
  check(it(sh.id).slot === 'off' && it(sw.id).slot === 'main' && it(sw.id).grip === 'one' && th0().ac === 18,
    'escudo na mão esquerda faz a espada versátil voltar a uma mão; CA 18');
  await call(p, 'item:equip', { charId: cT.id, itemId: sw.id, slot: 'main', grip: 'two' });
  await wait(30);
  check(it(sh.id).slot === null && th0().ac === 16, 'empunhar com as duas mãos guarda o escudo');
  const gs = await call(p, 'item:save', { charId: cT.id, item: { name: 'Espada grande', kind: 'espada', dmg: '2d6', hands: 'two' } });
  check(!(await call(p, 'item:equip', { charId: cT.id, itemId: gs.id, slot: 'off' })).ok, 'arma de duas mãos não vai na mão esquerda');
  await call(p, 'item:equip', { charId: cT.id, itemId: ar.id, slot: null });
  await call(p, 'item:save', { charId: cT.id, item: { name: 'Couro batido', kind: 'armadura', armorType: 'leve', acBase: 12 } }).then((r) => call(p, 'item:equip', { charId: cT.id, itemId: r.id, slot: 'body' }));
  await wait(30);
  check(th0().ac === 15, 'armadura leve soma a Destreza (12 + 3)');
  await call(p, 'character:update', { id: cT.id, patch: { autoAc: false, ac: 14 } });
  await wait(30);
  check(th0().ac === 14, 'com a CA automática desligada vale a digitada');
  await call(p, 'character:update', { id: cT.id, patch: { autoAc: true } });
  // sintonia
  const rings = [];
  for (const n of ['Anel A', 'Anel B', 'Amuleto C', 'Capa D']) rings.push(await call(p, 'item:save', { charId: cT.id, item: { name: n, kind: 'anel', attune: true, acBonus: 1 } }));
  for (const r of rings.slice(0, 3)) await call(p, 'item:attune', { charId: cT.id, itemId: r.id, on: true });
  const fourth = await call(p, 'item:attune', { charId: cT.id, itemId: rings[3].id, on: true });
  check(!fourth.ok && /3 itens/.test(fourth.error), 'no máximo 3 itens sintonizados');
  await call(p, 'item:equip', { charId: cT.id, itemId: rings[0].id, slot: 'ring1' });
  await call(p, 'item:equip', { charId: cT.id, itemId: rings[3].id, slot: 'ring2' });
  await wait(30);
  check(th0().ac === 16, 'anel de proteção sintonizado soma +1; o não sintonizado não soma');
  // o que os outros veem
  const seen = a.last.characters.find((c) => c.id === cT.id);
  check(Array.isArray(seen.equip) && seen.equip.length === 4 && seen.items === undefined && seen.equip.every((x) => x.desc === undefined),
    'os outros jogadores veem só o equipamento (sem a mochila)');
  // dar e passar
  const pot = await call(gm, 'item:save', { charId: cT.id, item: { name: 'Poção de cura', kind: 'pocao', qty: 3 } });
  await wait(50);
  check(pot.ok && gift && gift.name === 'Poção de cura' && gift.from === 'O mestre', 'mestre dá um item e o jogador é avisado');
  const give = await call(p, 'item:give', { charId: cT.id, itemId: pot.id, toCharId: cB.id, qty: 1 });
  await wait(30);
  const bao = gm.last.characters.find((c) => c.id === cB.id);
  check(give.ok && it(pot.id).qty === 2 && bao.items.some((x) => x.name === 'Poção de cura' && x.qty === 1), 'jogador passa 1 poção para outro personagem');
  check(!(await call(p, 'item:give', { charId: cB.id, itemId: bao.items[0].id, toCharId: cT.id })).ok, 'jogador NÃO tira item da mochila de outro');
  const sp = await call(p, 'item:split', { charId: cT.id, itemId: pot.id });
  await wait(30);
  check(sp.ok && it(pot.id).qty === 1 && it(sp.id).qty === 1, 'separar um item de uma pilha');
  check(!(await call(p, 'item:save', { charId: cT.id, item: { name: 'x', img: 'javascript:alert(1)' } })).ok, 'imagem de item inválida é recusada');

  // ---------- v5.3: PV pela classe
  const tk = () => p.last.characters.find((c) => c.id === cT.id);
  await call(p, 'character:update', { id: cT.id, patch: { class: 'Guerreiro (Campeão)', level: 1, attrs: { con: 14, dex: 16 } } });
  await wait(30);
  check(tk().hitDie === 'd10', 'escolher a classe define o dado de vida (Guerreiro → d10)');
  const on = await call(p, 'hp:auto', { charId: cT.id, on: true });
  await wait(30);
  check(on.ok && tk().hpMax === 12, 'PV pela classe no 1º nível: máximo do dado + CON (10 + 2)');
  check(!(await call(p, 'hp:level', { charId: cT.id, mode: 'roll' })).ok, 'sem nível novo, não há PV para rolar');
  await call(p, 'character:update', { id: cT.id, patch: { level: 3, hpMax: 999 } });
  await wait(30);
  check(tk().hpMax === 12, 'subir de nível deixa os PV pendentes; o jogador não digita o máximo');
  const avg = await call(p, 'hp:level', { charId: cT.id, mode: 'avg' });
  check(avg.ok && avg.gain === 8 && avg.pending === 1, 'pegar a média: d10 → 6 + 2 = +8 PV');
  const rl = await call(p, 'hp:level', { charId: cT.id, mode: 'roll' });
  await wait(30);
  check(rl.ok && rl.value >= 1 && rl.value <= 10 && tk().hpMax === 20 + rl.value + 2 && rl.pending === 0, 'rolar o dado do nível 3 (servidor rola, vai para o chat)');
  const hpBefore = tk().hpMax;
  await call(p, 'character:update', { id: cT.id, patch: { attrs: { con: 16, dex: 16 } } });
  await wait(30);
  check(tk().hpMax === hpBefore + 3, 'CON +1 no modificador dá +1 PV por nível (retroativo)');
  await call(gm, 'rules:set', { hp: 'roll' });
  await call(p, 'character:update', { id: cT.id, patch: { level: 4 } });
  const forced = await call(p, 'hp:level', { charId: cT.id, mode: 'avg' });
  check(!forced.ok && /rolados/.test(forced.error) && gm.last.rules.hp === 'roll', 'regra da mesa "sempre rolar" bloqueia a média');
  check(!(await call(p, 'hp:auto', { charId: cT.id, on: false })).ok, 'só o mestre desliga os PV pela classe');
  check((await call(gm, 'hp:undo', { charId: cT.id })).ok, 'mestre desfaz a última rolagem de PV');
  check(!(await call(p, 'hp:undo', { charId: cT.id })).ok, 'jogador não desfaz rolagem de PV');
  await call(gm, 'rules:set', { hp: 'choose' });

  // ---------- v5.4: multiclasse
  while ((await call(gm, 'hp:level', { charId: cT.id, mode: 'avg' })).ok);   // completa os PV do guerreiro 4
  await wait(50);
  const g0 = tk().classes[0];
  check(tk().classes.length === 1 && g0.name === 'Guerreiro (Campeão)' && g0.level === 4 && g0.die === 10, 'ficha antiga vira uma lista com uma classe');
  const maxG4 = tk().hpMax;
  await call(p, 'character:update', { id: cT.id, patch: { classes: [{ id: g0.id, name: 'Guerreiro', level: 4 }, { name: 'Mago', level: 1 }] } });
  await wait(30);
  check(tk().level === 5 && tk().class === 'Guerreiro 4 / Mago 1' && tk().hitDie === 'd10', 'multiclasse: nível total 5, "Guerreiro 4 / Mago 1"');
  const mg = tk().classes[1];
  check(mg.die === 6, 'a classe nova traz o próprio dado de vida (mago d6)');
  const mlv = await call(p, 'hp:level', { charId: cT.id, mode: 'avg', cid: mg.id });
  await wait(30);
  check(mlv.ok && tk().hpMax === maxG4 + 4 + 3, 'PV do nível de mago: média do d6 (4) + CON');
  await call(p, 'character:update', { id: cT.id, patch: { level: 9 } });
  await wait(30);
  check(tk().level === 5, 'com multiclasse, o nível total vem das classes (não se digita)');
  check(tk().hdUsedBy.d10 === 0 && tk().hdUsedBy.d6 === 0 && Object.keys(tk().hdUsedBy).sort().join() === 'd10,d6', 'dados de vida separados por tipo (d10 e d6)');
  await call(p, 'character:update', { id: cT.id, patch: { hdUsedBy: { d10: 3, d6: 1 } } });
  await call(gm, 'rest:long');
  await wait(30);
  check(tk().hdUsedBy.d10 === 1 && tk().hdUsedBy.d6 === 1, 'descanso longo devolve metade do total (2), começando pelos maiores');
  await call(p, 'character:update', { id: cT.id, patch: { classes: [{ id: g0.id, name: 'Guerreiro', level: 4 }] } });
  await wait(30);
  check(tk().level === 4 && tk().hpMax === maxG4 && tk().class === 'Guerreiro', 'tirar a classe leva junto os níveis e os PV dela');
  check(!(await call(p, 'character:update', { id: cT.id, patch: { classes: [] } })).ok, 'o personagem precisa de pelo menos uma classe');

  // ---------- v5.5: Biblioteca (magias e itens do SRD no compêndio)
  const fs = require('fs');
  const path = require('path');
  const lib = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'data', f), 'utf8'));
  const mags = lib('srd-magias.json').magias;
  const fb = mags.find((x) => x.id === 'fireball');
  check(mags.length === 319 && mags.every((x) => x.n && x.d.length && x.t && x.a && x.du && x.cl.length),
    'as 319 magias do SRD estão traduzidas e completas');
  check(fb.n === 'Bola de Fogo' && fb.l === 3 && fb.e === 'evocação' && fb.a === '45 metros' && fb.cl.join() === 'feiticeiro,mago' && fb.h,
    'Bola de Fogo: 3º círculo, evocação, 45 metros, feiticeiro e mago, com "em níveis superiores"');
  const itensSrd = lib('srd-itens.json');
  check(itensSrd.itens.length === 237 && itensSrd.magicos.length > 300 && itensSrd.itens.every((x) => x.n && x.k),
    'equipamento (237) e itens mágicos do SRD com nome em português');
  const tchar = () => gm.last.characters.find((c) => c.id === cT.id);
  const nItems = tchar().items.length;
  const torch = { srd: 'torch', name: 'Tocha', kind: 'outro', qty: 1, weight: 0.5 };
  const am = await call(p, 'item:addMany', { charId: cT.id, items: [torch, { ...torch, qty: 4 }, { srd: 'dagger', name: 'Adaga', kind: 'adaga', dmg: '1d4', dmgType: 'perfurante', finesse: true, light: true }] });
  await wait(30);
  const torches = tchar().items.filter((x) => x.srd === 'torch');
  check(am.ok && torches.length === 1 && torches[0].qty === 5 && tchar().items.length === nItems + 2, 'pôr itens da Biblioteca na mochila: tochas iguais juntam numa pilha (5)');
  check(!(await call(p, 'item:addMany', { charId: cB.id, items: [torch] })).ok, 'jogador NÃO põe itens na mochila de outro pela Biblioteca');
  gift = null;
  await call(gm, 'item:addMany', { charId: cT.id, items: [{ srd: 'flame-tongue', name: 'Língua flamejante (espada longa)', kind: 'espada', rarity: 'raro', attune: true, dmg: '1d8', desc: 'x'.repeat(6000) }], label: 'Língua flamejante' });
  await wait(50);
  const ft = tchar().items.find((x) => x.srd === 'flame-tongue');
  check(gift && gift.name === 'Língua flamejante' && ft && ft.attune && ft.rarity === 'raro' && ft.desc.length === 6000, 'mestre dá item mágico da Biblioteca e o jogador é avisado (descrição longa cabe)');
  await call(p, 'character:update', { id: cT.id, patch: { spellbook: [{ id: 'fireball', name: 'Bola de Fogo', level: 3 }, { id: 'light', name: 'Luz', level: 0, prep: 1 }, { name: '', level: 42 }] } });
  await wait(30);
  const sbk = tchar().spellbook;
  check(sbk.length === 3 && sbk[0].prep === false && sbk[1].prep === true && sbk[2].name === "Magia" && sbk[2].level === 9, 'magias na ficha: validadas (nome, círculo 0–9, preparada)');

  // ---------- v5.6: Vista 3D (modelos .glb)
  const upGlb = async (buf, name) => {
    const fd = new FormData();
    fd.append('file', new Blob([buf], { type: 'application/octet-stream' }), name);
    const r = await fetch(URL + '/api/upload', { method: 'POST', headers: { 'x-token': setup.body.token }, body: fd });
    return { status: r.status, body: await r.json() };
  };
  const realGlb = fs.readFileSync(path.join(__dirname, '..', 'public', 'modelos', 'miniatura-exemplo.glb'));
  const goodUp = await upGlb(realGlb, 'heroi.glb');
  const badUp = await upGlb(Buffer.from('isto nao e um modelo'), 'falso.glb');
  check(goodUp.status === 200 && /^\/uploads\/[a-f0-9]+\.glb$/.test(goodUp.body.url) && badUp.status === 400,
    'envio de modelo .glb: arquivo de verdade aceito, arquivo falso com extensão .glb recusado');
  // imagens: a assinatura do arquivo precisa bater com o tipo
  const upImg = async (buf, type, name) => {
    const fd = new FormData();
    fd.append('file', new Blob([buf], { type }), name);
    const r = await fetch(URL + '/api/upload', { method: 'POST', headers: { 'x-token': lp.body.token }, body: fd });
    return { status: r.status, body: await r.json() };
  };
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a4a00000000049454e44ae426082', 'hex');
  const okPng = await upImg(png, 'image/png', 'ponto.png');
  const fakePng = await upImg(Buffer.from('<html><script>alert(1)</script></html>'), 'image/png', 'falso.png');
  check(okPng.status === 200 && fakePng.status === 400, 'imagem: PNG de verdade aceito, página disfarçada de PNG recusada');
  const pngAsJpg = await upImg(png, 'image/jpeg', 'foto.jpg');
  check(pngAsJpg.status === 200 && pngAsJpg.body.url.endsWith('.png'), 'PNG com nome de .jpg é aceito e guardado como .png');
  const hdr = await fetch(URL + okPng.body.url);
  check(hdr.headers.get('x-content-type-options') === 'nosniff' && hdr.headers.get('x-frame-options') === 'DENY',
    'arquivos e páginas vão com nosniff e sem permissão para abrir dentro de outro site');
  // ---------- v6.3: trilha sonora
  for (const [u, ok] of [['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s', 1], ['https://youtu.be/dQw4w9WgXcQ?si=x', 1],
    ['https://music.youtube.com/watch?v=dQw4w9WgXcQ', 1], ['https://www.youtube.com/shorts/dQw4w9WgXcQ', 1],
    ['https://exemplo.com/video', 0], ['javascript:alert(1)', 0], ['/uploads/../server.js', 0],
    ['https://exemplo.com/sons/chuva.mp3', 1], ['http://exemplo.com/chuva.mp3', 0]]) {
    check(!!(await call(gm, 'music:add', { url: u })).ok === !!ok, `trilha: link ${ok ? 'aceito' : 'recusado'} (${u.slice(0, 40)})`);
  }
  check(!(await call(p, 'music:add', { url: 'https://youtu.be/dQw4w9WgXcQ' })).ok, 'jogador NÃO mexe na lista da trilha');
  await wait(40);
  check(gm.last.music.list.length === 5 && p.last.music.list === undefined, 'a lista é do mestre; o jogador não recebe');
  const mp3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(200)]);
  const upMp3 = await upImg(mp3, 'audio/mpeg', 'chuva.mp3');
  const fakeMp3 = await upImg(Buffer.from('<html></html>'), 'audio/mpeg', 'falso.mp3');
  check(upMp3.status === 200 && upMp3.body.url.endsWith('.mp3') && fakeMp3.status === 400, 'áudio: MP3 de verdade aceito, arquivo falso recusado');
  check((await call(gm, 'music:add', { url: upMp3.body.url, title: 'Chuva' })).ok, 'áudio enviado entra na lista');
  await wait(40);
  const first = gm.last.music.list[0];
  await call(gm, 'music:play', { id: first.id });
  await wait(40);
  check(p.last.music.now && p.last.music.now.src === 'dQw4w9WgXcQ' && p.last.music.now.playing, 'o jogador recebe a faixa que está tocando');
  check(!(await call(p, 'music:pause')).ok, 'jogador NÃO pausa a trilha');
  await call(gm, 'music:pause');
  await wait(40);
  check(gm.last.music.now.playing === false && gm.last.music.now.offset >= 0, 'pausar guarda o ponto da música');
  await call(gm, 'music:resume');
  await call(gm, 'music:next', { from: first.id });   // não pula: tocou menos de 3 s
  await wait(40);
  check(gm.last.music.now.id === first.id, 'aviso de fim de faixa antes da hora é ignorado');
  await call(gm, 'music:stop');
  await wait(40);
  check(p.last.music.now === null, 'parar desliga para todos');

  const served = await fetch(URL + goodUp.body.url);
  check(served.ok && (await served.arrayBuffer()).byteLength === realGlb.length, 'o modelo enviado é servido de volta');
  await call(p, 'character:update', { id: cT.id, patch: { model: goodUp.body.url, modelScale: 9, modelTurn: 100 } });
  await wait(30);
  check(tchar().model === goodUp.body.url && tchar().modelScale === 5 && tchar().modelTurn === 105, 'jogador põe a miniatura no personagem (tamanho e giro validados)');
  check(!(await call(p, 'character:update', { id: cT.id, patch: { model: 'javascript:alert(1)' } })).ok
    && !(await call(p, 'character:update', { id: cT.id, patch: { model: '/uploads/../server.js' } })).ok, 'modelo com endereço estranho é recusado');
  const colega = p.last.characters.find((c) => c.id === cB.id);
  await call(gm, 'character:update', { id: cB.id, patch: { model: '/modelos/miniatura-exemplo.glb' } });
  await wait(40);
  check(p.last.characters.find((c) => c.id === cB.id).model === '/modelos/miniatura-exemplo.glb' && colega && !('items' in colega),
    'o colega vê a miniatura do outro personagem (e continua sem ver a mochila dele)');
  const monG = await call(gm, 'monster:create', { name: 'Orc 3D', hp: 15, model: '/modelos/miniatura-exemplo.glb', modelScale: 1.5 });
  const t3 = await call(gm, 'token:create', { sceneId: sc.id, monsterId: monG.id, x: 0, y: 140 });
  await wait(30);
  const t3s = () => gm.last.scene.tokens.find((t) => t.id === t3.id);
  check(t3s().model === '/modelos/miniatura-exemplo.glb' && t3s().modelScale === 1.5, 'token criado da ficha do bestiário leva o modelo 3D');
  await call(gm, 'monster:update', { id: monG.id, patch: { model: goodUp.body.url } });
  await wait(30);
  check(t3s().model === goodUp.body.url, 'trocar o modelo na ficha troca nos tokens dela');
  await call(gm, 'token:update', { sceneId: sc.id, id: t3.id, patch: { model: '', modelTurn: -45 } });
  await wait(30);
  check(t3s().model === '' && t3s().modelTurn === 315, 'mestre tira o modelo de um token só');

  const rules = await import('../public/js/rules.js');
  const L = (c) => rules.spellLists(c).map((l) => `${l.key}:${l.max}${l.cantrips ? '+t' : ''}`).join(' ');
  check(L({ class: 'Mago', level: 5 }) === 'mago:3+t' && L({ class: 'Paladino', level: 1 }) === 'paladino:0' && L({ class: 'Paladino', level: 9 }) === 'paladino:3',
    'círculo máximo por classe: mago 5 → 3º; paladino 1 → nenhum; paladino 9 → 3º');
  check(L({ classes: [{ name: 'Guerreiro (Cavaleiro Arcano)', level: 7 }, { name: 'Clérigo', level: 3 }] }) === 'mago:2+t clerigo:2+t'
    && L({ class: 'Bruxo', level: 11 }) === 'bruxo:6+t' && L({ class: 'Ladino', level: 5 }) === '',
    'multiclasse: cada classe com o próprio nível (cavaleiro arcano usa a lista do mago; bruxo 11 tem Arcana Mística de 6º)');
  const lists = rules.spellLists({ classes: [{ name: 'Clérigo', level: 3 }, { name: 'Mago', level: 1 }] });
  check(rules.spellAccess(mags.find((x) => x.id === 'spiritual-weapon'), lists) && !rules.spellAccess(fb, lists)
    && rules.spellAccess(mags.find((x) => x.id === 'fire-bolt'), lists)?.key === 'mago', 'acesso: Arma Espiritual (clérigo 2º) sim, Bola de Fogo não; Raio de Fogo pelo mago');

  // ---------- v6: várias campanhas e o Deep Space
  const store = require('../server/store');
  const dnd = gm.last.campaign;
  check(dnd && dnd.system === 'dnd5e' && gm.last.campaigns.length === 1 && !p.last.campaigns, 'a primeira campanha é de D&D 5e; só o mestre vê a lista');
  check(!(await call(p, 'campaign:create', { name: 'Hack', system: 'deepspace' })).ok, 'jogador NÃO cria campanha');
  const changed = [];
  p.on('campaign:changed', (m) => changed.push(m));
  const dsC = await call(gm, 'campaign:create', { name: 'DS-0235', system: 'deepspace', open: true });
  await wait(80);
  check(dsC.ok && changed[0]?.system === 'deepspace' && p.last.campaign.name === 'DS-0235', 'mestre cria e abre a campanha de Deep Space; os jogadores são avisados');
  check(p.last.characters.length === 0 && !p.last.scene && p.last.users.length === gm.last.users.length, 'campanha nova começa vazia, com os mesmos usuários');
  check(fs.existsSync(path.join(store.DATA_DIR, 'campanhas', `${dsC.id}.json`)) && fs.existsSync(path.join(store.DATA_DIR, 'campanhas', `${dnd.id}.json`)), 'cada campanha tem o próprio arquivo');

  const dsChar = await call(gm, 'character:create', { name: 'Lia Okafor', ownerId: pat.id });
  const prof = await call(p, 'ds:profession', { charId: dsChar.id, prof: 'engenheiro' });
  await wait(50);
  const lia = () => p.last.characters.find((c) => c.id === dsChar.id);
  check(prof.ok && lia().ds.prof === 'engenheiro' && lia().ds.access === 'B' && prof.added.join() === 'Comunicador,Chave Multifuncional',
    'profissão: nível de acesso B e ferramentas iniciais na mochila');
  check((await call(p, 'character:update', { id: dsChar.id, patch: { ds: { attrs: ['forca', 'logica', 'xyz'], bonus: ['visao'], health: ['leve', 'incapacitado'], sanity: ['amedrontado'] } } })).ok,
    'jogador marca especializações e trilhas');
  await wait(50);
  check(lia().ds.attrs.join() === 'forca,logica' && lia().ds.health.length === 2, 'valores inválidos são descartados');
  check(!(await call(p, 'character:update', { id: dsChar.id, patch: { ds: { access: 'A' } } })).ok, 'jogador NÃO muda o próprio nível de acesso');
  check(a.last.characters.find((c) => c.id === dsChar.id).ds.sanity === undefined, 'os outros jogadores não veem a sanidade');

  const dsr = require('../server/deepspace');
  const t1 = dsr.buildTest(lia(), lia().ds, { attr: 'forca', skill: 'mecanica', dc: 8 });
  check(t1.formula === '1d10+0' || t1.formula === '1d10', 'teste: +1 Força +1 Mecânica −1 −1 = 1d10+0');
  check(t1.dc === 6 && t1.tools.length === 1, 'Chave Multifuncional deixa Mecânica um grau mais fácil (Difícil 8 → Mediano 6)');
  check(dsr.buildTest(lia(), lia().ds, { attr: 'forca', skill: 'medicina', dc: 4 }).dc === 4, 'a chave não vale para Medicina');
  const tr = await call(p, 'ds:test', { charId: dsChar.id, attr: 'forca', skill: 'mecanica', dc: 8 });
  await wait(50);
  const lastMsg = gm.last && (await new Promise((r) => { gm.once('chat', r); call(p, 'ds:test', { charId: dsChar.id, attr: 'vontade', skill: 'visao', dc: 6 }); }));
  check(tr.ok && typeof tr.pass === 'boolean' && tr.pass === tr.total > tr.dc, 'teste no servidor: passa só se o total for MAIOR que a dificuldade');
  check(lastMsg.test && lastMsg.roll.formula === '1d10-1' && lastMsg.test.dcLabel === 'Mediano', 'cartão do teste no chat (Vontade + Visão: +1 bônus −2 penalidades)');
  check(!(await call(p, 'ds:test', { charId: dsChar.id, attr: 'forca', skill: 'medicina', dc: 6, useKit: true })).ok, 'sem Super KitPS não dá para usar as cargas');
  await call(p, 'item:addMany', { charId: dsChar.id, items: [dsr.catalogItem('kitps')] });
  await wait(30);
  const kit = () => lia().items.find((i) => i.ds === 'kitps');
  check(kit()?.charges === 3, 'Super KitPS entra com 3 cargas');
  await call(p, 'ds:test', { charId: dsChar.id, attr: 'logica', skill: 'medicina', dc: 6, useKit: true });
  await wait(30);
  check(kit().charges === 2, 'o 2º teste de Medicina no turno gasta uma carga');
  check((await call(p, 'item:charges', { charId: dsChar.id, itemId: kit().id, value: 9 })).ok && (await wait(30), kit().charges === 3), 'recarregar não passa do máximo');

  const dsSc = await call(gm, 'scene:create', { name: 'Convés de carga', img: '' });
  const liaTok = await call(gm, 'token:create', { sceneId: dsSc.id, characterId: dsChar.id, x: 0, y: 0 });
  const alien = await call(gm, 'token:create', { sceneId: dsSc.id, name: 'Coisa', x: 700, y: 700, hidden: false });
  await wait(30);
  check(gm.last.scene.tokens.find((t) => t.id === alien.id).ds?.health.length === 0, 'NPC do Deep Space nasce com as trilhas');
  await call(gm, 'token:update', { sceneId: dsSc.id, id: alien.id, patch: { ds: { health: ['leve', 'grave', 'debilitado', 'inconsciente'] } } });
  await wait(30);
  const alienP = p.last.scene.tokens.find((t) => t.id === alien.id);
  check(alienP.hpState === 'down' && alienP.ds === undefined, 'jogador vê o NPC caído, sem ver as trilhas');
  const zA = await call(gm, 'zone:add', { sceneId: dsSc.id, name: 'Ponte', level: 'A', x: 280, y: 0, w: 210, h: 210 });
  const zE = await call(gm, 'zone:add', { sceneId: dsSc.id, name: 'Cofre', level: 'E', x: 0, y: 280, w: 140, h: 140 });
  const zC = await call(gm, 'zone:add', { sceneId: dsSc.id, name: 'Refeitório', level: 'C', x: 560, y: 0, w: 140, h: 140 });
  check(zA.ok && !(await call(p, 'zone:add', { sceneId: dsSc.id, level: 'C', x: 0, y: 0, w: 70, h: 70 })).ok, 'só o mestre marca áreas restritas');
  const mvA = await call(p, 'token:move', { sceneId: dsSc.id, id: liaTok.id, x: 350, y: 70 });
  check(!mvA.ok && /Ponte.*nível A/.test(mvA.error), 'acesso B NÃO entra na área A');
  check((await call(p, 'token:move', { sceneId: dsSc.id, id: liaTok.id, x: 560, y: 0 })).ok, 'acesso B entra na área C');
  check(!(await call(p, 'token:move', { sceneId: dsSc.id, id: liaTok.id, x: 0, y: 280 })).ok, 'área Especial pede a Chave de Autorização Especial');
  await call(gm, 'zone:update', { sceneId: dsSc.id, id: zA.id, patch: { open: true } });
  check((await call(p, 'token:move', { sceneId: dsSc.id, id: liaTok.id, x: 350, y: 70 })).ok, 'área destrancada pelo mestre deixa entrar');
  check((await call(gm, 'token:move', { sceneId: dsSc.id, id: liaTok.id, x: 0, y: 280 })).ok, 'o mestre move para qualquer área');
  check((await call(p, 'token:move', { sceneId: dsSc.id, id: liaTok.id, x: 70, y: 350 })).ok, 'quem já está dentro anda e sai da área');
  await call(gm, 'item:addMany', { charId: dsChar.id, items: [dsr.catalogItem('especial')] });
  await call(p, 'token:move', { sceneId: dsSc.id, id: liaTok.id, x: 210, y: 210 });
  check((await call(p, 'token:move', { sceneId: dsSc.id, id: liaTok.id, x: 0, y: 280 })).ok, 'com a Chave de Autorização Especial entra no cofre');

  await call(gm, 'init:addScene');
  await wait(30);
  check(gm.last.initiative.entries.every((e) => e.value >= 1 && e.value <= 11), 'iniciativa do Deep Space rola d10');
  const bkDs = await call(gm, 'backup:create', { label: 'nave' });
  check(bkDs.ok && fs.existsSync(path.join(store.DATA_DIR, 'backups', dsC.id, bkDs.file)), 'o backup vai para a pasta da campanha');

  changed.length = 0;
  check((await call(gm, 'campaign:open', { id: dnd.id })).ok, 'mestre volta para a campanha de D&D');
  await wait(80);
  check(changed[0]?.system === 'dnd5e' && p.last.characters.some((c) => c.id === cT.id) && !p.last.characters.some((c) => c.id === dsChar.id),
    'cada campanha guarda as próprias fichas');
  check(!(await call(gm, 'campaign:delete', { id: dnd.id })).ok, 'não dá para apagar a campanha aberta');
  check((await call(gm, 'campaign:rename', { id: dsC.id, name: 'Nave DS-0235' })).ok && (await wait(30), gm.last.campaigns.find((c) => c.id === dsC.id).name === 'Nave DS-0235'), 'mestre renomeia campanha');
  const st = await (await fetch(URL + '/api/status')).json();
  check(st.campaign.system === 'dnd5e' && st.campaign.name, 'a tela de entrada sabe o sistema da campanha aberta');

  // ---------- v6.1: dados 3D (aparência de cada jogador)
  check((await call(p, 'user:dice', { body: '#B3122E', ink: '#fff4e0', mat: 'cristal' })).ok, 'jogador escolhe a aparência dos dados');
  await wait(40);
  const pd = gm.last.users.find((u) => u.id === p.last.me.id).dice;
  check(pd && pd.body === '#b3122e' && pd.mat === 'cristal', 'o mestre vê os dados do jogador com a aparência escolhida');
  check(!(await call(p, 'user:dice', { body: 'vermelho' })).ok, 'cor inválida é recusada');
  check((await call(p, 'user:dice', { body: null, ink: null, mat: 'xyz' })).ok && (await wait(30), p.last.users.find((u) => u.id === p.last.me.id).dice.mat === 'plastico'),
    'sem cor volta para a cor do jogador; material desconhecido vira plástico');

  // ---------- v6.6: raça da lista, recursos de classe, ações do turno, caixas extras
  const T = () => p.last.characters.find((c) => c.id === cT.id);
  await call(p, 'character:update', { id: cT.id, patch: { attrs: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 }, skills: {}, speed: '9 m', class: 'Guerreiro', level: 5 } });
  check((await call(p, 'character:race', { id: cT.id, raceId: 'meio-elfo', choice: { abil: ['dex', 'cha', 'con'], skills: ['stealth', 'persuasion'] } })).ok, 'jogador escolhe a raça na lista');
  await wait(40);
  check(T().attrs.cha === 12 && T().attrs.dex === 11 && T().attrs.con === 11 && T().skills.stealth === 1 && T().skills.persuasion === 1,
    'meio-elfo: CAR +2, +1 em dois atributos escolhidos (não em CAR) e duas perícias');
  await call(p, 'character:race', { id: cT.id, raceId: 'anao-colina' });
  await wait(40);
  check(T().attrs.cha === 10 && T().attrs.dex === 10 && T().attrs.con === 12 && T().attrs.wis === 11 && !T().skills.stealth && T().speed === '7,5 m' && T().hpBonus === 1,
    'trocar de raça desfaz os bônus da anterior e aplica os da nova (deslocamento e PV do anão da colina)');
  await call(p, 'character:race', { id: cT.id, raceId: 'draconato', choice: { dragon: 'azul' }, applyAbil: false });
  await wait(40);
  check(T().attrs.con === 10 && T().attrs.str === 10 && T().raceChoice.dragon === 'azul' && T().speed === '9 m' && T().hpBonus === 0,
    'sem somar os atributos: a ficha fica como estava');
  check(!(await call(p, 'character:race', { id: cT.id, raceId: 'xyz' })).ok, 'raça desconhecida é recusada');
  check((await call(p, 'character:useRes', { id: cT.id, res: 'sopro', say: 'Arma de Sopro' })).ok && (await wait(30), T().resUsed.sopro === 1), 'draconato gasta o sopro');
  check(!(await call(p, 'character:useRes', { id: cT.id, res: 'sopro' })).ok, 'sem usos sobrando, não gasta');
  check((await call(p, 'character:useRes', { id: cT.id, res: 'surto' })).ok && !(await call(p, 'character:useRes', { id: cT.id, res: 'furia' })).ok,
    'guerreiro tem Surto de Ação; Fúria não é dele');
  await call(p, 'character:update', { id: cT.id, patch: { customRes: [{ name: 'Dados de Superioridade', max: 4, reset: 'short' }], turnUsed: { a: true, b: true } } });
  await wait(30);
  const sup = T().customRes[0];
  await call(p, 'character:useRes', { id: cT.id, res: sup.id, n: 2 });
  await call(gm, 'rest:short');
  await wait(40);
  check(!T().resUsed.sopro && !T().resUsed.surto && T().customRes[0].used === 0, 'descanso curto devolve o sopro, o Surto de Ação e o recurso criado pelo jogador');
  check((await call(p, 'character:race', { id: cT.id, raceId: 'tiefling' })).ok, 'troca para tiefling');
  await call(p, 'character:useRes', { id: cT.id, res: 'repreensao' });
  await call(gm, 'rest:long');
  await wait(40);
  check(!T().resUsed.repreensao, 'descanso longo devolve os usos de descanso longo');
  await call(gm, 'init:end');
  await call(gm, 'init:add', { name: 'Goblin', value: 30 });
  await call(p, 'init:rollMine');
  await call(gm, 'init:start');
  await wait(30);
  for (let i = 0; i < 3 && gm.last.initiative.entries.find((e) => e.id === gm.last.initiative.currentId)?.characterId !== cT.id; i++) await call(gm, 'init:next', {}), await wait(20);
  check(!T().turnUsed.a && !T().turnUsed.b, 'na vez do personagem, ação e ação bônus voltam');
  check((await call(p, 'character:update', { id: cT.id, patch: { race: 'Aasimar' } })).ok && (await wait(30), T().raceId === '' && T().race === 'Aasimar' && T().attrs.cha === 10),
    'raça escrita à mão tira a da lista e desfaz o que ela deu');
  check((await call(p, 'character:update', { id: cT.id, patch: { extraBoxes: [{ title: 'Aliados', text: 'Guilda dos ferreiros' }] } })).ok && (await wait(30), T().extraBoxes[0].title === 'Aliados'),
    'caixa de texto extra é salva');

  // ---------- v6.7: importar ficha (arquivo do Tábula ou ficha oficial lida no navegador)
  await call(p, 'character:race', { id: cT.id, raceId: 'anao-colina' });
  await call(p, 'item:save', { charId: cT.id, item: { name: 'Machado de batalha', kind: 'arma', dmg: '1d8', dmgType: 'cortante' } });
  await wait(40);
  const exported = JSON.parse(JSON.stringify(T()));
  const imp = await call(gm, 'character:import', { data: { ...exported, name: 'Cópia do Tharkino', ownerId: 'xyz' } });
  await wait(40);
  const cp = gm.last.characters.find((c) => c.id === imp.id);
  check(imp.ok && cp && cp.name === 'Cópia do Tharkino' && cp.ownerId === null && cp.raceId === 'anao-colina' && cp.attrs.con === T().attrs.con
    && cp.items.length === T().items.length && cp.extraBoxes[0]?.title === 'Aliados' && cp.id !== cT.id,
    'mestre importa a ficha como personagem novo (raça, atributos, itens, caixas), sem dono');
  await call(gm, 'character:race', { id: imp.id, raceId: 'humano' });
  await wait(30);
  check(gm.last.characters.find((c) => c.id === imp.id).attrs.con === T().attrs.con - 2 + 1, 'a ficha importada lembra o que a raça deu (trocar desfaz certo)');
  check(!(await call(p, 'character:import', { data: { name: 'X' } })).ok, 'jogador não cria personagem importando');
  check(!(await call(p, 'character:import', { id: imp.id, data: { name: 'X' } })).ok, 'jogador não substitui ficha de outro');
  check((await call(p, 'character:import', { id: cT.id, data: { name: 'Tharkino II', attrs: { str: 18 }, ownerId: 'zzz', aspect: { name: 'hack' } } })).ok
    && (await wait(30), T().name === 'Tharkino II' && T().attrs.str === 18 && T().ownerId === pat.id && T().aspect.name !== 'hack'),
    'jogador substitui a própria ficha; dono e aspecto do mestre ficam');
  check(!(await call(gm, 'character:import', { data: { name: 'Nave', ds: { access: 'A' } } })).ok, 'ficha do Deep Space não entra em campanha de D&D');
  await call(gm, 'character:delete', { id: imp.id });

  // ---------- v6.8: efeitos de ataques e magias no mapa
  await call(gm, 'scene:activate', { id: sc.id });
  const ogreM = await call(gm, 'monster:create', { name: 'Ogro de teste', ac: 11, hp: 60, attrs: { str: 19, dex: 8, con: 16, int: 5, wis: 7, cha: 7 }, resistances: 'fogo' });
  const ogre = await call(gm, 'token:create', { sceneId: sc.id, monsterId: ogreM.id, x: 140, y: 0 });
  const hid = await call(gm, 'token:create', { sceneId: sc.id, name: 'Escondido', x: 700, y: 700, hp: 5, hidden: true });
  await call(p, 'character:update', { id: cT.id, patch: { class: 'Mago', level: 5, attrs: { str: 10, dex: 14, con: 12, int: 18, wis: 10, cha: 10 }, slots: [{ max: 4, used: 0 }, { max: 3, used: 0 }, { max: 2, used: 0 }], spellbook: [{ id: 'fireball', name: 'Bola de Fogo', level: 3 }] } });
  await wait(40);
  const fxSeen = [];
  gm.on('fx', (e) => fxSeen.push(e));
  const at = await call(p, 'fx:attack', { charId: cT.id, name: 'Adaga', toHit: 40, damage: '1d4+2', dmgType: 'perfurante', targets: [ogre.id] });
  await wait(60);
  const pend = () => gm.last.fxPending || [];
  check(at.ok && at.results[0] && fxSeen.some((e) => e.kind === 'ranged' && e.targets[0].to === ogre.id),
    'jogador ataca um token: a mesa rola contra a CA e todos veem o efeito');
  check(!at.results[0].hit || pend().some((e) => e.tokenId === ogre.id && e.kind === 'damage' && e.amount >= 3), 'o dano do acerto espera o mestre aplicar');
  check(!p.last.fxPending, 'só o mestre vê os efeitos para aplicar');
  check(!(await call(p, 'fx:attack', { charId: cT.id, name: 'Adaga', toHit: 5, damage: '1d4', targets: [hid.id] })).ok, 'jogador não mira em token escondido');
  check(!(await call(p, 'fx:apply', { id: 'all' })).ok, 'só o mestre aplica');
  const hp0 = gm.last.scene.tokens.find((t) => t.id === ogre.id).hp;
  const dmgTotal = pend().filter((e) => e.tokenId === ogre.id).reduce((s, e) => s + e.amount, 0);
  if (pend().length) await call(gm, 'fx:apply', { id: 'all', mode: 'full' });
  await wait(40);
  check(gm.last.scene.tokens.find((t) => t.id === ogre.id).hp === hp0 - dmgTotal && !pend().length, 'aplicar tira os PV do token e limpa a lista');
  const pt = { x: 140 + 35, y: 35 };
  const fbR = await call(p, 'fx:spell', { charId: cT.id, spellId: 'fireball', slot: 3, point: pt });
  await wait(60);
  const fbPend = pend().filter((e) => e.tokenId === ogre.id);
  check(fbR.ok && T().slots[2].used === 1 && fbPend.length <= 1 && (fbPend[0] ? fbPend[0].suggest === 'half' && /resistência/.test(fbPend[0].note) : true),
    'Bola de Fogo: gasta o espaço de 3º círculo, o ogro rola a resistência e a resistência a fogo sugere metade');
  check(fxSeen.some((e) => e.kind === 'burst' && e.point && e.area?.size === 6), 'a explosão aparece no ponto escolhido, com o tamanho da área');
  await call(p, 'fx:spell', { charId: cT.id, spellId: 'fireball', slot: 3, point: pt });
  check(!(await call(p, 'fx:spell', { charId: cT.id, spellId: 'fireball', slot: 3, point: pt })).ok, 'sem espaços de 3º círculo, não conjura');
  await call(gm, 'fx:apply', { id: 'all', mode: 'skip' });
  await call(gm, 'rules:set', { fxAuto: true });
  const hp1 = gm.last.scene.tokens.find((t) => t.id === ogre.id).hp;
  await call(p, 'fx:attack', { charId: cT.id, name: 'Adaga', toHit: 40, damage: '10', targets: [ogre.id] });
  await wait(40);
  const hp2 = gm.last.scene.tokens.find((t) => t.id === ogre.id).hp;
  check(!pend().length && (hp2 === hp1 - 10 || hp2 === hp1 - 20 || hp2 === hp1), 'com "aplicar sozinho", o dano entra direto');
  check(gm.last.rules.hp && gm.last.rules.fxAuto === true, 'mudar uma regra não apaga a outra');
  await call(gm, 'rules:set', { fxAuto: false });
  const tT2 = gm.last.scene.tokens.find((t) => t.characterId === cT.id);
  check((await call(gm, 'fx:attack', { tokenId: ogre.id, name: 'Clava grande', toHit: 6, damage: '2d8+4', targets: [tT2.id] })).ok, 'o mestre ataca com o monstro um personagem');

  // ---------- v6.9: resumo da sessão com IA (Groq de mentira)
  check(!(await call(p, 'ai:config', { key: 'gsk_x' })).ok, 'só o mestre configura a IA');
  check(!(await call(gm, 'ai:config', { key: 'não é chave' })).ok, 'chave com cara errada é recusada');
  await call(gm, 'ai:config', { key: 'gsk_teste_1234567890abcdefghij' });
  await wait(30);
  check(gm.last.ai.hasKey && gm.last.ai.keyHint === '…ghij' && !JSON.stringify(gm.last).includes('gsk_teste') && !p.last.ai,
    'a chave fica no servidor: o mestre só vê o final dela, o jogador não vê nada');
  const t0 = Date.now() - 3600e3;
  await call(p, 'chat:send', { text: 'Vamos entrar na caverna do ogro!' });
  await call(gm, 'ai:test');
  for (let i = 0; i < 40 && gm.last.ai.job?.status === 'rodando'; i++) await wait(100);
  check(gm.last.ai.job.status === 'ok' && groqLog.length >= 2 && groqLog[0].url.endsWith('/chat/completions'), 'testar a conexão espera o limite da Groq (429) e tenta de novo');
  const rec = await call(gm, 'ai:recording:new', { name: 'Sessão 12' });
  const fd = new FormData();
  fd.append('rec', rec.id);
  fd.append('file', new Blob([Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(2000)])]), 'parte.webm');
  const up = await fetch(URL + '/api/ai/audio', { method: 'POST', headers: { 'x-token': setup.body.token }, body: fd });
  check(up.ok, 'o mestre envia uma parte do áudio');
  const fd2 = new FormData(); fd2.append('rec', rec.id); fd2.append('file', new Blob([Buffer.from('não é áudio nenhum')]), 'x.webm');
  check((await fetch(URL + '/api/ai/audio', { method: 'POST', headers: { 'x-token': setup.body.token }, body: fd2 })).status === 400, 'arquivo que não é áudio é recusado');
  const fd3 = new FormData(); fd3.append('rec', rec.id); fd3.append('file', new Blob([Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0])]), 'x.webm');
  check((await fetch(URL + '/api/ai/audio', { method: 'POST', headers: { 'x-token': lp.body.token }, body: fd3 })).status === 403, 'jogador não envia áudio');
  for (let i = 0; i < 40 && gm.last.ai.recs[0].chunks[0]?.status !== 'ok'; i++) await wait(100);
  const recV = gm.last.ai.recs[0];
  check(recV.chunks[0].status === 'ok' && recV.seconds === 13 && /machado/.test(recV.live), 'a parte é transcrita e o trecho aparece ao vivo para o mestre');
  check(groqLog.some((g) => g.url.endsWith('/audio/transcriptions') && /Tharkino|Patrique/.test(g.text)), 'a transcrição recebe os nomes da mesa para acertar a grafia');
  const txt = await (await fetch(URL + `/api/ai/text/${rec.id}`, { headers: { 'x-token': setup.body.token } })).text();
  check(/\[0:00:04\] Eu ataco com o machado!/.test(txt), 'a transcrição sai com a hora de cada trecho');
  await call(gm, 'ai:separate', { id: rec.id });
  for (let i = 0; i < 40 && gm.last.ai.job?.status === 'rodando'; i++) await wait(100);
  const sep = await (await fetch(URL + `/api/ai/text/${rec.id}?kind=sep`, { headers: { 'x-token': setup.body.token } })).text();
  check(gm.last.ai.job.status === 'ok' && /^Mestre: O ogro avança/m.test(sep), 'a IA separa quem fala');
  const nComp = gm.last.compendium.length;
  await call(gm, 'ai:recap', { from: t0, to: Date.now(), recId: rec.id });
  for (let i = 0; i < 40 && gm.last.ai.job?.status === 'rodando'; i++) await wait(100);
  const page = gm.last.compendium.find((x) => x.id === gm.last.ai.job.pageId);
  const lastAsk = groqLog.filter((g) => g.url.endsWith('/chat/completions')).pop().text;
  check(page && gm.last.compendium.length === nComp + 1 && page.visibility === 'gm' && page.category === 'Sessões' && /^RESUMO/.test(page.body) && !/\*\*|##/.test(page.body),
    'o resumo vira página do compêndio, só do mestre, sem Markdown');
  check(/caverna do ogro/.test(lastAsk) && /Mestre: O ogro avança/.test(lastAsk), 'o resumo usa o chat e a transcrição separada');
  check(!(p.last.compendium || []).some((x) => x.id === page.id), 'o jogador não vê o resumo antes de o mestre publicar');
  await call(gm, 'ai:publish', { pageId: page.id });
  await wait(40);
  check(p.last.journal[0]?.title === page.title, 'publicar põe o resumo no diário do grupo');
  check(!(await call(p, 'ai:recap', {})).ok, 'só o mestre pede resumo');
  await call(gm, 'ai:recording:delete', { id: rec.id });

  a.close();
  gm.close(); p.close();
  server.close();
  require('../server/store').flush();
  console.log(`\n${ok} verificações passaram.`);
  process.exit(0);
})().catch((e) => { console.error('FALHOU:', e.message); process.exit(1); });
