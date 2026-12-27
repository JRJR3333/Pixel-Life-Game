// PLANOS DE LAS OBRAS. Cada uno da la lista de cubos en el orden en que se ponen, de abajo arriba.
// (0, 0, 0) es el primer cubo libre en el centro del sitio; la entrada mira hacia +z y `girar` la vuelve hacia donde haga falta.
import type { Celda } from '../comun/puerta.ts';
import type { Dado } from './azar.ts';
import { bloque } from './mapa.ts';

export type Pieza = Celda & { bloque: number };
export interface Plano {
  piezas: Pieza[];
  /** Cubos del centro al borde. */
  medio: number;
  /** Cuánta gente duerme dentro. */
  camas: number;
}

// Mientras a Mundo le falte un bloque, se usa el siguiente de la lista.
const RAMAS = () => bloque('ramas', 'tronco'), PAJA = () => bloque('paja', 'hojas'), PIEL = () => bloque('piel', 'tierra');
const BARRO = () => bloque('barro', 'tierra'), PIEDRA = () => bloque('piedra'), TRONCO = () => bloque('tronco');

const ordenar = (p: Pieza[]) => p.sort((a, b) => a.y - b.y || Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));

export const PLANOS: Record<string, (dado: Dado) => Plano> = {
  /** Redonda, de ramas sobre un zócalo de barro, con techo de paja en punta. */
  choza(dado) {
    const r = dado() < 0.5 ? 6 : 7, alto = 8, zocalo = 1 + Math.floor(dado() * 3), piezas: Pieza[] = [];
    const ramas = RAMAS(), barro = BARRO(), paja = PAJA();
    const anillo = (radio: number, y: number, que: number, hueco = false) => {
      for (let z = -radio; z <= radio; z++) for (let x = -radio; x <= radio; x++) {
        const d = Math.hypot(x, z);
        if (d > radio + 0.4 || d <= radio - 0.6) continue;
        if (hueco && z > 0 && Math.abs(x) <= 2) continue;
        piezas.push({ x, y, z, bloque: que });
      }
    };
    for (let y = 0; y < alto; y++) anillo(r, y, y < zocalo ? barro : ramas, true);
    for (let i = r + 1, y = alto; i >= 0; i--, y++) { anillo(i, y, paja); if (i > 0) anillo(i - 1, y, paja); }
    return { piezas: ordenar(piezas), medio: r + 1, camas: 4 };
  },
  /** Un cerco de piedras con brasas. */
  hoguera() {
    const piezas: Pieza[] = [], piedra = PIEDRA(), brasas = bloque('brasas', 'piedra_oscura');
    for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) {
      const d = Math.hypot(x, z);
      if (d < 2.4) piezas.push({ x, y: 0, z, bloque: d > 1.4 ? piedra : brasas });
    }
    return { piezas, medio: 2, camas: 0 };
  },
  /** Dos palos y una pared inclinada de pieles. */
  paravientos(dado) {
    const piezas: Pieza[] = [], medio = 5 + Math.floor(dado() * 2), palo = TRONCO(), piel = PIEL();
    for (let y = 0; y < 7; y++) for (let x = -medio; x <= medio; x++) {
      const poste = Math.abs(x) === medio;
      piezas.push({ x, y, z: -3 + Math.floor(y / 2), bloque: poste ? palo : piel });
      if (poste && y % 2 === 1) piezas.push({ x, y, z: -4 + Math.floor(y / 2), bloque: palo });
    }
    return { piezas: ordenar(piezas), medio: medio + 1, camas: 3 };
  },
  /** Cuatro postes, techo de tela y cestas delante. */
  puesto() {
    const piezas: Pieza[] = [], palo = TRONCO(), a = bloque('tela_a', 'hojas_claras'), b = bloque('tela_b', 'tela_a', 'hojas'), cesta = bloque('cesta', 'tronco');
    for (let y = 0; y < 9; y++) for (const x of [-5, 5]) for (const z of [-3, 3]) piezas.push({ x, y, z, bloque: palo });
    for (let z = -4; z <= 4; z++) for (let x = -6; x <= 6; x++) piezas.push({ x, y: 9, z, bloque: Math.floor((x + 6) / 2) % 2 ? a : b });
    for (let x = -3; x <= 3; x++) for (const y of [0, 1, 2]) if (y < 2 || x % 2) piezas.push({ x, y, z: 3, bloque: y < 2 ? palo : cesta });
    return { piezas: ordenar(piezas), medio: 6, camas: 0 };
  },
  /** Un tajo de piedra, un tronco y una mesa. */
  taller() {
    const piezas: Pieza[] = [], piedra = PIEDRA(), palo = TRONCO(), mesa = bloque('mesa', 'tronco');
    for (let y = 0; y < 3; y++) for (const x of [-1, 0]) for (const z of [2, 3]) piezas.push({ x, y, z, bloque: piedra });
    for (let x = -5; x <= 0; x++) piezas.push({ x, y: 0, z: -2, bloque: palo }, { x, y: 1, z: -2, bloque: palo });
    for (let y = 0; y < 3; y++) for (const x of [3, 4]) for (const z of [0, 1]) piezas.push({ x, y, z, bloque: y < 2 ? palo : mesa });
    return { piezas: ordenar(piezas), medio: 5, camas: 0 };
  },
  /** Surcos con trigo y una cerca baja. */
  huerto() {
    const piezas: Pieza[] = [], palo = TRONCO(), trigo = bloque('trigo', 'hojas_claras');
    for (let z = -7; z <= 7; z++) for (let x = -7; x <= 7; x++) {
      const borde = Math.max(Math.abs(x), Math.abs(z)) === 7;
      if (borde ? (x + z) % 2 === 0 && !(z === 7 && Math.abs(x) <= 2) : x % 3 === 0 && Math.abs(z) < 6) {
        piezas.push({ x, y: 0, z, bloque: borde ? palo : trigo }, { x, y: 1, z, bloque: borde ? palo : trigo });
      }
    }
    return { piezas: ordenar(piezas), medio: 8, camas: 0 };
  },
};

/** Gira un plano en cuartos de vuelta: con 0 la entrada mira a +z; con 1, a +x; con 2, a -z; con 3, a -x. */
export const girar = (p: Celda, cuartos: number): { x: number; z: number } =>
  [{ x: p.x, z: p.z }, { x: p.z, z: -p.x }, { x: -p.x, z: -p.z }, { x: -p.z, z: p.x }][cuartos & 3];
