// Iconos de la mochila: salen de la misma ficha que el bloque o el útil, así que uno nuevo ya tiene el suyo.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { aspectoOGris, coloresDe } from './aspectos.ts';
import { montar, UTILES } from './figuras.ts';

type P2 = [number, number];
const LUZ = [0.82, 0.62, 1.12]; // cara derecha, izquierda y arriba
const aCss = (color: number, luz: number) => `rgb(${[16, 8, 0].map((n) => Math.min(255, Math.round(((color >> n) & 255) * luz))).join()})`;

function cubo(c: CanvasRenderingContext2D, id: string, lado: number): void {
  const a = aspectoOGris(id), n = 8, u = lado * 0.43, cx = lado / 2, cy = lado / 2;
  c.globalAlpha = Math.max(a.opacidad, 0.55);
  // Ejes de cada cara en la pantalla: origen, hacia la derecha y hacia arriba.
  const x = u * 0.88, y = u * 0.5, caras: [number, P2, P2, P2, number][] = [
    [a.lados, [cx - x, cy - y], [x, y], [0, u], LUZ[1]],
    [a.lados, [cx, cy], [x, -y], [0, u], LUZ[0]],
    [a.arriba, [cx - x, cy - y], [x, y], [x, -y], LUZ[2]],
  ];
  caras.forEach(([capa, o, d, b, luz], cara) => {
    const puntos = coloresDe(capa);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        // A los lados se cuenta desde abajo.
        const color = puntos[i + 32 * j], p = i / n, q = (cara === 2 ? j : n - 1 - j) / n, k = 1.06 / n;
        const en = (s: number, t: number): P2 => [o[0] + d[0] * s + b[0] * t, o[1] + d[1] * s + b[1] * t];
        c.fillStyle = aCss(color, a.brillo > 0 ? 1 : luz);
        c.beginPath();
        c.moveTo(...en(p, q)); c.lineTo(...en(p + k, q)); c.lineTo(...en(p + k, q + k)); c.lineTo(...en(p, q + k));
        c.fill();
      }
  });
}

/** Las caras que miran hacia aquí, de atrás hacia delante. */
function util(c: CanvasRenderingContext2D, id: string, lado: number): void {
  const vista = new Matrix4().makeRotationFromEuler(new Euler(0.5, 0.75, 0)).multiply(new Matrix4().makeRotationZ(-0.45));
  const caras: { p: Vector3[]; color: number; luz: number; z: number }[] = [];
  for (const { en, caja, color, punta, gira } of montar(id).piezas.slice(1)) {
    const m = new Matrix4().compose(new Vector3(...en), new Quaternion().setFromEuler(new Euler(...gira, 'YXZ')), new Vector3(1, 1, 1)).premultiply(vista);
    const v = (x: number, y: number, z: number) => { const k = y > 0 ? punta : 1; return new Vector3(x * caja[0] * k / 2, y * caja[1] / 2, z * caja[2] * k / 2).applyMatrix4(m); };
    for (const [a, b, d, e] of [
      [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]],
      [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
      [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]],
    ] as [number, number, number][][]) {
      const p = [v(...a), v(...b), v(...d), v(...e)];
      const normal = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize();
      if (normal.z <= 0) continue;
      caras.push({ p, color, luz: 0.72 + 0.35 * normal.y + 0.12 * normal.x + 0.1 * normal.z, z: p.reduce((s, q) => s + q.z, 0) });
    }
  }
  caras.sort((a, b) => a.z - b.z);
  const todos = caras.flatMap((q) => q.p), rango = (e: 'x' | 'y') => [Math.min(...todos.map((q) => q[e])), Math.max(...todos.map((q) => q[e]))];
  const [x0, x1] = rango('x'), [y0, y1] = rango('y'), k = (lado * 0.86) / Math.max(x1 - x0, y1 - y0);
  for (const { p, color, luz } of caras) {
    c.fillStyle = c.strokeStyle = aCss(color, luz);
    c.beginPath();
    for (const q of p) c.lineTo(lado / 2 + (q.x - (x0 + x1) / 2) * k, lado / 2 - (q.y - (y0 + y1) / 2) * k);
    c.closePath(); c.fill(); c.stroke();
  }
}

/** Dibuja un bloque, por su aspecto, o un útil. Lo desconocido sale gris. */
export function icono(id: string, lado = 64): HTMLCanvasElement {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = lado;
  const c = lienzo.getContext('2d')!;
  if (Object.hasOwn(UTILES, id)) util(c, id, lado); else cubo(c, id, lado);
  return lienzo;
}
