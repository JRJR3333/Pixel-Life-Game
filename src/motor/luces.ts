// Los bloques que alumbran. Solo unos pocos a la vez, los más cercanos: cada luz cuesta en todos los puntos de la pantalla.
import { Group, PointLight } from 'three';
import type { Punto } from '../comun/puerta.ts';

/** Un grupo de bloques que alumbran, en metros. */
export interface Foco { clave: string; x: number; y: number; z: number; radio: number }
interface Hueco { luz: PointLight; clave: string | null; fuerza: number }

const FUERZA = 3.5;
const CADA = 0.25; // s entre una elección y otra
const CAMBIO = 0.4; // s en encenderse o apagarse, para que no salten

export interface Luces {
  objeto: Group;
  /** De 0 a 1: lo cerca que está el fuego o la lava que más alumbra. */
  readonly cercania: number;
  actualizar(segundos: number, p?: Punto): void;
}

/** cercanos: hasta `n` focos, del que más alumbra al jugador al que menos. */
export function crearLuces(n: number, cercanos: (n: number) => Foco[]): Luces {
  const objeto = new Group();
  const huecos: Hueco[] = Array.from({ length: n }, () => {
    const luz = new PointLight(0xffb066, 0, 1, 1);
    objeto.add(luz);
    return { luz, clave: null, fuerza: 0 };
  });
  let elegidos: Foco[] = [], falta = 0, cercania = 0;
  return {
    objeto,
    get cercania() { return cercania; },
    actualizar(segundos, p) {
      if ((falta -= segundos) <= 0) {
        falta = CADA;
        elegidos = cercanos(n);
        cercania = p ? Math.max(0, ...elegidos.map((f) => 1 - Math.hypot(f.x - p.x, f.y - p.y, f.z - p.z) / f.radio)) : 0;
      }
      const quieren = new Map(elegidos.map((f) => [f.clave, f]));
      for (const h of huecos) if (h.clave !== null && quieren.has(h.clave)) {
        const f = quieren.get(h.clave)!;
        quieren.delete(h.clave);
        h.luz.position.set(f.x, f.y, f.z); // en el borde del mundo puede pasar a la otra copia
        h.fuerza = Math.min(1, h.fuerza + segundos / CAMBIO);
      } else h.fuerza = Math.max(0, h.fuerza - segundos / CAMBIO);
      const esperan = quieren.values();
      for (const h of huecos) {
        if (h.fuerza <= 0) {
          const f = esperan.next().value;
          h.clave = f?.clave ?? null;
          if (f) { h.luz.position.set(f.x, f.y, f.z); h.luz.distance = f.radio; h.fuerza = 0.01; }
        }
        h.luz.intensity = FUERZA * h.fuerza;
      }
    },
  };
}
