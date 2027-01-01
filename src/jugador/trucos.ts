// Ajustes de desarrollador del jugador: ir a sitios, volar, no morir, darse cosas. No se guardan en la partida.
import { CUBO, Estado, type Bloque, type Entorno, type Punto, type Truco } from '../comun/puerta.ts';
import type { Constantes } from './constantes.ts';
import type { Cuerpo } from './cuerpo.ts';
import type { Mochila } from './mochila.ts';

/** Con `dibujo`, cada opción lleva su icono. */
export interface TrucoDibujado extends Truco { dibujo?(id: string): HTMLElement }

export interface MediosTrucos {
  entorno: Entorno;
  cuerpo: Cuerpo;
  constantes: Constantes;
  mochila: Mochila;
  bloques: readonly Bloque[];
  utiles: readonly { id: string }[];
  nacimiento: Punto;
  nombre(id: string): string;
  icono(id: string): HTMLElement;
  /** Lleva al jugador allí y sigue el juego. */
  ir(p: Punto, giro?: number): void;
  /** Abre el mapa grande para tocar un punto. */
  elegirEnMapa(): void;
  /** Tras dejar de volar puede estar dentro de algo. */
  recolocar(): void;
  romperDeUnGolpe: { si: boolean };
}

const VELOCES: Record<string, string> = { 1: 'Normal', 2: '×2', 5: '×5' };
const DE_GOLPE = 64;

/** Truco que se queda puesto hasta que se quita. */
const interruptor = (id: string, nombre: string, puesto: () => boolean, poner: (si: boolean) => void): Truco => ({
  id, grupo: 'Jugador', nombre, elegida: () => (puesto() ? 'si' : 'no'), usar() { poner(!puesto()); },
});

export function trucosDeJugador(m: MediosTrucos): TrucoDibujado[] {
  const { entorno, cuerpo, constantes, mochila, bloques } = m;
  const poblados = entorno.vida?.poblados ?? [];
  return [
    ...(poblados.length ? [{
      id: 'poblado', grupo: 'Lugar', nombre: 'Ir a un poblado', opciones: poblados.map((p) => ({ id: String(p.id), nombre: p.nombre })),
      usar(id?: string) {
        const p = poblados.find((x) => String(x.id) === id);
        if (!p) return;
        // Al borde, mirando hacia el centro.
        const x = p.centro.x, z = p.centro.z + p.radio * 0.75;
        m.ir({ x, y: enSuelo(entorno, x, z), z }, 0);
      },
    }] : []),
    { id: 'inicio', grupo: 'Lugar', nombre: 'Ir al inicio', usar() { m.ir(m.nacimiento); } },
    { id: 'mapa', grupo: 'Lugar', nombre: 'Tocar un punto del mapa', usar() { m.elegirEnMapa(); } },
    interruptor('intocable', 'Sin daño ni hambre', () => constantes.intocable, (si) => { constantes.intocable = si; }),
    interruptor('volar', 'Volar y atravesar cubos', () => cuerpo.vuela, (si) => { cuerpo.vuela = si; if (!si) m.recolocar(); }),
    interruptor('golpe', 'Romper de un golpe', () => m.romperDeUnGolpe.si, (si) => { m.romperDeUnGolpe.si = si; }),
    {
      id: 'correr', grupo: 'Jugador', nombre: 'Velocidad al correr y volar', opciones: Object.entries(VELOCES).map(([id, nombre]) => ({ id, nombre })),
      elegida: () => String(cuerpo.veloz), usar(id) { cuerpo.veloz = Number(id); },
    },
    { id: 'llenar', grupo: 'Jugador', nombre: 'Llenar vida, hambre y sed', usar() { constantes.revivir(); return 'Todo lleno'; } },
    {
      id: 'dar', grupo: 'Dar objetos', nombre: `Bloques de ${DE_GOLPE} en ${DE_GOLPE}, útiles de uno en uno`,
      opciones: [...m.utiles.filter((u) => !bloques.some((b) => b.id === u.id)), ...bloques.filter(seDa)]
        .map(({ id }) => ({ id, nombre: m.nombre(id) })),
      dibujo: (id) => m.icono(id),
      usar(id) {
        const pide = bloques.some((b) => b.id === id) ? DE_GOLPE : 1, n = mochila.meter(id!, pide);
        return n ? `${n} × ${m.nombre(id!)}. Llevas ${mochila.cuantos(id!)}` : 'Mochila llena';
      },
    },
    { id: 'vaciar', grupo: 'Dar objetos', nombre: 'Vaciar la mochila', usar() { mochila.vaciar(); return 'Mochila vacía'; } },
  ];
}

/** Los niveles del agua y de la lava son bloques aparte y sin dibujo propio: solo se da el lleno. */
export const seDa = (b: Bloque): boolean => b.estado === Estado.solido || (b.estado === Estado.liquido && b.id === b.aspecto);

export const enSuelo = (entorno: Entorno, x: number, z: number): number => entorno.sueloEn(Math.floor(x / CUBO), Math.floor(z / CUBO)) * CUBO;
