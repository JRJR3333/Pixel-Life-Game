// Estilo de los menús de fuera del juego en cada era: material, colores, letra y adornos. Los botones no se mueven de sitio.
// Para añadir una era: su emblema en iconos.ts y su piel aquí, en el mismo puesto.
import { pintar } from './iconos.ts';
import { LETRAS } from './letras.ts';

type Textura = (g: CanvasRenderingContext2D, azar: () => number, lado: number) => void;
export interface Piel { valores: Record<string, string>; panel: Textura; boton: Textura; principal: Textura; adorno?: HTMLCanvasElement }

const LADO = 48;
const puntos = (g: CanvasRenderingContext2D, azar: () => number, n: number, base: string, varia: number): void => {
  const color = [1, 3, 5].map((i) => parseInt(base.slice(i, i + 2), 16));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const d = (azar() - 0.5) * varia;
    g.fillStyle = `rgb(${color.map((v) => Math.round(v + d)).join()})`;
    g.fillRect(i, j, 1, 1);
  }
};
/** Manchas repartidas que casan por los bordes. */
const manchas = (g: CanvasRenderingContext2D, azar: () => number, n: number, color: string, cuantas: number, ancho: number, alto: number): void => {
  g.fillStyle = color;
  for (let q = 0; q < cuantas; q++) {
    const i = Math.floor(azar() * n), j = Math.floor(azar() * n), a = 1 + Math.floor(azar() * ancho), b = 1 + Math.floor(azar() * alto);
    for (const di of [0, -n]) for (const dj of [0, -n]) g.fillRect(i + di, j + dj, a, b);
  }
};
const piedra = (base: string, oscuro: string, claro: string): Textura => (g, azar, n) => {
  puntos(g, azar, n, base, 9); manchas(g, azar, n, claro, 16, 9, 3); manchas(g, azar, n, oscuro, 16, 8, 2);
};
const tabla = (base: string, oscuro: string, claro: string): Textura => (g, azar, n) => {
  puntos(g, azar, n, base, 8);
  g.globalAlpha = 0.45;
  for (let q = 0; q < 46; q++) {
    const i = Math.floor(azar() * n), j = Math.floor(azar() * n), w = 5 + Math.floor(azar() * 14);
    g.fillStyle = azar() < 0.5 ? oscuro : claro;
    g.fillRect(i, j, w, 1); g.fillRect(i - n, j, w, 1);
  }
  g.globalAlpha = 1; g.fillStyle = oscuro;
  for (let j = 11; j < n; j += 12) g.fillRect(0, j, n, 1);
};
const papel = (base: string, oscuro: string, claro: string): Textura => (g, azar, n) => {
  puntos(g, azar, n, base, 7);
  g.globalAlpha = 0.3; manchas(g, azar, n, oscuro, 12, 8, 3); manchas(g, azar, n, claro, 14, 10, 3); g.globalAlpha = 1;
};
const metal = (base: string, oscuro: string, claro: string, remaches = false): Textura => (g, azar, n) => {
  puntos(g, azar, n, base, 6);
  g.globalAlpha = 0.35; manchas(g, azar, n, claro, 14, 14, 1); manchas(g, azar, n, oscuro, 14, 14, 1); g.globalAlpha = 1;
  if (remaches) for (const [i, j] of [[3, 3], [27, 3], [3, 27], [27, 27]]) {
    g.fillStyle = oscuro; g.fillRect(i, j, 3, 3);
    g.fillStyle = claro; g.fillRect(i, j, 2, 2);
  }
};
const liso = (color: string): Textura => (g, _azar, n) => { g.fillStyle = color; g.fillRect(0, 0, n, n); };
const cristal = (color: string, raya: string): Textura => (g, _azar, n) => {
  g.fillStyle = color; g.fillRect(0, 0, n, n); g.fillStyle = raya;
  for (let j = 0; j < n; j += 4) g.fillRect(0, j, n, 1);
};

const PINTURA = [
  '.....r.r..r.r.................r.r.r...',
  '......rr..rr.................r.r.r.r..',
  '.......rrrr...................r.r.r.r.',
  '........rr....................rrrrr.r.',
  '.......rrrr.................r.rrrrrrr.',
  '......rr.rrr................rrrrrrrr..',
  '.........rrrrrrrrrrr.........rrrrrrr..',
  '.........rrrrrrrrrrrr.........rrrrr...',
  '..........rrrrrrrrrr.r........rrrr....',
  '..........rr.r..r.rr...........rrr....',
  '.........r...r..r...r..........rrr....',
  '........r....r...r..r.................',
];
const MORDIDA = 'polygon(0 9px,4px 9px,4px 4px,12px 4px,12px 0,38% 0,38% 3px,61% 3px,61% 0,calc(100% - 15px) 0,calc(100% - 15px) 4px,calc(100% - 5px) 4px,calc(100% - 5px) 12px,100% 12px,100% calc(100% - 8px),calc(100% - 4px) calc(100% - 8px),calc(100% - 4px) calc(100% - 3px),70% calc(100% - 3px),70% 100%,24% 100%,24% calc(100% - 4px),6px calc(100% - 4px),6px calc(100% - 12px),0 calc(100% - 12px))';
const CORTE = 'polygon(12px 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%,0 12px)';

/** En el mismo orden que EMBLEMAS. */
export const PIELES: readonly Piel[] = [
  { // cavernas
    valores: {
      titulo: "'PL Cavernas',sans-serif",
      texto: "'PL Cavernas',sans-serif",
      peso: '900',
      gran: '84px',
      color: '#f4e6c8',
      sombraT: '0 4px 0 #6b2a1c,0 8px 0 #2a1712',
      tinta: '#f2e5cb',
      tintaB: '#f4e9d2',
      tintaA: '#fff0d4',
      rel: '0 2px 0 #2c2622',
      relA: '0 2px 0 #571d12',
      relP: '0 3px 0 #2c2622',
      acento: '#d9552f',
      filo: '#cdbb97',
      hueco: '#2e2824cc',
      tintaH: '#f2e5cb',
      radio: '0',
      velo: 'linear-gradient(90deg,#1d120ecc,#1d120e33 60%,transparent)',
      forma: MORDIDA,
      formaP: MORDIDA,
      canto: 'inset 0 5px 0 #ffffff2e,inset 0 -7px 0 #0005',
      cantoP: 'inset 0 6px 0 #ffffff22,inset 0 -8px 0 #0006',
    },
    panel: piedra('#5b534c', '#453e39', '#6b625a'), boton: piedra('#857a6d', '#695f54', '#998d7e'), principal: piedra('#a8452b', '#853420', '#bd5a3a'), get adorno() { return pintar(PINTURA, (l) => (/[. ]/.test(l) ? undefined : '#c4553a')); },
  },
  { // aldeas
    valores: {
      titulo: "'PL Aldeas',cursive",
      texto: "'PL Aldeas',cursive",
      gran: '62px',
      color: '#ffe6a6',
      sombraT: '0 4px 0 #6a3f1a,0 7px 0 #2e1b0c',
      tinta: '#3d2510',
      tintaB: '#fff0cf',
      tintaA: '#3d2505',
      rel: '0 2px 0 #4a2b12',
      relP: 'none',
      acento: '#c65f2f',
      filo: '#d8b677',
      hueco: '#8a5e36',
      tintaH: '#fff0cf',
      radio: '3px',
      velo: 'linear-gradient(90deg,#2b1a0acc,#2b1a0a33 60%,transparent)',
      forma: 'none',
      formaP: 'none',
      canto: 'inset 0 3px 0 #ffffff38,inset 0 -5px 0 #0004,inset 10px 0 0 #b07c3c,inset -10px 0 0 #b07c3c',
      cantoP: 'inset 0 0 0 7px #7a4e28,inset 0 0 0 10px #d8b677',
    },
    panel: papel('#dcc08c', '#c2a067', '#ead3a4'), boton: tabla('#8d5c33', '#6c4322', '#a5713f'), principal: papel('#e8b84a', '#cf9a30', '#f5d170'),
  },
  { // media
    valores: {
      titulo: 'Georgia,serif',
      texto: 'Georgia,serif',
      peso: '700',
      gran: '86px',
      color: '#f4e7c4',
      sombraT: '0 4px 0 #6e1f1c,0 7px 0 #1f1210',
      tinta: '#3a2413',
      tintaB: '#f3e3bd',
      tintaA: '#fff0d6',
      rel: '0 2px 0 #1b0f08',
      relA: '0 2px 0 #4d1111',
      relP: 'none',
      acento: '#a32c28',
      filo: '#8b8d95',
      hueco: '#c9ab72',
      tintaH: '#3a2413',
      radio: '2px',
      velo: 'linear-gradient(90deg,#17100ccc,#17100c33 60%,transparent)',
      forma: 'none',
      formaP: 'none',
      canto: 'inset 0 0 0 3px #3c3d44,inset 0 0 0 5px #8b8d95,inset 0 -9px 0 #0005',
      cantoP: 'inset 0 0 0 5px #3c3d44,inset 0 0 0 8px #8b8d95,inset 0 0 40px #8a5a2455',
    },
    panel: papel('#e6d2a2', '#cdb07a', '#f2e3bd'), boton: tabla('#54351f', '#3a2312', '#69452a'), principal: papel('#9c2b28', '#7c1e1d', '#b23f38'),
  },
  { // industrial
    valores: {
      titulo: 'Rockwell,Georgia,serif',
      texto: 'Rockwell,Georgia,serif',
      gran: '56px',
      color: '#f0c873',
      sombraT: '0 4px 0 #5d3510,0 7px 0 #17110d',
      tinta: '#ecdcc0',
      tintaB: '#f2d79c',
      tintaA: '#2d1c08',
      rel: '0 2px 0 #120e0c',
      relP: '0 2px 0 #120e0c',
      acento: '#d9a548',
      filo: '#b98a3a',
      hueco: '#171311',
      tintaH: '#f2d79c',
      radio: '4px',
      velo: 'linear-gradient(90deg,#15100ddd,#15100d44 60%,transparent)',
      forma: 'none',
      formaP: 'none',
      canto: 'inset 0 0 0 3px #b98a3a,inset 0 0 0 5px #0006,inset 0 -8px 0 #0004',
      cantoP: 'inset 0 0 0 5px #b98a3a,inset 0 0 0 8px #0007',
    },
    panel: metal('#3c3937', '#262322', '#575250', true), boton: metal('#4a3029', '#331f1a', '#63443a'), principal: metal('#d2a044', '#a87828', '#ecc674'),
  },
  { // actualidad
    valores: {
      titulo: 'system-ui,sans-serif',
      texto: 'system-ui,sans-serif',
      peso: '900',
      gran: '62px',
      color: '#ffffff',
      sombraT: '0 3px 0 #16324a',
      tinta: '#1d2730',
      tintaB: '#ffffff',
      tintaA: '#1d1a08',
      rel: 'none',
      relP: 'none',
      acento: '#1668b8',
      filo: '#ffffff',
      hueco: '#dde4e9',
      tintaH: '#1d2730',
      radio: '8px',
      velo: 'linear-gradient(90deg,#0c1a26bb,#0c1a2622 60%,transparent)',
      forma: 'none',
      formaP: 'none',
      canto: 'inset 0 0 0 3px #1668b8,inset 0 0 0 5px #fff',
      cantoP: 'inset 0 0 0 4px #f7f9fa,inset 0 0 0 7px #1d2730',
    },
    panel: liso('#f7f9fa'), boton: liso('#1668b8'), principal: liso('#ffcf33'),
  },
  { // futuro
    valores: {
      titulo: 'Futura,system-ui,sans-serif',
      texto: 'Futura,system-ui,sans-serif',
      peso: '700',
      gran: '62px',
      color: '#eafcff',
      sombraT: '0 0 18px #48d8ff,0 0 2px #48d8ff',
      tinta: '#e2f7ff',
      tintaB: '#dff9ff',
      tintaA: '#06222e',
      rel: 'none',
      relP: 'none',
      acento: '#48e0ff',
      filo: '#7ff0ff',
      hueco: '#04101fbb',
      tintaH: '#dff9ff',
      radio: '0',
      velo: 'linear-gradient(90deg,#071126cc,#07112633 60%,transparent)',
      forma: CORTE,
      formaP: CORTE,
      canto: 'inset 0 0 0 2px #7ff0ff,inset 0 0 16px #48d8ff88',
      cantoP: 'inset 0 0 0 2px #7ff0ffaa,inset 0 0 40px #48d8ff44',
    },
    panel: cristal('#0e1f42d9', '#1a3060d9'), boton: cristal('#17407acc', '#1f4f90cc'), principal: cristal('#8ff2ff', '#a8f6ff'),
  },
];

const fondo = (t: Textura): string => {
  const c = document.createElement('canvas');
  c.width = c.height = LADO;
  let s = 7;
  t(c.getContext('2d')!, () => (s = (s * 16807) % 2147483647) / 2147483647, LADO);
  return `url(${c.toDataURL()})`;
};
const hechas = new Map<number, Record<string, string>>();

/** Valores para el estilo, ya con sus texturas. Con un puesto que no existe, las cavernas. */
export function vestir(el: HTMLElement, puesto: number): void {
  const n = PIELES[puesto] ? puesto : 0, p = PIELES[n];
  if (!hechas.has(n)) hechas.set(n, { ...p.valores, texP: fondo(p.panel), texB: fondo(p.boton), texA: fondo(p.principal) });
  for (const k of [...el.style]) if (k.startsWith('--')) el.style.removeProperty(k);
  for (const [k, v] of Object.entries(hechas.get(n)!)) el.style.setProperty(`--${k}`, v);
}

export const ESTILO_LETRAS = Object.entries(LETRAS).map(([nombre, datos]) => `@font-face{font-family:'${nombre}';src:url(data:font/woff2;base64,${datos}) format('woff2')}`).join('');
