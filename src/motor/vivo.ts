// Crea las partes vivas del juego, las pone en contacto y las hace avanzar. No sabe qué hace cada una por dentro.
import type { Object3D } from 'three';
import type { Datos, Entorno, Historia, Materia, Parte, Vida } from '../comun/puerta.ts';
import type { Guardadas } from './partida.ts';
import { crearReloj, type RelojMotor } from './reloj.ts';
import { trucosDeTiempo } from './trucos.ts';

type Crear<T> = (entorno: Entorno, guardado: unknown) => T;
/** Las puertas de cada área. La que falte se queda en null. */
export interface Fabricas { materia?: Crear<Materia>; vida?: Crear<Vida>; historia?: Crear<Historia> }

export interface Vivo {
  entorno: Entorno;
  /** Lo que las partes añaden a la escena. */
  objetos: Object3D[];
  /** Una vez por imagen y solo mientras se juega. */
  avanzar(segundos: number): void;
  /** Lo que hay que conservar. Si una parte falla, se deja lo último suyo que valía. */
  guardar(): Guardadas;
  datos(): Datos;
}

export function crearVivo(
  base: Omit<Entorno, 'reloj' | 'materia' | 'vida' | 'historia'>, fabricas: Fabricas, guardadas: Guardadas, conTrucos = false,
): Vivo {
  const reloj: RelojMotor = crearReloj(guardadas.reloj);
  const hechas: { materia: Materia | null; vida: Vida | null; historia: Historia | null } = { materia: null, vida: null, historia: null };
  const entorno: Entorno = {
    ...base, reloj,
    get materia() { return hechas.materia; },
    get vida() { return hechas.vida; },
    get historia() { return hechas.historia; },
    ...(conTrucos && { trucos: () => [...trucosDeTiempo(reloj), ...partes.flatMap(([, p]) => p.trucos?.() ?? [])] }),
  };
  // Ninguna se enseña a las demás hasta que están todas: así el orden no importa.
  const materia = fabricas.materia?.(entorno, guardadas.materia ?? null) ?? null;
  const vida = fabricas.vida?.(entorno, guardadas.vida ?? null) ?? null;
  const historia = fabricas.historia?.(entorno, guardadas.historia ?? null) ?? null;
  Object.assign(hechas, { materia, vida, historia });

  const partes = Object.entries(hechas).filter((p): p is [string, Materia | Vida | Historia] => p[1] !== null) as [string, Parte][];
  const ms = new Map(partes.map(([nombre]) => [nombre, 0]));
  let ultimas = guardadas;
  return {
    entorno,
    objetos: partes.flatMap(([, p]) => p.objeto ?? []),
    avanzar(segundos) {
      // Solo corre más el día: si corrieran también los pasos, los animales irían a saltos.
      reloj.avanzar(segundos * reloj.ritmo);
      for (const [nombre, p] of partes) {
        const antes = performance.now();
        p.avanzar(segundos);
        ms.set(nombre, ms.get(nombre)! + (performance.now() - antes - ms.get(nombre)!) * 0.05);
      }
    },
    guardar() {
      const r: Guardadas = { ...ultimas, reloj: reloj.segundos };
      for (const [nombre, p] of partes) {
        try { if (p.guardar) r[nombre] = p.guardar(); } catch (error) { console.error(`Sin guardar ${nombre}:`, error); }
      }
      return ultimas = r;
    },
    datos: () => Object.assign({ Hora: `día ${reloj.dia}, ${(reloj.hora * 24).toFixed(1)} h` },
      ...partes.map(([nombre, p]) => ({ [`Pensar ${nombre}`]: `${ms.get(nombre)!.toFixed(1)} ms`, ...p.datos?.() }))) as Datos,
  };
}
