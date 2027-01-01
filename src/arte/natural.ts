// Dibujos de los materiales de la naturaleza: muchos tonos por punto y sin formas grandes que se repitan.
import { type Azar, dentro, PUNTOS } from './lienzo.ts';
import type { Trazo } from './fichas.ts';

/** Tono de cada punto, de 0 (el más oscuro de la ficha) a 3 (el más claro), con todos los valores entre medias. */
export type Tonos = Float32Array;

/** Ruido suave de -1 a 1 que casa por los bordes. nx, ny: cuántas ondas caben a lo ancho y a lo alto. */
function ruido(azar: Azar, nx: number, ny = nx): (x: number, y: number) => number {
  const v = Float32Array.from({ length: nx * ny }, () => azar() * 2 - 1), suave = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const a = (x / PUNTOS) * nx, b = (y / PUNTOS) * ny, i = Math.floor(a), j = Math.floor(b), s = suave(a - i), t = suave(b - j);
    const en = (p: number, q: number) => v[(p % nx) + nx * (q % ny)];
    return (en(i, j) * (1 - s) + en(i + 1, j) * s) * (1 - t) + (en(i, j + 1) * (1 - s) + en(i + 1, j + 1) * s) * t;
  };
}
function cada(f: (x: number, y: number) => number): Tonos {
  const t = new Float32Array(PUNTOS * PUNTOS);
  for (let y = 0; y < PUNTOS; y++) for (let x = 0; x < PUNTOS; x++) t[x + PUNTOS * y] = f(x, y);
  return t;
}
function repartir(n: number, azar: Azar, usar: (x: number, y: number) => void): void {
  const lado = PUNTOS / n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) usar(Math.floor((i + azar()) * lado), Math.floor((j + azar()) * lado));
}
const punto = (t: Tonos, x: number, y: number, v: number) => { t[dentro(x) + PUNTOS * dentro(y)] = v; };
const sumar = (t: Tonos, x: number, y: number, v: number) => { t[dentro(x) + PUNTOS * dentro(y)] += v; };

/** Grieta que corre torcida, oscura y con el borde de abajo iluminado. */
function grieta(t: Tonos, azar: Azar, x: number, y: number, largo: number, cae: number): void {
  for (let i = 0; i < largo; i++) {
    sumar(t, x, y, -1.3);
    sumar(t, x, y - 1, 0.45);
    x++;
    if (azar() < cae) y += azar() < 0.5 ? 1 : -1;
  }
}
function piedra(azar: Azar, nx: number, ny: number, grietas: number): Tonos {
  const a = ruido(azar, nx, ny), b = ruido(azar, nx * 2, ny * 2), c = ruido(azar, 32);
  const t = cada((x, y) => 1.6 + a(x, y) * 0.75 + b(x, y) * 0.5 + c(x, y) * 0.4 + (azar() - 0.5) * 0.55);
  repartir(grietas, azar, (x, y) => grieta(t, azar, x, y, 5 + azar() * 10, 0.35));
  return t;
}

export const NATURALES: Partial<Record<Trazo, (azar: Azar) => Tonos>> = {
  cesped(azar) {
    const a = ruido(azar, 16), t = cada((x, y) => 1.45 + a(x, y) * 0.35 + (azar() - 0.5) * 1.1);
    repartir(18, azar, (x, y) => { // brizna, con su sombra al lado
      const claro = 2.1 + azar() * 0.9, n = 2 + azar() * 2, lado = azar() < 0.5 ? 1 : -1;
      for (let i = 0; i < n; i++) punto(t, x + (i > 1 ? lado : 0), y + i, claro);
      punto(t, x + 1, y, 0.4 + azar() * 0.5);
    });
    repartir(9, azar, (x, y) => punto(t, x, y, 0));
    return t;
  },
  suelo(azar) {
    const a = ruido(azar, 10), b = ruido(azar, 24), t = cada((x, y) => 1.35 + a(x, y) * 0.55 + b(x, y) * 0.5 + (azar() - 0.5) * 0.8);
    repartir(8, azar, (x, y) => { // china medio enterrada
      if (azar() < 0.45) return;
      const ancho = 1 + Math.floor(azar() * 3);
      for (let i = 0; i <= ancho; i++) { punto(t, x + i, y, 2.5 + azar() * 0.5); punto(t, x + i, y - 1, 0.2); }
    });
    return t;
  },
  roca: (azar) => piedra(azar, 8, 8, 4),
  estratos: (azar) => piedra(azar, 5, 12, 5),
  playa(azar) {
    const a = ruido(azar, 6, 12), b = ruido(azar, 20);
    const t = cada((x, y) => 1.7 + a(x, y) * 0.45 + b(x, y) * 0.3 + (azar() - 0.5) * 0.75);
    repartir(7, azar, (x, y) => punto(t, x, y, azar() < 0.5 ? 0 : 3));
    return t;
  },
  nieve(azar) {
    const a = ruido(azar, 6), b = ruido(azar, 16), t = cada((x, y) => 2.1 + a(x, y) * 0.5 + b(x, y) * 0.35 + (azar() - 0.5) * 0.45);
    repartir(6, azar, (x, y) => punto(t, x, y, 3));
    return t;
  },
  madera(azar) { // tiras a lo alto, partidas y con surcos hondos
    const a = ruido(azar, 16, 3), b = ruido(azar, 32, 8), tuerce = ruido(azar, 4, 4);
    const t = cada((x, y) => {
      const surco = Math.abs(((x + Math.round(tuerce(x, y) * 1.6) + 64) % 5) - 2);
      return 1.55 + a(x, y) * 0.5 + b(x, y) * 0.45 + (azar() - 0.5) * 0.5 - (surco === 2 && b(x, y) > -0.55 ? 1.15 : 0) + (surco === 0 ? 0.35 : 0);
    });
    repartir(7, azar, (x, y) => { for (let i = 0; i < 4; i++) { sumar(t, x + i, y, -1.1); sumar(t, x + i, y - 1, 0.5); } });
    return t;
  },
  hojarasca(azar) { // hojas sueltas sobre huecos oscuros
    const a = ruido(azar, 12), t = cada((x, y) => 0.25 + Math.max(0, a(x, y)) * 0.6 + azar() * 0.35);
    for (const [n, alto] of [[15, 1.1], [14, 1.7], [11, 2.3]] as const) repartir(n, azar, (x, y) => {
      const v = alto + (azar() - 0.5) * 0.7, lado = azar() < 0.5 ? 1 : -1;
      punto(t, x, y, v); punto(t, x + lado, y, v - 0.15); punto(t, x, y + 1, v + 0.35);
      punto(t, x + lado, y + 1, v + 0.2); punto(t, x + lado * 2, y + 1, v);
      if (azar() < 0.5) punto(t, x + lado, y + 2, v + 0.5);
    });
    return t;
  },
  oleaje(azar) {
    const a = ruido(azar, 3, 6), b = ruido(azar, 8, 16);
    return cada((x, y) => 1.35 + a(x, y) * 0.5 + b(x, y) * 0.55);
  },
};
