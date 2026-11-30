// Monta a galeria de miniaturas 3D prontas (public/modelos/galeria/*.glb e public/data/galeria.json)
// a partir de pacotes CC0 (domínio público):
//   - KayKit Adventurers e Skeletons (Kay Lousberg) — https://github.com/KayKit-Game-Assets
//   - Quaternius (Ultimate Modular Men/Women, Cyberpunk Game Kit, Easy Enemy) — https://quaternius.com
// Para cada modelo: fica só com as animações que a Vista 3D usa (Idle, Walk, Death), ajusta a pose
// (os personagens modulares vêm de braços abertos), muda as cores quando pedido (as versões de terror
// do Deep Space) e comprime a malha (meshopt). Uso:
//   cd tools/galeria && npm install
//   node montar.mjs <kaykit-adventures> <kaykit-skeletons> <pasta glb do quaternius-showcase>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, resample, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import { mat4, quat } from 'gl-matrix';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../public/modelos/galeria');
const DATA = path.resolve(HERE, '../../public/data/galeria.json');
const [ADV, SKE, QUA] = process.argv.slice(2);
if (!QUA) { console.error('uso: node montar.mjs <kaykit-adventures> <kaykit-skeletons> <quaternius glb>'); process.exit(1); }
const adv = (n) => path.join(ADV, 'addons/kaykit_character_pack_adventures/Characters/gltf', n + '.glb');
const ske = (n) => path.join(SKE, 'addons/kaykit_character_pack_skeletons/Characters/gltf', n + '.glb');
const qua = (p) => path.join(QUA, p + '.glb');

// ------------------------------------------------------------------ poses
// Rotações em torno dos eixos do mundo (o modelo olha para +Z; a esquerda dele é +X), em ordem
const ARMS_DOWN = [['UpperArm.L', 'z', -72], ['UpperArm.R', 'z', 72], ['LowerArm.L', 'x', 12], ['LowerArm.R', 'x', 12]];
const INFECTED = [
  ['Chest', 'x', 24], ['Neck', 'x', 10], ['Head', 'x', 20], ['Head', 'z', -24],
  ['UpperArm.L', 'y', -84], ['UpperArm.R', 'y', 80], ['UpperArm.L', 'x', 6], ['UpperArm.R', 'x', 16],
  ['LowerArm.L', 'x', 14], ['LowerArm.R', 'x', 24],
];

// ------------------------------------------------------------------ cores
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k, c[3]];
const gray = (c, k = 1) => { const g = (c[0] + c[1] + c[2]) / 3; return [g * k, g * k, g * k, c[3]]; };
// (cores em espaço linear, como no glTF)
const INFECTED_COLORS = (name, c) => {
  if (/skin/i.test(name)) return { color: [0.15, 0.17, 0.12, 1] };                           // pele cinza-esverdeada
  if (/^eye$/i.test(name)) return { color: [0.9, 0.05, 0.03, 1], emissive: [1, 0.08, 0.02] }; // olhos acesos
  return { color: [...gray(c, 0.35).slice(0, 3).map((x, i) => x + c[i] * 0.15), 1] };          // roupa suja e apagada
};
const FLESH = (name, c) => {
  const [r, g, b] = c;
  if (r > 0.2 && g < 0.05) return { color: [1, 0.1, 0.03, 1], emissive: [1, 0.12, 0.03] };   // olhos vermelhos
  if (r > 0.3 && g > 0.2) return { color: [0.3, 0.05, 0.04, 1] };                            // carne exposta
  return { color: [0.03, 0.02, 0.018, 1] };                                                    // couro quase preto
};
const HULL = (name, c) => {
  const [r, g, b] = c;
  if (r > 0.5 && g < 0.05) return { color: [1, 0.2, 0.04, 1], emissive: [1, 0.25, 0.04] };    // sensor
  if (r > 0.6 && g > 0.3 && b < 0.2) return { color: [0.36, 0.17, 0.03, 1] };                  // pintura de alerta gasta
  if (r > 0.7) return { color: [0.13, 0.14, 0.15, 1] };                                         // bordas
  if (r > 0.4) return { color: [0.06, 0.065, 0.07, 1] };                                        // casco
  return null;
};

// ------------------------------------------------------------------ o catálogo
// sys: dnd5e | deepspace; kind: heroi | criatura; anim: [idle, walk, death] (regex) ou null (estática)
const KK = ['^Idle$', '^Walking_A$', '^Death_A$'];
const CATALOG = [
  // D&D 5e — KayKit (Kay Lousberg)
  { id: 'cavaleiro', name: 'Cavaleiro', sys: 'dnd5e', kind: 'heroi', src: adv('Knight'), anim: KK, credit: 'KayKit · Kay Lousberg' },
  { id: 'maga', name: 'Maga', sys: 'dnd5e', kind: 'heroi', src: adv('Mage'), anim: KK, credit: 'KayKit · Kay Lousberg' },
  { id: 'ladina', name: 'Ladina', sys: 'dnd5e', kind: 'heroi', src: adv('Rogue'), anim: KK, credit: 'KayKit · Kay Lousberg' },
  { id: 'patrulheira', name: 'Patrulheira encapuzada', sys: 'dnd5e', kind: 'heroi', src: adv('Rogue_Hooded'), anim: KK, credit: 'KayKit · Kay Lousberg' },
  { id: 'barbaro', name: 'Bárbaro', sys: 'dnd5e', kind: 'heroi', src: adv('Barbarian'), anim: KK, credit: 'KayKit · Kay Lousberg' },
  { id: 'esqueleto-guerreiro', name: 'Esqueleto guerreiro', sys: 'dnd5e', kind: 'criatura', src: ske('Skeleton_Warrior'), anim: KK, credit: 'KayKit · Kay Lousberg' },
  { id: 'esqueleto-mago', name: 'Esqueleto mago', sys: 'dnd5e', kind: 'criatura', src: ske('Skeleton_Mage'), anim: KK, credit: 'KayKit · Kay Lousberg' },
  { id: 'esqueleto-lacaio', name: 'Esqueleto lacaio', sys: 'dnd5e', kind: 'criatura', src: ske('Skeleton_Minion'), anim: ['^Idle$', '^Walking_D_Skeletons$', '^Death_A$'], credit: 'KayKit · Kay Lousberg' },
  { id: 'esqueleto-ladino', name: 'Esqueleto ladino', sys: 'dnd5e', kind: 'criatura', src: ske('Skeleton_Rogue'), anim: KK, credit: 'KayKit · Kay Lousberg' },
  { id: 'aranha-gigante', name: 'Aranha gigante', sys: 'dnd5e', kind: 'criatura', src: qua('easy_enemies_pack/Spider'), anim: ['Spider_Idle', 'Spider_Walk', 'Spider_Death'], credit: 'Quaternius' },
  { id: 'rato-gigante', name: 'Rato gigante', sys: 'dnd5e', kind: 'criatura', src: qua('easy_enemies_pack/Rat'), anim: ['Rat_Idle', 'Rat_Walk', 'Rat_Death'], credit: 'Quaternius' },
  { id: 'serpente', name: 'Serpente', sys: 'dnd5e', kind: 'criatura', src: qua('easy_enemies_pack/Snake_angry'), anim: ['Snake_Idle', 'Snake_Walk', null], credit: 'Quaternius' },
  // Deep Space — tripulação (Quaternius, braços para baixo)
  { id: 'astronauta', name: 'Astronauta', sys: 'deepspace', kind: 'heroi', src: qua('modular_men/Spacesuit'), pose: ARMS_DOWN, credit: 'Quaternius' },
  { id: 'tecnica', name: 'Técnica', sys: 'deepspace', kind: 'heroi', src: qua('modular_women/SciFi'), pose: ARMS_DOWN, credit: 'Quaternius' },
  { id: 'operario', name: 'Operário de carga', sys: 'deepspace', kind: 'heroi', src: qua('modular_men/Worker'), pose: ARMS_DOWN, credit: 'Quaternius' },
  { id: 'seguranca', name: 'Segurança', sys: 'deepspace', kind: 'heroi', src: qua('modular_men/Swat'), pose: ARMS_DOWN, credit: 'Quaternius' },
  { id: 'chefe-de-bordo', name: 'Chefe de bordo', sys: 'deepspace', kind: 'heroi', src: qua('modular_men/Suit'), pose: ARMS_DOWN, credit: 'Quaternius' },
  // Deep Space — o que anda pelos corredores
  { id: 'infectado', name: 'Tripulante infectado', sys: 'deepspace', kind: 'criatura', src: qua('modular_men/Worker'), pose: INFECTED, colors: INFECTED_COLORS, credit: 'Quaternius (cores e pose da Tábula)' },
  { id: 'infectada', name: 'Técnica infectada', sys: 'deepspace', kind: 'criatura', src: qua('modular_women/SciFi'), pose: INFECTED, colors: INFECTED_COLORS, credit: 'Quaternius (cores e pose da Tábula)' },
  { id: 'rastejante', name: 'Rastejante', sys: 'deepspace', kind: 'criatura', src: qua('easy_enemies_pack/Spider'), anim: ['Spider_Idle', 'Spider_Walk', 'Spider_Death'], colors: FLESH, credit: 'Quaternius (cores da Tábula)' },
  { id: 'rato-do-porao', name: 'Rato do porão', sys: 'deepspace', kind: 'criatura', src: qua('easy_enemies_pack/Rat'), anim: ['Rat_Idle', 'Rat_Walk', 'Rat_Death'], colors: FLESH, credit: 'Quaternius (cores da Tábula)' },
  { id: 'drone', name: 'Drone de segurança', sys: 'deepspace', kind: 'criatura', src: qua('cyberpunk_pack/Enemy_Flying'), anim: ['\\|Idle$', '\\|Walk$', '\\|Dead$'], colors: HULL, credit: 'Quaternius (cores da Tábula)' },
  { id: 'robo-de-carga', name: 'Robô de carga', sys: 'deepspace', kind: 'criatura', src: qua('cyberpunk_pack/Enemy_Large'), anim: ['\\|Idle$', '\\|Walk$', '\\|Death$'], colors: HULL, credit: 'Quaternius (cores da Tábula)' },
  { id: 'sentinela', name: 'Sentinela', sys: 'deepspace', kind: 'criatura', src: qua('cyberpunk_pack/Enemy_2Legs'), anim: ['\\|Idle$', '\\|Walk$', '\\|Death$'], colors: HULL, credit: 'Quaternius (cores da Tábula)' },
];

// ------------------------------------------------------------------ passos
// apagar uma animação não apaga os canais e amostras dela (e os dados continuariam no arquivo)
function dropAnimation(a) {
  a.listChannels().forEach((c) => c.dispose());
  a.listSamplers().forEach((s) => s.dispose());   // os dados (accessors) saem no prune, se ninguém mais usar
  a.dispose();
}
function keepAnimations(doc, anim) {
  const root = doc.getRoot();
  const names = ['Idle', 'Walk', 'Death'];
  const keep = new Set();
  (anim || []).forEach((re, i) => {
    if (!re) return;
    const a = root.listAnimations().find((x) => new RegExp(re).test(x.getName()));
    if (!a) throw new Error(`animação ${re} não encontrada`);
    a.setName(names[i]);
    keep.add(a);
  });
  for (const a of root.listAnimations()) if (!keep.has(a)) dropAnimation(a);
}

const AXIS = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
function worldRot(node) {
  const q = quat.create();
  const m = mat4.clone(node.getWorldMatrix());
  mat4.getRotation(q, m);
  return quat.normalize(q, q);
}
function applyPose(doc, steps) {
  const nodes = doc.getRoot().listNodes();
  for (const [bone, axis, deg] of steps) {
    const n = nodes.find((x) => x.getName() === bone);
    if (!n) throw new Error(`osso ${bone} não encontrado`);
    const parent = n.getParentNode();
    const W = worldRot(n);
    const P = parent ? worldRot(parent) : quat.create();
    const D = quat.setAxisAngle(quat.create(), AXIS[axis], (deg * Math.PI) / 180);
    const target = quat.multiply(quat.create(), D, W);                     // nova rotação no mundo
    const local = quat.multiply(quat.create(), quat.invert(quat.create(), P), target);
    n.setRotation(Array.from(quat.normalize(local, local)));
  }
  // uma pose fixa: as animações (se houver) desfariam a pose
  for (const a of doc.getRoot().listAnimations()) dropAnimation(a);
}

function recolor(doc, fn) {
  for (const m of doc.getRoot().listMaterials()) {
    const r = fn(m.getName(), m.getBaseColorFactor());
    if (!r) continue;
    if (r.color) m.setBaseColorFactor(r.color);
    if (r.emissive) m.setEmissiveFactor(r.emissive);
  }
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
});
await MeshoptEncoder.ready;
fs.mkdirSync(OUT, { recursive: true });
const list = [];
let total = 0;
for (const it of CATALOG) {
  const doc = await io.read(it.src);
  keepAnimations(doc, it.anim);
  if (it.pose) applyPose(doc, it.pose);
  if (it.colors) recolor(doc, it.colors);
  await doc.transform(resample(), prune(), dedup(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const file = path.join(OUT, it.id + '.glb');
  await io.write(file, doc);
  const size = fs.statSync(file).size;
  total += size;
  const anims = doc.getRoot().listAnimations().map((a) => a.getName());
  console.log(`${it.id.padEnd(22)} ${(size / 1024).toFixed(0).padStart(5)} KB  ${anims.join(', ') || 'estática'}`);
  list.push({ id: it.id, name: it.name, sys: it.sys, kind: it.kind, url: `/modelos/galeria/${it.id}.glb`, thumb: `/modelos/galeria/${it.id}.webp`, credit: it.credit, anims });
}
fs.writeFileSync(DATA, JSON.stringify({ _licenca: 'Modelos CC0 (domínio público): KayKit (Kay Lousberg, kaylousberg.com) e Quaternius (quaternius.com).', modelos: list }, null, 1));
console.log(`\n${list.length} modelos, ${(total / 1024 / 1024).toFixed(1)} MB`);
