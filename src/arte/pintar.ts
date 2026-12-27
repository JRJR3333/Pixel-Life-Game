// Pinta las texturas por código: 32 × 32 puntos que cubren 4 × 4 cubos y casan por los cuatro bordes.
import type { Dibujo, Trazo } from './fichas.ts';

export const PUNTOS = 32;
export const CUBOS_POR_DIBUJO = 4;
/** Puntos en el lado de un cubo. */
const P = PUNTOS / CUBOS_POR_DIBUJO;

const vuelta = (v: number) => ((v % PUNTOS) + PUNTOS) % PUNTOS;

/** Azar que se repite siempre igual para el mismo nombre. */
function azarDe(nombre: string): () => number {
  let s = 2166136261;
  for (const letra of nombre) s = Math.imul(s ^ letra.charCodeAt(0), 16777619);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tono (0 a 3) de cada punto. x hacia la derecha, y hacia arriba; fuera del dibujo, da la vuelta. */
class Lamina {
  readonly tonos = new Uint8Array(PUNTOS * PUNTOS);
  constructor(fondo: number) { this.tonos.fill(fondo); }
  poner(x: number, y: number, tono: number): void { this.tonos[vuelta(x) + PUNTOS * vuelta(y)] = tono; }
  mancha(x: number, y: number, rx: number, ry: number, tono: number): void {
    for (let j = -Math.ceil(ry); j <= ry; j++)
      for (let i = -Math.ceil(rx); i <= rx; i++)
        if ((i / rx) ** 2 + (j / ry) ** 2 <= 1.05) this.poner(x + i, y + j, tono);
  }
}

/** Puntos repartidos sin amontonarse: uno por casilla, movido al azar. */
function repartir(casillas: number, azar: () => number, usar: (x: number, y: number) => void): void {
  const lado = PUNTOS / casillas;
  for (let j = 0; j < casillas; j++)
    for (let i = 0; i < casillas; i++)
      usar(Math.floor((i + azar()) * lado), Math.floor((j + azar()) * lado));
}

/** Placas con grietas entre ellas. `ancho` las estira en horizontal. */
function placas(azar: () => number, ancho: number): Lamina {
  const l = new Lamina(1), centros: [number, number, number][] = [];
  repartir(3, azar, (x, y) => centros.push([x, y, azar() < 0.5 ? 1 : 2]));
  const lejos = (a: number, b: number) => { const d = Math.abs(a - b); return Math.min(d, PUNTOS - d); };
  for (let y = 0; y < PUNTOS; y++)
    for (let x = 0; x < PUNTOS; x++) {
      const [cerca, otra] = centros
        .map(([cx, cy, tono]) => ({ d: Math.hypot(lejos(x, cx) / ancho, lejos(y, cy)), tono }))
        .sort((a, b) => a.d - b.d);
      const borde = otra.d - cerca.d;
      l.poner(x, y, borde < 0.9 ? 0 : borde < 2.2 && cerca.tono === 2 ? 3 : cerca.tono);
    }
  return l;
}

const TRAZOS: Record<Trazo, (azar: () => number) => Lamina> = {
  matas(azar) {
    const l = new Lamina(2);
    repartir(3, azar, (x, y) => l.mancha(x, y, 3 + azar() * 2, 2 + azar() * 1.5, 1));
    repartir(6, azar, (x, y) => { // brizna: tres puntos en ángulo
      const claro = azar() < 0.6 ? 3 : 1, lado = azar() < 0.5 ? 1 : -1;
      l.poner(x, y, claro); l.poner(x, y + 1, claro); l.poner(x + lado, y + 2, claro);
    });
    repartir(3, azar, (x, y) => l.poner(x, y, 0));
    return l;
  },
  terrones(azar) {
    const l = new Lamina(1);
    repartir(5, azar, (x, y) => {
      const rx = 1.5 + azar() * 1.5;
      l.mancha(x, y - 1, rx, 1.2, 0);
      l.mancha(x, y, rx, 1.2, 2);
      l.poner(x, y + 1, azar() < 0.5 ? 3 : 2);
    });
    return l;
  },
  ondas(azar) {
    const l = new Lamina(2), fase = azar() * 6;
    for (let x = 0; x < PUNTOS; x++)
      for (let k = 0; k < 4; k++) {
        const y = k * P + 3 + Math.round(1.6 * Math.sin((x / PUNTOS) * Math.PI * 2 * (1 + (k % 2)) + fase + k * 2));
        l.poner(x, y, 1); l.poner(x, y + 1, 3);
      }
    repartir(3, azar, (x, y) => l.poner(x, y, 0));
    return l;
  },
  grietas: (azar) => placas(azar, 1),
  losas: (azar) => placas(azar, 2.2),
  granos(azar) {
    const l = new Lamina(0);
    repartir(8, azar, (x, y) => {
      const tono = azar() < 0.55 ? 1 : 2;
      l.mancha(x, y, 1 + azar() * 0.8, 1, tono);
      l.poner(x, y + 1, tono + 1);
    });
    return l;
  },
  nevada(azar) {
    const l = new Lamina(2);
    repartir(3, azar, (x, y) => { l.mancha(x, y, 4, 1.6, 3); for (let i = -3; i < 3; i++) l.poner(x + i, y - 2, 1); });
    repartir(3, azar, (x, y) => l.poner(x, y, 0));
    return l;
  },
  corteza(azar) {
    const l = new Lamina(1);
    for (let x = 0; x < PUNTOS; x += 4) {
      const corte = Math.floor(azar() * PUNTOS);
      for (let y = 0; y < PUNTOS; y++) {
        const dx = Math.round(0.8 * Math.sin((y / PUNTOS) * Math.PI * 4 + x));
        l.poner(x + dx, y, 0); l.poner(x + dx + 2, y, 2);
        if (vuelta(y - corte) < 7) l.poner(x + dx + 2, y, 3);
      }
      l.poner(x + 1, corte, 0); l.poner(x + 2, corte, 0);
    }
    return l;
  },
  anillos() { // un corte por cada 2 × 2 cubos
    const l = new Lamina(2);
    for (let y = 0; y < PUNTOS; y++)
      for (let x = 0; x < PUNTOS; x++) {
        const r = Math.max(Math.abs((x % 16) - 7.5), Math.abs((y % 16) - 7.5)) * 0.6 + Math.hypot((x % 16) - 7.5, (y % 16) - 7.5) * 0.4;
        l.poner(x, y, r > 7.3 ? 0 : Math.floor(r) % 3 === 1 ? 1 : r < 1.5 ? 3 : 2);
      }
    return l;
  },
  follaje(azar) {
    const l = new Lamina(1);
    repartir(4, azar, (x, y) => l.mancha(x, y, 1.5, 1.5, 0));
    repartir(7, azar, (x, y) => { // hoja en rombo, con la luz arriba
      l.mancha(x, y, 1, 1, 2);
      if (azar() < 0.55) { l.poner(x, y + 1, 3); l.poner(x - 1, y, 3); }
    });
    return l;
  },
  agua(azar) {
    const l = new Lamina(1);
    repartir(3, azar, (x, y) => l.mancha(x, y, 3, 1.5, 0));
    repartir(4, azar, (x, y) => { const n = 2 + azar() * 3; for (let i = 0; i < n; i++) l.poner(x + i, y, 2); });
    repartir(2, azar, (x, y) => { l.poner(x, y, 3); l.poner(x + 1, y, 3); });
    return l;
  },
  brasas(azar) {
    const l = placas(azar, 1);
    // Al revés que la roca: lo que brilla son las grietas.
    for (let i = 0; i < l.tonos.length; i++) l.tonos[i] = [3, 0, 1, 2][l.tonos[i]];
    return l;
  },
  tablas(azar) { // tres tablones por metro, de anchos distintos y con vetas largas
    const l = new Lamina(2);
    for (const [y0, alto] of [[0, 11], [11, 9], [20, 12]]) {
      const junta = Math.floor(azar() * PUNTOS), tono = azar() < 0.5 ? 1 : 2;
      for (let y = y0; y < y0 + alto; y++)
        for (let x = 0; x < PUNTOS; x++) l.poner(x, y, y === y0 || x === junta ? 0 : y === y0 + alto - 1 ? 3 : tono);
      for (let k = 0; k < 3; k++) {
        const x = Math.floor(azar() * PUNTOS), y = y0 + 2 + Math.floor(azar() * (alto - 4)), n = 6 + azar() * 10;
        for (let i = 0; i < n; i++) if (vuelta(x + i) !== junta) l.poner(x + i, y, 3 - tono);
      }
    }
    return l;
  },
  paja(azar) { // tallos caídos, unos encima de otros
    const l = new Lamina(1);
    repartir(9, azar, (x, y) => {
      const tono = Math.floor(azar() * 4), n = 5 + azar() * 6, cae = azar() < 0.5 ? 2 : 3;
      for (let i = 0; i < n; i++) l.poner(x + Math.floor(i / cae), y - i, tono);
    });
    return l;
  },
  trenza() {
    const l = new Lamina(0);
    for (let y = 0; y < PUNTOS; y++)
      for (let x = 0; x < PUNTOS; x++) {
        const tumbada = ((x >> 2) + (y >> 2)) % 2 === 0, a = tumbada ? y % 4 : x % 4, b = tumbada ? x % 4 : y % 4;
        l.poner(x, y, a === 0 ? 0 : a === 2 && b > 0 ? 3 : tumbada ? 2 : 1);
      }
    return l;
  },
  ladrillo(azar) { // piezas anchas y desiguales, colocadas a mano
    const l = new Lamina(0);
    for (let fila = 0; fila < 4; fila++) {
      const corre = Math.floor(azar() * PUNTOS), medio = 13 + Math.floor(azar() * 6);
      for (const [desde, ancho] of [[0, medio], [medio, PUNTOS - medio]]) {
        const tono = azar() < 0.5 ? 1 : 2;
        for (let y = 1; y < P; y++)
          for (let x = 1; x < ancho; x++) {
            const esquina = (x === 1 || x === ancho - 1) && (y === 1 || y === P - 1);
            if (!esquina) l.poner(corre + desde + x, fila * P + y, y === P - 1 ? 3 : tono);
          }
      }
    }
    repartir(4, azar, (x, y) => l.poner(x, y, 0));
    return l;
  },
  llamas(azar) { // lenguas que suben; por abajo, lo más claro
    const l = new Lamina(1);
    repartir(4, azar, (x, y) => {
      for (let k = 0; k < 9; k++) {
        const ancho = Math.round((9 - k) / 3), dx = Math.round(Math.sin(k * 0.8 + x));
        for (let i = -ancho; i <= ancho; i++) l.poner(x + i + dx, y + k, Math.abs(i) < ancho - 1 && k < 6 ? 3 : 2);
      }
      l.poner(x + 3, y + 7, 0); l.poner(x + 4, y + 8, 0);
    });
    return l;
  },
  hielo(azar) {
    const l = new Lamina(2);
    repartir(2, azar, (x, y) => l.mancha(x, y, 6, 3, 1));
    repartir(3, azar, (x, y) => { // grieta en diagonal con su reflejo
      const n = 4 + azar() * 7;
      for (let i = 0; i < n; i++) { l.poner(x + i, y + (i >> 1), 3); if (i % 3) l.poner(x + i, y + (i >> 1) - 1, 0); }
    });
    return l;
  },
  nube(azar) {
    const l = new Lamina(1);
    repartir(4, azar, (x, y) => { l.mancha(x, y, 4, 3, 2); l.mancha(x - 1, y + 1, 2, 1.5, 3); });
    repartir(4, azar, (x, y) => l.mancha(x, y, 1.5, 1, 0));
    return l;
  },
  tela(azar) { // rombos sobre una urdimbre
    const l = new Lamina(1);
    for (let y = 0; y < PUNTOS; y++)
      for (let x = 0; x < PUNTOS; x++) {
        const r = Math.abs((x % 16) - 8) + Math.abs((y % 16) - 8);
        l.poner(x, y, r === 6 ? 3 : r === 2 || r === 11 ? 0 : (x + y) % 4 === 0 ? 2 : 1);
      }
    repartir(3, azar, (x, y) => l.poner(x, y, 2));
    return l;
  },
};

/** Escribe un dibujo en RGBA a partir de `inicio`. La fila 0 es la de abajo. */
export function pintar(nombre: string, d: Dibujo, salida: Uint8Array, inicio: number): void {
  const azar = azarDe(nombre), { tonos } = TRAZOS[d.trazo](azarDe(d.trazo + d.tonos[0]));
  const poner = (i: number, color: number) => {
    salida[inicio + i * 4] = color >> 16;
    salida[inicio + i * 4 + 1] = (color >> 8) & 255;
    salida[inicio + i * 4 + 2] = color & 255;
    salida[inicio + i * 4 + 3] = 255;
  };
  tonos.forEach((t, i) => poner(i, d.tonos[t]));
  if (d.vetas) {
    const [sombra, brillo] = d.vetas;
    const punto = (x: number, y: number, color: number) => poner(vuelta(x) + PUNTOS * vuelta(y), color);
    repartir(4, azar, (x, y) => {
      if (azar() < 0.25) return;
      for (const [i, j] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [-1, 0], [1, -1]]) punto(x + i, y + j, sombra);
      punto(x, y + 1, brillo); punto(x + 1, y, brillo);
    });
  }
  if (!d.flecos) return;
  const { flecos } = d;
  for (let fila = 0; fila < CUBOS_POR_DIBUJO; fila++) {
    const techo = (fila + 1) * P - 1, briznas = Array.from({ length: PUNTOS }, () => azar());
    // La tierra asoma en calvas sueltas, no en una franja: así los escalones no hacen rayas.
    const calva = Math.floor(azar() * PUNTOS), ancho = 3 + Math.floor(azar() * 3);
    for (let x = 0; x < PUNTOS; x++) {
      const dentro = vuelta(x - calva), largo = dentro < ancho ? P - (dentro === 0 || dentro === ancho - 1 ? 1 : 3) : P;
      const puntaOscura = briznas[x] < 0.45 ? 2 : 1;
      for (let k = 0; k < largo; k++)
        poner(x + PUNTOS * (techo - k), flecos[briznas[x] > 0.8 && k < 4 ? 3 : k >= largo - puntaOscura ? 1 : 2]);
    }
  }
}
