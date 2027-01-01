// La animación de entrada: una maqueta del mundo que se construye cubo a cubo, de una hoguera a una ciudad.
// Solo es un dibujo plano, aparte del mundo de verdad: no lo carga ni lo mira.

interface Cubo { x: number; y: number; z: number; color: Color; /** Segundos en los que aparece y desaparece. */ nace: number; muere: number }

const N = 22; // cubos de lado
const ANCHO = 8, ALTO = 4, CANTO = 8; // puntos: media anchura y media altura de la cara de arriba, y alto de un cubo
const CAE = 0.28, DESDE = 46; // s y puntos que cae cada uno al aparecer
const TERRENO = 1.3, POR_ERA = 0.8; // s
export const ERAS_MAQUETA = 6;
/** Cuando ya está todo lo de esa era. */
export const finDeEra = (puesto: number): number => TERRENO + POR_ERA * (Math.min(Math.max(puesto, 0), ERAS_MAQUETA - 1) + 1) - 0.01;
export const DURA = finDeEra(ERAS_MAQUETA - 1);


const COLORES = {
  hierba: '#6f9443', hierba2: '#7fa44c', tierra: '#6b4a33', roca: '#8a8a86', agua: '#4f93ad', tronco: '#5c3c28',
  hojas: '#3f7a45', hojas2: '#a98f4a', fuego: '#f08a2c', madera: '#a5713f', paja: '#d9bd74', trigo: '#c9a25a',
  piedra: '#9aa0a0', teja: '#a5483a', asfalto: '#4b4f55', ladrillo: '#8e4a38', hormigon: '#c9ccc8', ventana: '#ffe08a',
  vidrio: '#5b9cc4', neon: '#5fdcf2', torre: '#4d6596', arena: '#d8c48c', piel: '#8a6f52',
};
type Color = keyof typeof COLORES;
const BRILLAN: ReadonlySet<Color> = new Set(['fuego', 'ventana', 'neon']);

/** Solares alrededor de la plaza: esquina y lado. */
const SOLARES = [[6, 6, 4], [12, 5, 4], [5, 12, 4], [13, 12, 4], [12, 17, 3], [17, 12, 3], [1, 6, 3], [6, 1, 3]] as const;

/** Siempre el mismo azar: la maqueta no cambia de una vez a otra. */
function azar(semilla: number): () => number {
  let s = semilla;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const rio = (x: number): number => Math.round(18.5 + Math.sin(x / 3.2) * 1.4);

/** Color del cubo de un edificio, o null si ahí no hay. i, k: dentro del solar; l: lado. */
function edificio(era: number, n: number, i: number, y: number, k: number, l: number): Color | null {
  const fuera = i === l - 1 || k === l - 1, medio = (l - 1) / 2, lejos = Math.max(Math.abs(i - medio), Math.abs(k - medio));
  const reja = (i + k + y) % 2 === 0;
  if (era === 0) return n < 4 && y < 3 && lejos <= (l - 1) / 2 - y * 0.5 ? (reja ? 'piel' : 'tronco') : null;
  if (era === 1) {
    if (n === 1 || n >= 6) return y === 0 ? (k % 2 ? 'trigo' : 'paja') : null;
    return y < 2 ? 'madera' : lejos <= (l - 1) / 2 - (y - 2) * 0.5 && y < 5 ? 'paja' : null;
  }
  if (era === 2) {
    if (n === 1) return y < 8 ? 'piedra' : y === 8 && reja ? 'piedra' : null;
    return y < 3 ? (y === 1 && fuera && reja ? 'ventana' : 'piedra') : Math.abs(i - medio) <= (l - 1) / 2 - (y - 3) * 0.5 && y < 6 ? 'teja' : null;
  }
  if (era === 3) {
    if (i === 0 && k === 0 && n < 4) return y < 10 ? 'ladrillo' : null;
    return y < 4 + (n % 2) ? (y % 2 && y < 3 + (n % 2) && fuera && reja ? 'ventana' : 'ladrillo') : null;
  }
  if (era === 4) {
    const alto = [9, 12, 7, 10, 5, 6, 4, 5][n];
    return y < alto ? (y % 2 && y < alto - 1 ? (reja ? 'ventana' : 'vidrio') : 'hormigon') : null;
  }
  if (l === 4 && (i === 3 || k === 3)) return null; // más estrechas, para que se vea la calle
  const alto = [12, 15, 10, 13, 6, 8, 5, 7][n];
  if (y >= alto) return i === 1 && k === 1 && y < alto + 3 ? 'neon' : null;
  return y % 4 === 3 ? 'neon' : reja ? 'vidrio' : 'torre';
}

function construir(): Cubo[] {
  const lista: Cubo[] = [], r = azar(11);
  const pon = (x: number, y: number, z: number, color: Color, nace: number, muere = Infinity) => { lista.push({ x, y, z, color, nace, muere }); };
  const enSolar = (x: number, z: number) => SOLARES.some(([a, b, l]) => x >= a - 1 && x <= a + l && z >= b - 1 && z <= b + l);
  const calle = (x: number, z: number) => (x === 10 || x === 11 || z === 10 || z === 11) && z < rio(x) - 1;
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const t = (Math.hypot(x - 10.5, z - 10.5) / 15) * (TERRENO - 0.35) + r() * 0.12, agua = Math.abs(z - rio(x)) <= 1;
    if (x === N - 1 || z === N - 1) { pon(x, -2, z, 'tierra', t); pon(x, -3, z, 'roca', t); }
    if (x === N - 1 || z === N - 1 || agua) pon(x, -1, z, 'tierra', t);
    const suelo = agua ? 'agua' : Math.abs(z - rio(x)) === 2 ? 'arena' : r() < 0.3 ? 'hierba2' : 'hierba';
    if (calle(x, z)) {
      // El camino de tierra pasa a piedra y después a asfalto.
      const cambios = [[0, suelo], [1, 'tierra'], [2, 'piedra'], [3, 'asfalto']] as const;
      cambios.forEach(([era, color], i) => {
        const desde = i ? finDeEra(era - 1) + r() * 0.3 : t, hasta = i < 3 ? finDeEra(cambios[i + 1][0] - 1) + 0.3 : Infinity;
        pon(x, 0, z, color, desde, hasta);
      });
    } else pon(x, 0, z, suelo, t);
    // Árboles, donde no se va a construir.
    if (!agua && !calle(x, z) && !enSolar(x, z) && suelo !== 'arena' && x % 3 === 1 && z % 3 === 1 && r() < 0.9) {
      const a = 0.9 + r() * 0.4, copa = r() < 0.3 ? 'hojas2' : 'hojas', alto = 2 + Math.floor(r() * 2);
      for (let y = 1; y <= alto; y++) pon(x, y, z, 'tronco', a);
      for (let y = 0; y < 2; y++) for (const [i, k] of y ? [[0, 0]] : [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) pon(x + i, alto + 1 + y, z + k, copa, a + 0.15);
    }
  }
  // La hoguera, en la plaza, hasta que llegan las calles.
  for (const [i, k] of [[10, 10], [11, 11], [10, 11], [11, 10]]) pon(i, 1, k, 'tronco', TERRENO, finDeEra(1));
  pon(10, 2, 10, 'fuego', TERRENO + 0.1, finDeEra(1)); pon(11, 2, 11, 'fuego', TERRENO + 0.15, finDeEra(1)); pon(11, 3, 11, 'fuego', TERRENO + 0.2, finDeEra(1));
  for (let era = 0; era < ERAS_MAQUETA; era++) SOLARES.forEach(([a, b, l], n) => {
    const desde = (era ? finDeEra(era - 1) : TERRENO) + n * 0.035, hasta = era < ERAS_MAQUETA - 1 ? finDeEra(era) + n * 0.035 : Infinity;
    for (let y = 0; y < 21; y++) for (let k = 0; k < l; k++) for (let i = 0; i < l; i++) {
      const color = edificio(era, n, i, y, k, l);
      if (!color) continue;
      const tapado = ([[i + 1, y, k], [i, y + 1, k], [i, y, k + 1]] as const).every(([p, q, s]) => p < l && s < l && !!edificio(era, n, p, q, s, l));
      if (!tapado) pon(a + i, y + 1, b + k, color, desde + y * 0.022 + r() * 0.05, hasta);
    }
  });
  return lista.sort((p, q) => p.x + p.y + p.z - q.x - q.y - q.z || p.y - q.y);
}

/** Un cubo visto desde arriba en diagonal, punto a punto para que encaje con los de al lado. */
function dibujo(color: string, brilla: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, r = azar(parseInt(color.slice(1), 16) % 9973 + 1);
  c.width = ANCHO * 2; c.height = ALTO * 2 + CANTO;
  const v = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const punto = (x: number, y: number, luz: number) => {
    const k = brilla ? 0.5 + luz / 2 : luz * (0.95 + r() * 0.1);
    g.fillStyle = `rgb(${v.map((n) => Math.min(255, Math.round(n * k))).join()})`;
    g.fillRect(x, y, 1, 1);
  };
  for (let x = 0; x < ANCHO * 2; x++) {
    const a = Math.floor(Math.min(x, ANCHO * 2 - 1 - x) / 2);
    for (let y = ALTO - 1 - a; y <= ALTO + a; y++) punto(x, y, 1.1);
    for (let y = ALTO + a + 1; y <= ALTO + a + CANTO; y++) punto(x, y, x < ANCHO ? 0.72 : 0.88);
  }
  return c;
}

const COCHES = [{ alto: 15, z: 8, rapidez: 7, fase: 0 }, { alto: 11, z: 14, rapidez: -5, fase: 9 }, { alto: 19, z: 11, rapidez: 4, fase: 16 }];

export class Maqueta {
  readonly lienzo: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly cubos = construir();
  private readonly dibujos = Object.fromEntries(Object.entries(COLORES).map(([id, c]) => [id, dibujo(c, BRILLAN.has(id as Color))])) as Record<Color, HTMLCanvasElement>;
  private ancho = 0;
  private alto = 0;

  constructor(padre: HTMLElement) {
    this.lienzo = document.createElement('canvas');
    this.lienzo.setAttribute('aria-hidden', 'true');
    padre.append(this.lienzo);
    this.g = this.lienzo.getContext('2d')!;
  }

  medir(w: number, h: number): void {
    // Puntos grandes y enteros: caben unos 275 de alto.
    const k = Math.max(1, Math.min(h / 275, w / 380));
    this.ancho = this.lienzo.width = Math.round(w / k);
    this.alto = this.lienzo.height = Math.round(h / k);
  }

  /** t: segundos de la construcción. ahora: segundos, para lo que se mueve siempre. lado: 0 en el centro, 1 a la derecha. */
  pintar(t: number, ahora: number, lado: number): void {
    const { g, ancho, alto } = this;
    g.clearRect(0, 0, ancho, alto);
    const ox = Math.round(ancho * (0.5 + 0.19 * lado)) - ANCHO, oy = Math.round(alto * 0.5 - N * ALTO * 0.66);
    for (const c of this.cubos) {
      if (t < c.nace || t >= c.muere) continue;
      const p = Math.min(1, (t - c.nace) / CAE), cae = Math.round((1 - p) * (1 - p) * DESDE);
      if (c.color === 'fuego' && Math.sin(ahora * 9 + c.x + c.y * 2) < -0.6) continue; // la llama se mueve
      g.globalAlpha = Math.min(1, p * 2.5);
      g.drawImage(this.dibujos[c.color], ox + (c.x - c.z) * ANCHO, oy + (c.x + c.z) * ALTO - c.y * CANTO - cae);
    }
    g.globalAlpha = 1;
    if (t < finDeEra(ERAS_MAQUETA - 2) + 0.4) return;
    for (const c of COCHES) {
      const d = (((ahora * c.rapidez + c.fase) % 30) + 30) % 30 - 4;
      const x = Math.round(ox + ANCHO + (d - c.z) * ANCHO), y = Math.round(oy + (d + c.z) * ALTO - c.alto * CANTO + Math.sin(ahora * 2 + c.fase) * 1.5);
      g.fillStyle = '#eef3ff'; g.fillRect(x - 7, y, 14, 4);
      g.fillStyle = '#7ff0ff'; g.fillRect(x - 3, y - 3, 7, 3);
      g.fillStyle = '#48d8ff'; g.fillRect(x - 5, y + 4, 3, 1); g.fillRect(x + 2, y + 4, 3, 1);
      g.fillStyle = '#ff5a7a'; g.fillRect(c.rapidez > 0 ? x - 7 : x + 6, y + 1, 1, 2);
    }
  }
}
