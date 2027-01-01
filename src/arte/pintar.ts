// Pinta las texturas por código. Cubren 4 × 4 cubos y casan por los cuatro bordes.
import type { Dibujo, Trazo } from './fichas.ts';
import { azarDe, CUBOS_POR_DIBUJO, dentro, PUNTOS as FINOS } from './lienzo.ts';
import { NATURALES, type Tonos } from './natural.ts';

export { CUBOS_POR_DIBUJO, PUNTOS } from './lienzo.ts';
/** Lo que no es de la naturaleza se dibuja con puntos dobles. */
const LADO = 32;
/** Puntos dobles en el lado de un cubo. */
const P = LADO / CUBOS_POR_DIBUJO;

const vuelta = (v: number) => ((v % LADO) + LADO) % LADO;

/** Tono (0 a 3) de cada punto. x hacia la derecha, y hacia arriba; fuera del dibujo, da la vuelta. */
class Lamina {
  readonly tonos = new Uint8Array(LADO * LADO);
  constructor(fondo: number) { this.tonos.fill(fondo); }
  poner(x: number, y: number, tono: number): void { this.tonos[vuelta(x) + LADO * vuelta(y)] = tono; }
  mancha(x: number, y: number, rx: number, ry: number, tono: number): void {
    for (let j = -Math.ceil(ry); j <= ry; j++)
      for (let i = -Math.ceil(rx); i <= rx; i++)
        if ((i / rx) ** 2 + (j / ry) ** 2 <= 1.05) this.poner(x + i, y + j, tono);
  }
}

/** Puntos repartidos sin amontonarse: uno por casilla, movido al azar. */
function repartir(casillas: number, azar: () => number, usar: (x: number, y: number) => void): void {
  const lado = LADO / casillas;
  for (let j = 0; j < casillas; j++)
    for (let i = 0; i < casillas; i++)
      usar(Math.floor((i + azar()) * lado), Math.floor((j + azar()) * lado));
}

/** Placas con grietas entre ellas. `ancho` las estira en horizontal. */
function placas(azar: () => number, ancho: number): Lamina {
  const l = new Lamina(1), centros: [number, number, number][] = [];
  repartir(3, azar, (x, y) => centros.push([x, y, azar() < 0.5 ? 1 : 2]));
  const lejos = (a: number, b: number) => { const d = Math.abs(a - b); return Math.min(d, LADO - d); };
  for (let y = 0; y < LADO; y++)
    for (let x = 0; x < LADO; x++) {
      const [cerca, otra] = centros
        .map(([cx, cy, tono]) => ({ d: Math.hypot(lejos(x, cx) / ancho, lejos(y, cy)), tono }))
        .sort((a, b) => a.d - b.d);
      const borde = otra.d - cerca.d;
      l.poner(x, y, borde < 0.9 ? 0 : borde < 2.2 && cerca.tono === 2 ? 3 : cerca.tono);
    }
  return l;
}

const TRAZOS: Partial<Record<Trazo, (azar: () => number) => Lamina>> = {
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
  anillos() { // un corte por cada 2 × 2 cubos
    const l = new Lamina(2);
    for (let y = 0; y < LADO; y++)
      for (let x = 0; x < LADO; x++) {
        const r = Math.max(Math.abs((x % 16) - 7.5), Math.abs((y % 16) - 7.5)) * 0.6 + Math.hypot((x % 16) - 7.5, (y % 16) - 7.5) * 0.4;
        l.poner(x, y, r > 7.3 ? 0 : Math.floor(r) % 3 === 1 ? 1 : r < 1.5 ? 3 : 2);
      }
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
      const junta = Math.floor(azar() * LADO), tono = azar() < 0.5 ? 1 : 2;
      for (let y = y0; y < y0 + alto; y++)
        for (let x = 0; x < LADO; x++) l.poner(x, y, y === y0 || x === junta ? 0 : y === y0 + alto - 1 ? 3 : tono);
      for (let k = 0; k < 3; k++) {
        const x = Math.floor(azar() * LADO), y = y0 + 2 + Math.floor(azar() * (alto - 4)), n = 6 + azar() * 10;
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
    for (let y = 0; y < LADO; y++)
      for (let x = 0; x < LADO; x++) {
        const tumbada = ((x >> 2) + (y >> 2)) % 2 === 0, a = tumbada ? y % 4 : x % 4, b = tumbada ? x % 4 : y % 4;
        l.poner(x, y, a === 0 ? 0 : a === 2 && b > 0 ? 3 : tumbada ? 2 : 1);
      }
    return l;
  },
  ladrillo(azar) { // piezas anchas y desiguales, colocadas a mano
    const l = new Lamina(0);
    for (let fila = 0; fila < 4; fila++) {
      const corre = Math.floor(azar() * LADO), medio = 13 + Math.floor(azar() * 6);
      for (const [desde, ancho] of [[0, medio], [medio, LADO - medio]]) {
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
    for (let y = 0; y < LADO; y++)
      for (let x = 0; x < LADO; x++) {
        const r = Math.abs((x % 16) - 8) + Math.abs((y % 16) - 8);
        l.poner(x, y, r === 6 ? 3 : r === 2 || r === 11 ? 0 : (x + y) % 4 === 0 ? 2 : 1);
      }
    repartir(3, azar, (x, y) => l.poner(x, y, 2));
    return l;
  },
};

/** Saltos entre dos tonos seguidos de la ficha: pocos, para que siga siendo un dibujo de puntos. */
const ESCALONES = 4;

function mezcla(tonos: readonly number[], t: number): number {
  const v = Math.min(3, Math.max(0, Math.round(t * ESCALONES) / ESCALONES)), i = Math.min(2, Math.floor(v)), f = v - i;
  let c = 0;
  for (const n of [16, 8, 0]) c |= Math.round(((tonos[i] >> n) & 255) * (1 - f) + ((tonos[i + 1] >> n) & 255) * f) << n;
  return c;
}

/** Escribe un dibujo en RGBA a partir de `inicio`. La fila 0 es la de abajo. La cuarta cifra dice cuánto cambia de un sitio a otro. */
export function pintar(nombre: string, d: Dibujo, salida: Uint8Array, inicio: number): void {
  const azar = azarDe(nombre), propio = azarDe(d.trazo + d.tonos[0]), natural = NATURALES[d.trazo];
  const poner = (x: number, y: number, color: number, cambia = d.cambia ?? 0.25) => {
    const i = inicio + (dentro(x) + FINOS * dentro(y)) * 4;
    salida[i] = color >> 16;
    salida[i + 1] = (color >> 8) & 255;
    salida[i + 2] = color & 255;
    salida[i + 3] = Math.round(cambia * 255);
  };
  let tonos: Tonos;
  if (natural) tonos = natural(propio);
  else {
    const doble = TRAZOS[d.trazo]!(propio).tonos, grano = azarDe(`${nombre}/grano`);
    tonos = Float32Array.from({ length: FINOS * FINOS }, (_, i) => doble[((i % FINOS) >> 1) + LADO * (Math.floor(i / FINOS) >> 1)] + (grano() - 0.5) * 0.9);
  }
  tonos.forEach((t, i) => poner(i % FINOS, Math.floor(i / FINOS), mezcla(d.tonos, t)));
  if (d.vetas) {
    const [sombra, brillo] = d.vetas;
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
      const x = Math.floor((i + azar()) * FINOS / 7), y = Math.floor((j + azar()) * FINOS / 7);
      if (azar() < 0.3) continue;
      for (const [a, b] of [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [-1, 0], [1, -1], [2, 1], [0, 2]]) if (azar() < 0.9) poner(x + a, y + b, mezcla([sombra, sombra, brillo, brillo], azar() * 1.6));
      poner(x, y + 1, brillo); poner(x + 1, y, brillo);
    }
  }
  if (d.flores) {
    const [petalo, centro] = d.flores, lado = FINOS / CUBOS_POR_DIBUJO;
    for (let j = 0; j < CUBOS_POR_DIBUJO; j++) for (let i = 0; i < CUBOS_POR_DIBUJO; i++) for (let n = 0; n < 2; n++) {
      const x = i * lado + 2 + Math.floor(azar() * (lado - 5)), y = j * lado + 2 + Math.floor(azar() * (lado - 5));
      poner(x + 1, y - 2, mezcla(d.tonos, 0), 0);
      for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) poner(x + a, y + b, mezcla([0, petalo, petalo, petalo], 3 - azar() * 1.1 * (b < 0 ? 1 : 0)), 0);
      poner(x, y, centro, 0);
    }
  }
  if (!d.flecos) return;
  // La hierba cuelga desigual por arriba de cada cubo, y debajo queda la tierra.
  const { flecos } = d, alto = FINOS / CUBOS_POR_DIBUJO;
  for (let fila = 0; fila < CUBOS_POR_DIBUJO; fila++) {
    let cae = 5;
    for (let x = 0; x < FINOS; x++) {
      cae = Math.min(9, Math.max(3, cae + Math.floor(azar() * 5) - 2));
      for (let k = 0; k <= cae; k++) {
        const y = (fila + 1) * alto - 1 - k;
        if (k === cae) poner(x, y, mezcla(d.tonos, 0.1)); else poner(x, y, mezcla(flecos, (k === 0 ? 2.3 : k === cae - 1 ? 0.7 : 1.6) + (azar() - 0.5) * 1.3), 1);
      }
    }
  }
}
