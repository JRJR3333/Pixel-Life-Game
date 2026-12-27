// Cómo se mueve un ser por los cubos: camina, sube escalones, cae, nada y vuela. Barato: mira solo su columna y la de delante.
import { CUBO, Estado, type EstadoEn } from '../comun/puerta.ts';

export interface Cuerpo {
  /** Pies, en metros. */
  x: number; y: number; z: number;
  /** 0 mira hacia -z. */
  giro: number;
  cae: number;
  /** Metros andados; hace avanzar las patas. */
  recorrido: number;
  mojado: boolean;
}
export const crearCuerpo = (x: number, y: number, z: number, giro = 0): Cuerpo => ({ x, y, z, giro, cae: 0, recorrido: 0, mojado: false });

export const cubo = (metros: number): number => Math.floor(metros / CUBO + 1e-6);

const solido = (e: Estado) => e === Estado.solido || e === Estado.sinCargar;

/** Primer sitio donde caben los pies, mirando de arriba abajo; null si no hay. En cubos. */
export function pisar(en: EstadoEn, x: number, y: number, z: number, sube: number, baja: number, alto: number): number | null {
  let libres = 0;
  for (let k = y + sube + alto - 1; k >= y - baja - 1; k--) {
    if (!solido(en(x, k, z))) { libres++; continue; }
    if (libres >= alto && k < y + sube) return k + 1;
    libres = 0;
  }
  return null;
}

export interface Andares {
  /** Cubos de alto que ocupa, que sube de un paso y que se atreve a bajar. */
  alto: number; sube: number; baja: number;
  /** Metros del centro a la cara. */
  radio: number;
}

export const orientar = (c: Cuerpo, dx: number, dz: number, dt: number): void => {
  const falta = Math.atan2(-dx, -dz) - c.giro;
  c.giro += Math.atan2(Math.sin(falta), Math.cos(falta)) * Math.min(1, dt * 8);
};

/** Avanza sobre el suelo hacia (dx, dz), que mide 1 o 0. Devuelve false si algo le corta el paso. */
export function caminar(c: Cuerpo, dx: number, dz: number, velocidad: number, dt: number, a: Andares, en: EstadoEn): boolean {
  const py = cubo(c.y);
  let pasa = true;
  if (velocidad > 0 && (dx || dz)) {
    const paso = velocidad * dt, cx = cubo(c.x + dx * (paso + a.radio)), cz = cubo(c.z + dz * (paso + a.radio));
    if (cx !== cubo(c.x) || cz !== cubo(c.z)) {
      const s = en(cx, py, cz) === Estado.sinCargar ? null : pisar(en, cx, py, cz, c.mojado ? a.sube + 3 : a.sube, c.mojado ? 40 : a.baja, a.alto);
      // Nadie de tierra se mete por su pie donde el agua le cubre.
      pasa = s !== null && (c.mojado || en(cx, s + 2, cz) !== Estado.liquido);
    }
    if (pasa) {
      c.x += dx * paso;
      c.z += dz * paso;
      c.recorrido += paso;
      orientar(c, dx, dz, dt);
    }
  }
  // Pies: suben el escalón deprisa y caen con su peso.
  const cx = cubo(c.x), cz = cubo(c.z);
  if (en(cx, py, cz) === Estado.sinCargar) return pasa;
  if (en(cx, py + 2, cz) === Estado.liquido) {
    c.mojado = true;
    c.cae = 0;
    c.y += Math.min(1.2 * dt, CUBO);
    return pasa;
  }
  c.mojado = en(cx, py + 1, cz) === Estado.liquido;
  if (c.mojado) { c.cae = 0; return pasa; }
  const s = pisar(en, cx, py, cz, a.sube, 8, a.alto) ?? pisar(en, cx, py, cz, 24, 0, a.alto);
  const suelo = s === null ? c.y - 2 : s * CUBO;
  if (suelo >= c.y) {
    c.y = Math.min(suelo, c.y + 4 * dt);
    c.cae = 0;
  } else {
    c.cae = Math.min(20, c.cae + 20 * dt);
    c.y = Math.max(suelo, c.y - c.cae * dt);
    if (c.y === suelo) c.cae = 0;
  }
  return pasa;
}

/** Se mueve por el aire o por el agua hacia la altura `hasta`. Solo pasa por cubos de `medio`. */
export function flotar(c: Cuerpo, dx: number, dz: number, velocidad: number, hasta: number, dt: number, medio: Estado, en: EstadoEn): boolean {
  const nx = c.x + dx * velocidad * dt, nz = c.z + dz * velocidad * dt;
  const lado = Math.max(1, velocidad) * dt, ny = c.y + Math.max(-lado, Math.min(lado, hasta - c.y));
  const cabe = (x: number, y: number, z: number) => en(cubo(x), cubo(y), cubo(z)) === medio;
  const pasa = cabe(nx, c.y, nz);
  if (pasa) {
    if (velocidad > 0 && (dx || dz)) {
      c.x = nx; c.z = nz;
      c.recorrido += velocidad * dt;
      orientar(c, dx, dz, dt);
    }
    if (cabe(nx, ny, nz)) c.y = ny;
  } else if (medio === Estado.aire && cabe(c.x, c.y + lado, c.z)) c.y += lado; // por encima del obstáculo
  return pasa;
}

/** ¿Se ven dos puntos, sin nada sólido en medio? En metros. */
export function seVen(en: EstadoEn, ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  const pasos = Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / CUBO);
  // Sin contar los extremos: lo que se mira puede ser un cubo.
  for (let i = 1; i < pasos - 1; i++) {
    const t = i / pasos;
    if (solido(en(cubo(ax + (bx - ax) * t), cubo(ay + (by - ay) * t), cubo(az + (bz - az) * t)))) return false;
  }
  return true;
}

/** Distancia a la que un rayo entra en una caja con centro en (x, z) y pies en y; Infinity si no la toca. */
export function corte(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, x: number, y: number, z: number, ancho: number, alto: number): number {
  let entra = 0, sale = Infinity;
  for (const [o, d, min, max] of [[ox, dx, x - ancho / 2, x + ancho / 2], [oy, dy, y, y + alto], [oz, dz, z - ancho / 2, z + ancho / 2]]) {
    if (Math.abs(d) < 1e-9) { if (o < min || o > max) return Infinity; continue; }
    const a = (min - o) / d, b = (max - o) / d;
    entra = Math.max(entra, Math.min(a, b));
    sale = Math.min(sale, Math.max(a, b));
  }
  return entra <= sale ? entra : Infinity;
}
