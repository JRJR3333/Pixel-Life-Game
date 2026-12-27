// Lo que el área 4 mira del terreno sin que esté cargado. Todo en cubos.
import type { Generador, Punto } from '../comun/puerta.ts';
import { BLOQUES, crearGenerador, llanosDe } from '../mundo/puerta.ts';
import type { Ambiente } from './fichas.ts';

export interface Mapa {
  /** Centros reservados para los poblados. */
  llanos: readonly { x: number; z: number }[];
  /** Donde empieza el jugador. */
  inicio: Punto;
  relieve: Generador['relieve'];
}

export function crearMapa(semilla: string): Mapa {
  const g = crearGenerador(semilla);
  return { llanos: llanosDe(semilla), inicio: g.nacimiento(), relieve: g.relieve.bind(g) };
}

/** Número de un bloque por su id. Si aún no existe, el del primero de la lista que sí. */
export function bloque(...ids: string[]): number {
  for (const id of ids) {
    const n = BLOQUES.findIndex((b) => b.id === id);
    if (n >= 0) return n;
  }
  throw new Error(`No existe ningún bloque de estos: ${ids.join(', ')}`);
}

export interface Muestra { x: number; z: number; y: number; ambiente: Ambiente; /** Primer cubo libre sobre el agua, o 0. */ agua: number }

/** Mira un cuadrado cada `paso` cubos: qué ambiente hay en cada sitio. */
export function mirar(mapa: Mapa, x0: number, z0: number, paso: number, lado: number): Muestra[] {
  const n = lado * lado;
  const suelo = new Int16Array(n), copas = new Int16Array(n), agua = new Int16Array(n), que = new Uint16Array(n), otro = new Uint16Array(n);
  mapa.relieve(x0, z0, paso, lado, false, suelo, que, agua);
  mapa.relieve(x0, z0, paso, lado, true, copas, otro, new Int16Array(n));
  const arbol = (i: number, k: number) => i >= 0 && k >= 0 && i < lado && k < lado && copas[i + lado * k] > suelo[i + lado * k];
  const salida: Muestra[] = [];
  for (let k = 0, j = 0; k < lado; k++) for (let i = 0; i < lado; i++, j++) {
    let cerca = false;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cerca ||= arbol(i + a, k + b);
    const hondo = agua[j] > suelo[j] ? agua[j] : 0;
    const ambiente: Ambiente = hondo ? 'agua' : /piedra|nieve|grava/.test(BLOQUES[que[j]].id) ? 'monte' : cerca ? 'bosque' : 'pradera';
    salida.push({ x: x0 + i * paso, z: z0 + k * paso, y: suelo[j], ambiente, agua: hondo });
  }
  return salida;
}

/** ¿Hay sitio llano, seco y sin árboles en un cuadrado con centro en (x, z)? */
export function despejado(mapa: Mapa, x: number, z: number, medio: number, desnivel: number): boolean {
  const m = mirar(mapa, Math.round(x) - medio, Math.round(z) - medio, 2, medio + 1);
  const alturas = m.map((p) => p.y);
  return m.every((p) => p.ambiente === 'pradera') && Math.max(...alturas) - Math.min(...alturas) <= desnivel;
}
