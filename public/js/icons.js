// Ícones de traço fino (o mesmo desenho dos ícones das abas): seguem a cor do tema, no D&D e no Deep Space.
// icon('alvo') devolve um <span class="ic"> com o SVG; svgIcon('alvo') devolve só o texto do SVG.
import { h } from './util.js';

const P = {
  alvo: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.6"/><path d="M12 1.8v4M12 18.2v4M1.8 12h4M18.2 12h4"/>',
  espadas: '<path d="M4 4l11 11M13.2 17.2l4-4M16.4 16.4l3.6 3.6"/><path d="M20 4L9 15M10.8 17.2l-4-4M7.6 16.4L4 20"/>',
  d20: '<path d="M12 2.6l8.2 4.7v9.4L12 21.4l-8.2-4.7V7.3z"/><path d="M12 7.2l4.4 7.4H7.6z"/><path d="M12 2.6v4.6M3.8 7.3l3.8 7.3M20.2 7.3l-3.8 7.3M12 21.4l-4.4-6.8M12 21.4l4.4-6.8"/>',
  varinha: '<path d="M4.2 19.8l10.3-10.3M13 8l3 3"/><path d="M17.5 2.8v3.4M15.8 4.5h3.4M20.2 9.3v2.4M19 10.5h2.4M10.6 3.6v2M9.6 4.6h2"/>',
  brilho: '<path d="M12 2.8c.7 5 2.2 6.6 7.2 7.2-5 .7-6.5 2.2-7.2 7.2-.7-5-2.2-6.5-7.2-7.2 5-.6 6.5-2.2 7.2-7.2z"/><path d="M18.5 16.5v4M16.5 18.5h4"/>',
  engrenagem: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.4M12 18.6V21M5.6 5.6l1.7 1.7M16.7 16.7l1.7 1.7M3 12h2.4M18.6 12H21M5.6 18.4l1.7-1.7M16.7 7.3l1.7-1.7"/><circle cx="12" cy="12" r="6.6"/>',
  ampulheta: '<path d="M6 3h12M6 21h12"/><path d="M7.5 3v2.6c0 2.6 4.5 3.8 4.5 6.4s-4.5 3.8-4.5 6.4V21M16.5 3v2.6c0 2.6-4.5 3.8-4.5 6.4s4.5 3.8 4.5 6.4V21"/><path d="M9.5 19.5h5" opacity=".6"/>',
  lua: '<path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1z"/><path d="M16.5 3.5v2.4M15.3 4.7h2.4" opacity=".7"/>',
  passos: '<path d="M8.2 3.2c1.6 0 2.5 1.9 2.5 4.2s-.9 3.8-2.3 3.8-2.4-1.6-2.4-3.9.6-4.1 2.2-4.1z"/><path d="M6.3 13.4h4.1v1.8a2 2 0 0 1-4.1 0z"/><path d="M15.8 7.6c1.6 0 2.2 3.6 2.2 5.8s-.9 3.7-2.3 3.7-2.3-1.6-2.3-3.9.8-5.6 2.4-5.6z"/><path d="M13.6 18.7h4.1v.9a2 2 0 0 1-4.1 0z"/>',
  girar: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.8 3.8v4.6h-4.6"/>',
  transferir: '<path d="M8 20V5M4.5 8.5L8 5l3.5 3.5M16 4v15M12.5 15.5L16 19l3.5-3.5"/>',
  pergaminho: '<path d="M6.5 3.5h9l3 3v14h-12z"/><path d="M15.5 3.5v3h3M9.5 10h6M9.5 13.5h6M9.5 17h4"/>',
  imprimir: '<path d="M7 9V3.5h10V9"/><rect x="3.5" y="9" width="17" height="7.5" rx="1.5"/><path d="M7 13.5h10v7H7z"/>',
  baixar: '<path d="M12 3.5v11.5M7.5 10.5L12 15l4.5-4.5M4 16.5v3.5h16v-3.5"/>',
  enviar: '<path d="M12 15V3.5M7.5 8L12 3.5 16.5 8M4 16.5v3.5h16v-3.5"/>',
  microfone: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  parar: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/>',
  pausar: '<path d="M9 5.5v13M15 5.5v13"/>',
  tocar: '<path d="M8 5v14l11-7z"/>',
  falas: '<path d="M3.5 4.5h10.5v7.5H8.5l-3 3v-3h-2z"/><path d="M16.5 8.5h4v7.5h-2v3l-3-3h-5v-2.5"/>',
  lixeira: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  livro: '<path d="M12 6.5C9.5 4.6 6.3 4.1 3 4.6v13.9c3.3-.5 6.5 0 9 1.9 2.5-1.9 5.7-2.4 9-1.9V4.6c-3.3-.5-6.5 0-9 1.9z"/><path d="M12 6.5v13.9"/>',
  tomos: '<path d="M4 4.5h4v15H4zM8 6.5h4v13H8z"/><path d="M12.6 7.2l3.8-1 3.4 12.6-3.8 1z"/><path d="M4 8h4M8 10h4" opacity=".6"/>',
  instalar: '<rect x="6.5" y="2.5" width="11" height="19" rx="2"/><path d="M12 6.5v7M9 10.5l3 3 3-3M10.5 18h3"/>',
  som: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  cubo: '<path d="M12 2.8l8 4.4v9.6l-8 4.4-8-4.4V7.2z"/><path d="M4 7.2l8 4.4 8-4.4M12 11.6v9.6"/>',
};

export const svgIcon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
export function icon(name, cls = '') {
  const s = h('span', { class: 'ic' + (cls ? ' ' + cls : '') });
  s.innerHTML = svgIcon(name);
  return s;
}
