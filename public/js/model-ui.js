// Controles da miniatura 3D (Vista 3D): enviar um .glb, tamanho e para onde ela olha.
// Usado na ficha do personagem, no painel do token (mestre) e na ficha do bestiário.
import { icon } from './icons.js';
import { h, setKids, pickFile, uploadImage, toast, openModal } from './util.js';

export async function chooseAndUploadModel() {
  const file = await pickFile('.glb,model/gltf-binary');
  if (!file) return null;
  if (!/\.glb$/i.test(file.name)) { toast('Use um arquivo .glb (glTF binário)', 'error'); return null; }
  try {
    toast('Enviando modelo 3D…');
    return await uploadImage(file);
  } catch (e) {
    toast(e.message, 'error');
    return null;
  }
}

export const EXAMPLE = '/modelos/miniatura-exemplo.glb';
const SCALES = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];

// ------------------------------------------------------------------ galeria de miniaturas prontas
// Modelos CC0 que vêm com a Tábula (public/modelos/galeria, montados por tools/galeria/montar.mjs)
let gallery = null;
export function loadGallery() {
  gallery ||= fetch('/data/galeria.json').then((r) => r.json()).then((j) => j.modelos || []).catch(() => { gallery = null; return []; });
  return gallery;
}
let galleryList = [];
loadGallery().then((l) => { galleryList = l; });
const galleryItem = (url) => galleryList.find((m) => m.url === url);

export async function openGallery(onPick, current = '') {
  const list = await loadGallery();
  const sys = document.body.dataset.system === 'deepspace' ? 'deepspace' : 'dnd5e';
  const kinds = sys === 'deepspace' ? [['heroi', 'Tripulação'], ['criatura', 'Ameaças da nave']] : [['heroi', 'Heróis'], ['criatura', 'Criaturas']];
  const card = (m) => h('button', {
    type: 'button', class: 'gal-item' + (m.url === current ? ' on' : ''), title: `${m.name} — ${m.credit}`,
    onclick: () => { modal.close(); onPick(m); },
  }, h('img', { src: m.thumb, alt: '', loading: 'lazy' }), h('span', {}, m.name));
  const section = (title, items) => (items.length ? [h('h3', { class: 'gal-title' }, title), h('div', { class: 'gal-grid' }, items.map(card))] : null);
  const mine = list.filter((m) => m.sys === sys);
  const other = list.filter((m) => m.sys !== sys);
  const content = h('div', { class: 'stack gal' },
    kinds.map(([k, t]) => section(t, mine.filter((m) => m.kind === k))),
    other.length ? h('details', { class: 'block' }, h('summary', {}, sys === 'deepspace' ? 'Do D&D' : 'Do Deep Space'),
      h('div', { class: 'gal-grid' }, other.map(card))) : null,
    h('p', { class: 'muted tiny' }, 'Modelos de domínio público (CC0): KayKit, de Kay Lousberg, e Quaternius. Os que andam têm animação de parado, andando e caindo.'));
  const modal = openModal('Galeria de miniaturas', content, { wide: true });
}

// value = { model, modelScale, modelTurn }; onChange(patch) recebe só o que mudou.
export function modelControls(value, onChange, { compact = false } = {}) {
  const v = { model: value.model || '', modelScale: value.modelScale || 1, modelTurn: value.modelTurn || 0 };
  const box = h('div', { class: 'model-ctl' + (compact ? ' compact' : '') });
  const set = (patch) => { Object.assign(v, patch); onChange(patch); draw(); };
  function draw() {
    const name = v.model ? decodeURIComponent(v.model.split('/').pop().split('?')[0]) : '';
    const gal = galleryItem(v.model);
    const status = !v.model ? 'Nenhuma: na Vista 3D aparece a imagem do token em pé.'
      : gal ? gal.name
        : v.model === EXAMPLE ? 'Aventureiro de exemplo' : v.model.startsWith('/uploads/') ? 'Modelo enviado' : name;
    setKids(box,
      h('div', { class: 'model-head' },
        gal ? h('img', { class: 'model-thumb', src: gal.thumb, alt: '' }) : h('span', { class: 'model-icon', 'aria-hidden': 'true' }, icon('cubo')),
        h('div', { class: 'grow' },
          h('div', { class: 'model-label' }, 'Miniatura 3D'),
          h('div', { class: 'muted small', title: name }, status))),
      h('div', { class: 'row gap wrap' },
        h('button', { type: 'button', class: 'btn sm', onclick: () => openGallery((m) => set({ model: m.url }), v.model) }, icon('cubo'), ' Galeria…'),
        h('button', { type: 'button', class: 'btn sm', title: 'Um modelo .glb seu (de um site de modelos, ou feito a partir de uma imagem)', onclick: async () => { const u = await chooseAndUploadModel(); if (u) set({ model: u }); } },
          'Enviar .glb…'),
        v.model ? h('button', { type: 'button', class: 'btn ghost sm', onclick: () => set({ model: '' }) }, 'Tirar') : null),
      v.model ? h('div', { class: 'row gap wrap' },
        h('label', { class: 'mini' }, 'Tamanho',
          h('select', { 'aria-label': 'Tamanho da miniatura', onchange: (e) => set({ modelScale: Number(e.target.value) }) },
            SCALES.map((s) => h('option', { value: String(s), selected: Math.abs(s - v.modelScale) < 0.01 }, `${String(s).replace('.', ',')}×`)),
            SCALES.some((s) => Math.abs(s - v.modelScale) < 0.01) ? null : h('option', { value: String(v.modelScale), selected: true }, `${v.modelScale}×`))),
        h('span', { class: 'small muted' }, 'Virar'),
        h('button', { type: 'button', class: 'btn sm', title: 'Girar 45° para a esquerda', 'aria-label': 'Girar para a esquerda', onclick: () => set({ modelTurn: (v.modelTurn + 315) % 360 }) }, '↺'),
        h('span', { class: 'small' }, `${v.modelTurn}°`),
        h('button', { type: 'button', class: 'btn sm', title: 'Girar 45° para a direita', 'aria-label': 'Girar para a direita', onclick: () => set({ modelTurn: (v.modelTurn + 45) % 360 }) }, '↻')) : null);
  }
  loadGallery().then(() => draw());
  draw();
  return box;
}
