// Ajustes de desarrollador de los animales y los poblados. Para añadir uno, copia una ficha.
import { CUBO, type Entorno, MUNDO, type Truco, copiaCercana } from '../comun/puerta.ts';
import type { Fauna } from './fauna.ts';
import { IDS_ESPECIES, type IdEspecie, especie } from './fichas.ts';
import type { Poblado } from './poblado.ts';

const DELANTE = 4; // metros a los que aparece un animal
const CERCA = 60; // metros en los que se quitan los hostiles
const LADO = MUNDO.lado * CUBO;

export function trucosDeVida(e: Entorno, fauna: Fauna, poblados: readonly Poblado[], mira: Readonly<{ x: number; z: number }>): Truco[] {
  const lejos = (p: Poblado) => Math.hypot(copiaCercana(p.centro.x, e.jugador.x, LADO) - e.jugador.x, copiaCercana(p.centro.z, e.jugador.z, LADO) - e.jugador.z);
  const terminar = (todas: boolean, nada: string) => {
    const hechas = poblados.flatMap((p) => p.terminar(todas).map((nombre) => `${nombre} (${p.nombre})`));
    return hechas.length ? `Terminado: ${hechas.join(', ')}` : nada;
  };
  return [
    {
      id: 'crear-animal', grupo: 'Animales', nombre: 'Crear delante',
      opciones: IDS_ESPECIES.map((id) => ({ id, nombre: especie(id).nombre })),
      usar(id) {
        const f = especie(id as IdEspecie), { x, y, z } = e.jugador;
        if (fauna.crear(id as IdEspecie, { x: x + mira.x * DELANTE, y, z: z + mira.z * DELANTE })) return `${f.nombre}: creado`;
        return f.medio === 'agua' ? 'No hay agua cerca' : 'Delante no hay sitio';
      },
    },
    {
      id: 'quitar-hostiles', grupo: 'Animales', nombre: 'Quitar hostiles cercanos',
      usar() { const n = fauna.quitarHostiles(CERCA); return n ? `Hostiles quitados: ${n}` : `No hay hostiles a menos de ${CERCA} m`; },
    },
    {
      id: 'ataques', grupo: 'Animales', nombre: 'Los animales atacan', opciones: [{ id: 'si', nombre: 'Sí' }, { id: 'no', nombre: 'No' }],
      elegida: () => (fauna.pacificos ? 'no' : 'si'),
      usar(id) { fauna.pacificos = id === 'no'; },
    },
    { id: 'terminar-obras', grupo: 'Poblados', nombre: 'Terminar obras en marcha', usar: () => terminar(false, 'No hay ninguna obra en marcha') },
    { id: 'todas-las-obras', grupo: 'Poblados', nombre: 'Construirlo todo ya', usar: () => terminar(true, 'Ya está todo construido') },
    {
      id: 'anadir-persona', grupo: 'Poblados', nombre: 'Añadir una persona',
      usar() {
        const p = [...poblados].sort((a, b) => lejos(a) - lejos(b))[0];
        return `Llega ${p.presentar(p.llega())}, a ${p.nombre}`;
      },
    },
  ];
}
