// Dados 3D: a cada rolagem, os dados caem na tela de todo mundo que recebe aquela rolagem.
// O resultado é sorteado no servidor, como sempre; a animação só escolhe um caminho que termina
// com o número certo virado para cima. Cada jogador escolhe a cor, a cor dos números e o material
// dos próprios dados (🎨 Meus dados, na aba de dados), e todos veem os dados dele daquele jeito.
// Este arquivo (e o three.js) só é carregado na primeira rolagem com os dados 3D ligados.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SUPPORTED, diceFromRoll, dieEvents, spinEvents, playEvents } from './dice-sound.js';

export { SUPPORTED, diceFromRoll };
const MAX_DICE = 14;               // numa rolagem grande (10d6…), só os primeiros caem na tela
// quanto tempo os dados ficam parados depois de cair (ms); exportado para os testes poderem segurar a cena
export const tuning = { hold: 1700 };
const FADE = 450;

// ------------------------------------------------------------------ formas
const PHI = (1 + Math.sqrt(5)) / 2;
const COS36 = Math.cos(Math.PI / 5);
function shapeVerts(sides) {
  switch (sides) {
    case 4: return [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
    case 6: { const v = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) v.push([x, y, z]); return v; }
    case 8: return [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    case 10: {
      // trapezoedro pentagonal: dois vértices nas pontas e um anel em zigue-zague. A altura do anel
      // sai da conta que deixa cada face (uma "pipa") plana.
      const h = 1.05, e = h * (1 - COS36) / (1 + COS36);
      const v = [[0, h, 0], [0, -h, 0]];
      for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5; v.push([Math.cos(a), k % 2 ? -e : e, Math.sin(a)]); }
      return v;
    }
    case 12: {
      const v = [], a = 1 / PHI, b = PHI;
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) v.push([x, y, z]);
      for (const i of [-1, 1]) for (const j of [-1, 1]) v.push([0, i * a, j * b], [i * a, j * b, 0], [i * b, 0, j * a]);
      return v;
    }
    case 20: {
      const v = [];
      for (const i of [-1, 1]) for (const j of [-1, 1]) v.push([0, i, j * PHI], [i, j * PHI, 0], [i * PHI, 0, j]);
      return v;
    }
  }
  return null;
}
// tamanho de cada dado (raio da esfera que passa pelos vértices), para todos parecerem da mesma família
const RADIUS = { 4: 1.25, 6: 1.0, 8: 1.12, 10: 1.08, 12: 1.1, 20: 1.12 };

// Faces de um poliedro convexo a partir dos vértices (poucos vértices: dá para testar todos os planos)
function hull(V) {
  const n = V.length, eps = 1e-6, faces = [], seen = new Set();
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    let nn = cross(sub(V[j], V[i]), sub(V[k], V[i]));
    const len = Math.hypot(...nn);
    if (len < eps) continue;
    nn = nn.map((x) => x / len);
    let d = dot(nn, V[i]), pos = 0, neg = 0;
    const on = [];
    for (let m = 0; m < n; m++) {
      const s = dot(nn, V[m]) - d;
      if (s > eps) pos++; else if (s < -eps) neg++; else on.push(m);
    }
    if (pos && neg) continue;
    if (pos) { nn = nn.map((x) => -x); d = -d; }
    const key = on.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    // vértices da face em volta do centro, no sentido anti-horário visto de fora
    const c = [0, 1, 2].map((ax) => on.reduce((s, m) => s + V[m][ax], 0) / on.length);
    const a0 = sub(V[on[0]], c), al = Math.hypot(...a0), ax = a0.map((x) => x / al), bx = cross(nn, ax);
    on.sort((p, q) => {
      const P = sub(V[p], c), Q = sub(V[q], c);
      return Math.atan2(dot(P, bx), dot(P, ax)) - Math.atan2(dot(Q, bx), dot(Q, ax));
    });
    faces.push({ idx: on, normal: nn, center: c });
  }
  return faces;
}

// Monta a forma de um dado: geometria com um grupo (e um material) por face, e para cada valor
// a direção que precisa ficar para cima e a direção "de cima" do número (para ele ficar legível)
const shapes = new Map();
function shape(sides) {
  if (shapes.has(sides)) return shapes.get(sides);
  const raw = shapeVerts(sides);
  const maxLen = Math.max(...raw.map((v) => Math.hypot(...v)));
  const V = raw.map((v) => v.map((x) => (x / maxLen) * RADIUS[sides]));
  const faces = hull(V);
  const vec = (a) => new THREE.Vector3(...a);

  // valores: faces opostas somam (lados + 1), como num dado de verdade; no d4 o valor é do vértice
  if (sides === 4) faces.forEach((f) => { f.labels = f.idx.map((m) => m + 1); });
  else {
    let next = 1;
    for (const f of faces) {
      if (f.value) continue;
      const opp = faces.find((g) => !g.value && g !== f && vec(g.normal).dot(vec(f.normal)) < -0.999);
      f.value = next;
      if (opp) opp.value = sides + 1 - next;
      next++;
    }
  }

  const pos = [], uv = [], groups = [];
  for (const f of faces) {
    const N = vec(f.normal), C = vec(f.center);
    const pts = f.idx.map((m) => vec(V[m]));
    // "para cima" do número: no quadrado, para o meio de uma aresta; na pipa do d10, para a ponta;
    // nos triângulos e pentágonos, para um vértice
    let up;
    if (sides === 6) up = pts[0].clone().add(pts[1]).multiplyScalar(0.5).sub(C);
    else up = pts.reduce((best, p) => (p.distanceTo(C) > best.distanceTo(C) + 1e-6 ? p : best), pts[0]).clone().sub(C);
    up.normalize();
    const right = up.clone().cross(N).normalize();
    const s = Math.max(...pts.map((p) => p.distanceTo(C))) * 1.02;
    f.up = up; f.N = N; f.s = s;
    f.uvOf = (p) => [0.5 + p.clone().sub(C).dot(right) / (2 * s), 0.5 + p.clone().sub(C).dot(up) / (2 * s)];
    const start = pos.length / 3;
    for (let t = 1; t < pts.length - 1; t++) {
      for (const p of [pts[0], pts[t], pts[t + 1]]) { pos.push(p.x, p.y, p.z); uv.push(...f.uvOf(p)); }
    }
    groups.push([start, pos.length / 3 - start]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  groups.forEach(([st, cnt], i) => geo.addGroup(st, cnt, i));
  const edges = new THREE.EdgesGeometry(geo, 1);

  // orientação final de cada valor: a face (ou, no d4, o vértice) para cima e o número de pé
  const target = new Map();
  const basis = (up, n) => new THREE.Matrix4().makeBasis(up.clone().cross(n).normalize(), up, n);
  const world = basis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0));
  if (sides === 4) {
    for (let m = 0; m < 4; m++) {
      const n = vec(V[m]).normalize();
      const other = vec(V[(m + 1) % 4]);
      const u = other.clone().sub(n.clone().multiplyScalar(other.dot(n))).normalize().negate();
      target.set(m + 1, new THREE.Quaternion().setFromRotationMatrix(world.clone().multiply(basis(u, n).invert())));
    }
  } else {
    for (const f of faces) {
      target.set(f.value, new THREE.Quaternion().setFromRotationMatrix(world.clone().multiply(basis(f.up, f.N).invert())));
    }
  }
  const out = { sides, V: V.map(vec), faces, geo, edges, target };
  shapes.set(sides, out);
  return out;
}

// ------------------------------------------------------------------ aparência
export const MATERIALS = [
  ['plastico', 'Plástico'], ['metal', 'Metal'], ['cristal', 'Cristal'], ['pedra', 'Pedra'], ['neon', 'Neon'],
];
export const PRESETS = [
  { id: 'jogador', name: 'Minha cor', body: null, ink: null, mat: 'plastico' },
  { id: 'marfim', name: 'Marfim', body: '#efe4cc', ink: '#2b2016', mat: 'plastico' },
  { id: 'obsidiana', name: 'Obsidiana', body: '#17141d', ink: '#e0b44c', mat: 'pedra' },
  { id: 'ouro', name: 'Ouro', body: '#d4a73a', ink: '#2a1b06', mat: 'metal' },
  { id: 'rubi', name: 'Rubi', body: '#b3122e', ink: '#fff4e0', mat: 'cristal' },
  { id: 'gelo', name: 'Gelo', body: '#9fdcf0', ink: '#0d2a3a', mat: 'cristal' },
  { id: 'jade', name: 'Jade', body: '#2f8a63', ink: '#f2f7e8', mat: 'pedra' },
  { id: 'casco', name: 'Casco da nave', body: '#1a232b', ink: '#f0a43a', mat: 'neon' },
];
const lum = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
// Estilo completo de quem rolou: o que ele escolheu ou, por padrão, a cor dele na mesa
export function resolveStyle(dice, userColor) {
  const body = dice?.body || userColor || '#e0b44c';
  const ink = dice?.ink || (lum(body) > 0.3 ? '#1b1520' : '#fbf6ea');
  const mat = MATERIALS.some(([k]) => k === dice?.mat) ? dice.mat : 'plastico';
  return { body, ink, mat };
}

let fontFamily = 'Source Sans 3';
const TEX = 256;
function faceCanvas(f, sides, style, value, glowOnly) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = TEX;
  const g = cv.getContext('2d');
  g.fillStyle = glowOnly ? '#000' : style.body;
  g.fillRect(0, 0, TEX, TEX);
  if (!glowOnly && style.mat === 'pedra') {
    // pintinhas de pedra
    for (let i = 0; i < 260; i++) {
      g.fillStyle = Math.random() < 0.5 ? '#ffffff18' : '#00000022';
      const r = Math.random() * 2.2 + 0.4;
      g.beginPath(); g.arc(Math.random() * TEX, Math.random() * TEX, r, 0, 7); g.fill();
    }
  }
  g.fillStyle = style.ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const draw = (text, x, y, size, rot = 0) => {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.font = `700 ${size}px "${fontFamily}", sans-serif`;
    g.fillText(text, 0, size * 0.04);
    if (text === '6' || text === '9') g.fillRect(-size * 0.22, size * 0.42, size * 0.44, Math.max(2, size * 0.07));
    g.restore();
  };
  if (sides === 4) {
    // no d4 vale o número do vértice de cima: cada face mostra os três, cada um de pé para o seu canto
    f.idx.forEach((m, i) => {
      const [u, v] = f.uvOf(shape(4).V[m]);
      const x = TEX / 2 + (u * TEX - TEX / 2) * 0.58, y = TEX / 2 + ((1 - v) * TEX - TEX / 2) * 0.58;
      draw(String(f.labels[i]), x, y, TEX * 0.25, Math.atan2(x - TEX / 2, -(y - TEX / 2)));
    });
  } else {
    const label = value;
    const base = { 6: 0.52, 8: 0.42, 10: 0.4, 12: 0.46, 20: 0.4 }[sides];
    const size = TEX * base * (label.length > 1 ? 0.78 : 1);
    // na pipa do d10 o número fica um pouco para o lado largo
    const y = TEX / 2 + (sides === 10 ? TEX * 0.08 : sides === 8 || sides === 20 ? TEX * 0.05 : 0);
    draw(label, TEX / 2, y, size);
  }
  return cv;
}

let renderer = null, anisotropy = 1;
const matCache = new Map();
// Materiais de um dado (um por face) para um estilo; o d100 usa dois d10 com rótulos próprios
function materials(sides, style, kind) {
  const key = `${sides}|${kind}|${style.body}|${style.ink}|${style.mat}|${fontFamily}`;
  if (matCache.has(key)) return matCache.get(key);
  const sh = shape(sides);
  const label = (f) => {
    if (kind === 'tens') return String(((f.value % 10) * 10)).padStart(2, '0');
    if (kind === 'units') return String(f.value % 10);
    return String(f.value);
  };
  const tex = (cv) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    return t;
  };
  const mats = sh.faces.map((f) => {
    const map = tex(faceCanvas(f, sides, style, sides === 4 ? null : label(f)));
    switch (style.mat) {
      case 'metal': return new THREE.MeshStandardMaterial({ map, metalness: 0.85, roughness: 0.3 });
      case 'cristal': return new THREE.MeshPhysicalMaterial({ map, roughness: 0.08, transparent: true, opacity: 0.88, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 0.45 });
      case 'pedra': return new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0 });
      case 'neon': return new THREE.MeshStandardMaterial({
        map, roughness: 0.45, metalness: 0.2,
        emissive: new THREE.Color(style.ink), emissiveIntensity: 1.6,
        emissiveMap: tex(faceCanvas(f, sides, { ...style, ink: '#fff' }, sides === 4 ? null : label(f), true)),
      });
      default: return new THREE.MeshPhysicalMaterial({ map, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.2 });
    }
  });
  const edge = new THREE.LineBasicMaterial({ color: new THREE.Color(style.body).multiplyScalar(0.45), transparent: true, opacity: 0.55 });
  const out = { mats, edge };
  matCache.set(key, out);
  while (matCache.size > 40) {           // não deixa a memória crescer com estilos antigos
    const [k, v] = matCache.entries().next().value;
    v.mats.forEach((m) => { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); });
    v.edge.dispose();
    matCache.delete(k);
  }
  return out;
}

// ------------------------------------------------------------------ cena da tela
let scene, camera, floor, sun, canvas, ppu = 34, running = false, fontReady = null;
const throws = [];

function ensureFonts() {
  const ds = document.body.dataset.system === 'deepspace';
  fontFamily = ds ? 'Chakra Petch' : 'Cinzel';
  if (!fontReady) {
    fontReady = Promise.all(['700 64px "Cinzel"', '700 64px "Chakra Petch"'].map((f) => document.fonts.load(f).catch(() => null)))
      .then(() => null);
  }
  return fontReady;
}

function setup() {
  if (renderer) return;
  canvas = document.createElement('canvas');
  canvas.className = 'dice3d';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const coarse = matchMedia('(pointer: coarse)').matches;
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  anisotropy = renderer.capabilities.getMaxAnisotropy();

  scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404050, 0.6));
  sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);
  floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.35 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  resize();
  window.addEventListener('resize', resize);
}

function resize() {
  if (!renderer) return;
  const w = window.innerWidth, h = window.innerHeight;
  ppu = w < 700 ? 30 : 42;
  renderer.setSize(w, h, false);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  camera.left = -w / 2 / ppu; camera.right = w / 2 / ppu;
  camera.top = h / 2 / ppu; camera.bottom = -h / 2 / ppu;
  camera.position.set(0, 40, 26);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();          // o raio de "onde cai" precisa da câmera já posicionada
  const span = Math.max(w, h) / ppu;
  sun.position.set(-span * 0.25, 40, span * 0.15);
  sun.target.position.set(0, 0, 0);
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 120 });
  sun.shadow.camera.updateProjectionMatrix();
}

// Ponto do chão que aparece num ponto da tela
const ray = new THREE.Raycaster();
const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function floorAt(px, py) {
  ray.setFromCamera(new THREE.Vector2((px / window.innerWidth) * 2 - 1, -(py / window.innerHeight) * 2 + 1), camera);
  return ray.ray.intersectPlane(ground, new THREE.Vector3()) || new THREE.Vector3();
}

// Onde os dados caem: no meio do mapa, se ele estiver na tela; senão, no meio da tela
function landingPoint() {
  const map = document.querySelector('#pane-map');
  const r = map && map.offsetParent ? map.getBoundingClientRect() : null;
  // a coluna da direita (ficha, dados…) fica por cima do mapa no computador: desconta
  const side = document.querySelector('.sidebar')?.getBoundingClientRect();
  const right = r && side && side.width && side.left > r.left + 200 ? Math.min(r.right, side.left) : r?.right;
  if (r && right - r.left > 200 && r.height > 200) return floorAt((r.left + right) / 2, r.top + r.height * 0.55);
  return floorAt(window.innerWidth / 2, window.innerHeight * 0.55);
}

const UP = new THREE.Vector3(0, 1, 0);
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion();
const easeOut = (t) => 1 - (1 - t) ** 3;

function lowestY(sh, q, scale) {
  let min = Infinity;
  for (const v of sh.V) { tmpV.copy(v).applyQuaternion(q); if (tmpV.y < min) min = tmpV.y; }
  return -min * scale;
}

// Onde fica o meio da área do mapa na tela (para o cartão do modo destaque)
export function centerScreen() {
  const map = document.querySelector('#pane-map');
  const r = map && map.offsetParent ? map.getBoundingClientRect() : null;
  const side = document.querySelector('.sidebar')?.getBoundingClientRect();
  const right = r && side && side.width && side.left > r.left + 200 ? Math.min(r.right, side.left) : r?.right;
  if (r && right - r.left > 200 && r.height > 200) return { x: (r.left + right) / 2, y: r.top + r.height * 0.45 };
  return { x: window.innerWidth / 2, y: window.innerHeight * 0.45 };
}

// Modo destaque (estilo Baldur's Gate 3): os dados flutuam grandes no meio da tela, giram e param
// com o resultado virado para quem olha.
function spinDice(dice, style) {
  const scr = centerScreen();
  const toCam = camera.position.clone().normalize();
  const base = floorAt(scr.x, scr.y).add(toCam.clone().multiplyScalar(12));
  const n = dice.length;
  const scale = n === 1 ? 2.5 : n === 2 ? 2.1 : n <= 4 ? 1.7 : 1.25;
  const gap = 2.7 * scale;
  const tilt = new THREE.Quaternion().setFromUnitVectors(UP, toCam);
  const group = { meshes: [], start: performance.now(), end: 0, spin: true };
  let landAt = 0;
  dice.forEach((d, i) => {
    const sh = shape(d.sides);
    const { mats, edge } = materials(d.sides, style, d.kind);
    const mesh = new THREE.Mesh(sh.geo, mats.map((m) => m.clone()));
    mesh.add(new THREE.LineSegments(sh.edges, edge.clone()));
    const final = (sh.target.get(d.value)?.clone() || new THREE.Quaternion()).premultiply(tilt);
    const delay = i * 110;
    const dur = 1500 + Math.random() * 250;
    mesh.userData = {
      spin: true, final, delay, dur, scale,
      center: base.clone().add(new THREE.Vector3((i - (n - 1) / 2) * gap, 0, 0)),
      axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      ang: Math.PI * (7 + Math.random() * 3), dropped: d.kept === false, sides: d.sides,
    };
    mesh.visible = false;
    scene.add(mesh);
    group.meshes.push(mesh);
    landAt = Math.max(landAt, delay + dur);
  });
  group.landIn = landAt;
  group.holdFor = tuning.hold + 400;
  group.started = false;
  group.sound = { events: group.meshes.flatMap((m) => spinEvents(m.userData)), mat: style.mat, n };
  renderer.compile(scene, camera);
  throws.push(group);
  canvas.classList.add('on');
  if (!running) { running = true; requestAnimationFrame(frame); }
  return landAt;
}

// Joga um grupo de dados: [{ sides, value, kind? }]. Devolve quantos milissegundos até pararem.
// opts.center: modo destaque (os dados giram no meio da tela em vez de rolar na mesa)
export async function throwDice(list, styleIn, opts = {}) {
  setup();
  await ensureFonts();
  const style = { ...styleIn };
  const dice = list.slice(0, MAX_DICE);
  if (!dice.length) return 0;
  if (opts.center) return spinDice(dice.slice(0, 6), style);
  const center = landingPoint();
  // rolagens em seguida caem uma ao lado da outra, sem amontoar
  const busy = throws.filter((g) => !g.started || performance.now() < g.end).length;
  center.x += [0, -8, 8, -4, 4][busy % 5];
  center.z += [0, 2, -2, -3, 3][busy % 5];
  // de onde vêm: de baixo da tela, um pouco de lado (alterna a cada rolagem para não ficar repetitivo)
  const side = throws.length % 2 ? 1 : -1;
  const cols = Math.min(dice.length, dice.length > 6 ? 5 : 4);
  const gap = 2.9;
  const now = performance.now();
  const group = { meshes: [], start: now, end: 0 };
  let landAt = 0;
  dice.forEach((d, i) => {
    const sh = shape(d.sides);
    const { mats, edge } = materials(d.sides, style, d.kind);
    // cada dado tem os seus materiais (para sumir aos poucos); as texturas são as mesmas
    const myMats = mats.map((m) => m.clone());
    const mesh = new THREE.Mesh(sh.geo, myMats);
    mesh.castShadow = true;
    const lines = new THREE.LineSegments(sh.edges, edge.clone());
    mesh.add(lines);
    const row = Math.floor(i / cols), col = i % cols;
    const rowCount = Math.min(cols, dice.length - row * cols);
    const end = new THREE.Vector3(
      center.x + (col - (rowCount - 1) / 2) * gap + (Math.random() - 0.5) * 0.7,
      0,
      center.z + (row - (Math.ceil(dice.length / cols) - 1) / 2) * gap * 1.2 + (Math.random() - 0.5) * 0.7);
    const from = new THREE.Vector3(side * (6 + Math.random() * 4), 0, 13 + Math.random() * 3).add(end);
    const dir = end.clone().sub(from); const dist = dir.length(); dir.normalize();
    const final = sh.target.get(d.value)?.clone() || new THREE.Quaternion();
    final.premultiply(tmpQ.setFromAxisAngle(UP, (Math.random() - 0.5) * 0.6));
    const delay = i * 55 + Math.random() * 40;
    const dur = 1150 + Math.random() * 350;
    const wobble = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    mesh.userData = {
      sh, from, end, dir, dist, final, delay, dur, wobble, wob: 3 + Math.random() * 3,
      axis: UP.clone().cross(dir).normalize(), r: RADIUS[d.sides] * 0.85, hop: 3.2 + Math.random() * 1.5,
      dropped: d.kept === false,
    };
    mesh.visible = false;
    scene.add(mesh);
    group.meshes.push(mesh);
    landAt = Math.max(landAt, delay + dur);
  });
  // o relógio começa no primeiro quadro desenhado: no primeiro dado da sessão o navegador ainda
  // prepara os materiais, e sem isso a animação podia "acontecer" antes de aparecer
  group.landIn = landAt;
  group.holdFor = tuning.hold + Math.min(1500, dice.length * 120);
  group.started = false;
  // o som de cada quique e de cada aresta, no tempo da animação (dice-sound.js)
  group.sound = {
    events: group.meshes.flatMap((m, k) => dieEvents({ sides: dice[k].sides, ...m.userData })),
    mat: style.mat, n: dice.length,
  };
  renderer.compile(scene, camera);
  throws.push(group);
  canvas.classList.add('on');
  if (!running) { running = true; requestAnimationFrame(frame); }
  return landAt;
}

function placeSpin(mesh, now, group) {
  const u = mesh.userData;
  const t = Math.min(1, Math.max(0, (now - group.start - u.delay) / u.dur));
  mesh.visible = now >= group.start + u.delay;
  const e = 1 - (1 - t) ** 4;
  tmpQ.setFromAxisAngle(u.axis, u.ang * (1 - e));
  mesh.quaternion.copy(tmpQ).multiply(u.final);
  // aparece crescendo, flutua e dá um "toque" ao parar
  const pop = t < 0.12 ? 0.35 + 0.65 * (t / 0.12) : 1;
  const land = t > 0.94 ? 1 + 0.08 * Math.sin(((t - 0.94) / 0.06) * Math.PI) : 1;
  mesh.scale.setScalar(u.scale * pop * land);
  mesh.position.copy(u.center);
  mesh.position.y += Math.sin(t * Math.PI) * 0.6;
  const fade = Math.min(1, Math.max(0, (now - group.end) / FADE));
  const dim = u.dropped && t >= 1 ? 0.35 : 1;
  for (const m of mesh.material) { m.transparent = true; m.opacity = (m.userData.baseOpacity ??= m.opacity) * (1 - fade) * dim; }
  mesh.children[0].material.opacity = 0.55 * (1 - fade) * dim;
  mesh.castShadow = false;
}

function place(mesh, now, group) {
  const u = mesh.userData;
  if (u.spin) return placeSpin(mesh, now, group);
  const t = Math.min(1, Math.max(0, (now - group.start - u.delay) / u.dur));
  mesh.visible = now >= group.start + u.delay;
  const s = easeOut(t);
  const remaining = u.dist * (1 - s);
  // rola no chão até o lugar final (o giro acompanha a distância que falta) e chacoalha no começo
  tmpQ.setFromAxisAngle(u.axis, -remaining / u.r);
  tmpQ2.setFromAxisAngle(u.wobble, u.wob * (1 - t) ** 2);
  mesh.quaternion.copy(tmpQ).multiply(tmpQ2).multiply(u.final);
  const bounce = u.hop * (1 - t) ** 1.7 * Math.abs(Math.cos(Math.PI * 3.5 * t));
  mesh.position.set(u.from.x + (u.end.x - u.from.x) * s, 0, u.from.z + (u.end.z - u.from.z) * s);
  mesh.position.y = lowestY(u.sh, mesh.quaternion, 1) + bounce;
  // o dado descartado (vantagem/desvantagem, 4d6kh3) fica apagado depois de parar; no fim, todos somem
  const fade = Math.min(1, Math.max(0, (now - group.end) / FADE));
  const dim = u.dropped && t >= 1 ? 0.35 : 1;
  if (fade > 0 || dim < 1) {
    for (const m of mesh.material) { m.transparent = true; m.opacity = (m.userData.baseOpacity ??= m.opacity) * (1 - fade) * dim; }
    mesh.children[0].material.opacity = 0.55 * (1 - fade) * dim;
    mesh.castShadow = fade < 0.5 && dim === 1;
  }
}

function frame(now) {
  for (let i = throws.length - 1; i >= 0; i--) {
    const g = throws[i];
    if (!g.started) {
      g.started = true; g.start = now; g.land = now + g.landIn; g.end = g.land + g.holdFor;
      playEvents(g.sound.events, g.sound.mat, g.sound.n);
    }
    for (const m of g.meshes) place(m, now, g);
    if (now > g.end + FADE) {
      for (const m of g.meshes) {
        scene.remove(m);
        m.material.forEach((x) => x.dispose());
        m.children[0].material.dispose();
      }
      throws.splice(i, 1);
    }
  }
  renderer.render(scene, camera);
  if (throws.length) requestAnimationFrame(frame);
  else { running = false; canvas.classList.remove('on'); renderer.clear(); }
}

// ------------------------------------------------------------------ prévia no editor de dados
// Um d20 e um d6 girando devagar num cantinho, com o estilo escolhido
export function preview(host, styleIn) {
  setup();
  const w = host.clientWidth || 300, hgt = host.clientHeight || 160;
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r.setSize(w, hgt);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  host.append(r.domElement);
  const sc = new THREE.Scene();
  sc.environment = scene.environment;
  sc.add(new THREE.HemisphereLight(0xffffff, 0x404050, 0.6));
  const l = new THREE.DirectionalLight(0xffffff, 1.6); l.position.set(-3, 6, 4); sc.add(l);
  const cam = new THREE.PerspectiveCamera(30, w / hgt, 0.1, 50);
  cam.position.set(0, 1.5, 9); cam.lookAt(0, 0, 0);
  let meshes = [], raf = 0, alive = true;
  const build = async (st) => {
    await ensureFonts();
    if (!alive) return;
    meshes.forEach((m) => sc.remove(m));
    meshes = [[20, -1.4, 20, 'n'], [6, 1.5, 6, 'n'], [10, 3.8, 7, 'n']].map(([sides, x]) => {
      const { mats, edge } = materials(sides, st);
      const m = new THREE.Mesh(shape(sides).geo, mats);
      m.add(new THREE.LineSegments(shape(sides).edges, edge));
      m.position.x = x - 1.2;
      sc.add(m);
      return m;
    });
  };
  build(resolveStyle(styleIn));
  const tick = (t) => {
    meshes.forEach((m, i) => { m.rotation.set(t / 1900 + i, t / 1300 + i * 2, 0); });
    r.render(sc, cam);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return {
    update: (st) => build(resolveStyle(st)),
    stop: () => { alive = false; cancelAnimationFrame(raf); r.dispose(); r.domElement.remove(); },
  };
}

// Conferência (usada nos testes): para cada dado e cada valor, a orientação final deixa a face certa
// virada para cima (no d4, o vértice certo) com o número de pé. Devolve o pior desvio, em graus.
export function selfCheck() {
  let worst = 0;
  for (const sides of [4, 6, 8, 10, 12, 20]) {
    const sh = shape(sides);
    if (sh.faces.length !== (sides === 4 ? 4 : sides)) return { error: `d${sides} com ${sh.faces.length} faces` };
    for (let v = 1; v <= sides; v++) {
      const q = sh.target.get(v);
      if (!q) return { error: `d${sides} sem o valor ${v}` };
      const n = sides === 4 ? sh.V[v - 1].clone().normalize() : sh.faces.find((f) => f.value === v).N.clone();
      worst = Math.max(worst, n.applyQuaternion(q).angleTo(UP) * 180 / Math.PI);
      if (sides !== 4) {
        const u = sh.faces.find((f) => f.value === v).up.clone().applyQuaternion(q);
        worst = Math.max(worst, u.angleTo(new THREE.Vector3(0, 0, -1)) * 180 / Math.PI);
      }
    }
  }
  return { worst };
}
