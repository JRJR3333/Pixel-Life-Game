// FICHAS DE ERAS Y DESCUBRIMIENTOS. Para añadir uno: copia una ficha y cambia lo que haga falta.
// El orden importa: de los que están abiertos, el poblado muestra el problema del que va antes en la lista.
// Los ids se guardan en la partida: no se cambian nunca. Los textos sí se pueden cambiar.
import type { MapaSucesos } from '../comun/puerta.ts';

/** Lo que mejora en el poblado, en puntos de porcentaje sobre lo inicial. Se suman, nunca se multiplican. */
export type Mejoras = Record<'comida' | 'salud' | 'cobijo' | 'produccion' | 'saber', number>;

/** Lo que puede hacer el jugador. `cazar` es matar un animal; `golpear`, darle un golpe. */
export type Accion = MapaSucesos['hecho']['tipo'];

/** Una forma de ayudar: hacer `accion` con cualquiera de `de` (ids de bloque, animal o útil) `veces` veces. */
export interface Leccion { accion: Accion; de: readonly string[]; veces: number }

export interface Descubrimiento {
  nombre: string;
  era: string;
  /** Lo que el poblado tiene que saber antes. */
  necesita: readonly string[];
  mejora: Partial<Mejoras>;
  problema: string;
  ayuda: string;
  /** Vale cualquiera de ellas; cada una lleva su cuenta. */
  lecciones: readonly Leccion[];
  /** Lo que se anuncia al descubrirlo. */
  anuncio: string;
}

export interface Era { id: string; nombre: string; personas: number; /** El descubrimiento que la abre; la primera no tiene. */ abre: string | null }

export const ERAS: readonly Era[] = [
  { id: 'cavernas', nombre: 'Era de las cavernas', personas: 15, abre: null },
  // De las aldeas solo está el tope de personas: sus descubrimientos aún no existen.
  { id: 'aldeas', nombre: 'Era de las aldeas', personas: 30, abre: 'cultivo' },
];

const PIEDRAS = ['piedra', 'piedra_clara', 'piedra_oscura'], LENA = ['tronco', 'tronco_pino', 'ramas'];
const HOJAS = ['hojas', 'hojas_claras', 'hojas_pino', 'paja'], TIERRAS = ['tierra', 'barro', 'arcilla'];
const PRESAS = ['conejo', 'ciervo', 'oveja', 'gallina', 'jabali'], CON_PIEL = ['conejo', 'ciervo', 'oveja', 'jabali', 'lobo', 'oso'];
// Quien enciende puede decir con qué, qué prende o qué sale.
const CON_QUE_ENCENDER = ['fuego', 'antorcha', ...LENA, 'hojas', 'hojas_claras', 'hojas_pino', 'paja'];
const ANIMALES = [...new Set([...PRESAS, ...CON_PIEL])];

export const DESCUBRIMIENTOS: Record<string, Descubrimiento> = {
  fuego: {
    nombre: 'Fuego', era: 'cavernas', necesita: [], mejora: { salud: 20, cobijo: 20 },
    problema: 'Tiemblan de frío por la noche.',
    ayuda: 'Pon 4 cubos de tronco o enciende un fuego donde te vean.',
    lecciones: [{ accion: 'poner', de: LENA, veces: 4 }, { accion: 'encender', de: CON_QUE_ENCENDER, veces: 1 }],
    anuncio: 'Han descubierto el fuego.',
  },
  piedra_tallada: {
    nombre: 'Piedra tallada', era: 'cavernas', necesita: [], mejora: { produccion: 20 },
    problema: 'Trabajan con las manos y tardan mucho.',
    ayuda: 'Rompe 3 cubos de piedra o talla una piedra donde te vean.',
    lecciones: [{ accion: 'quitar', de: PIEDRAS, veces: 3 }, { accion: 'fabricar', de: ['piedra_mano', 'hacha', 'pico'], veces: 1 }],
    anuncio: 'Han aprendido a tallar la piedra.',
  },
  comida_caliente: {
    nombre: 'Comida caliente', era: 'cavernas', necesita: ['fuego'], mejora: { comida: 20, salud: 20 },
    problema: 'Enferman por comer carne cruda.',
    ayuda: 'Caza un animal para comer donde te vean.',
    lecciones: [{ accion: 'cazar', de: PRESAS, veces: 1 }, { accion: 'fabricar', de: ['carne_asada'], veces: 1 }],
    anuncio: 'Han aprendido a cocinar en la hoguera.',
  },
  lanza: {
    nombre: 'Lanza', era: 'cavernas', necesita: ['piedra_tallada'], mejora: { comida: 20 },
    problema: 'Los cazadores vuelven heridos.',
    ayuda: 'Golpea 3 veces a un animal o fabrica una lanza donde te vean.',
    lecciones: [{ accion: 'golpear', de: ANIMALES, veces: 3 }, { accion: 'fabricar', de: ['lanza'], veces: 1 }],
    anuncio: 'Han fabricado su primera lanza.',
  },
  choza: {
    nombre: 'Choza', era: 'cavernas', necesita: ['piedra_tallada'], mejora: { cobijo: 20 },
    problema: 'No tienen dónde meterse cuando llueve.',
    ayuda: 'Pon 8 cubos de hojas donde te vean, como si fueran un techo.',
    lecciones: [{ accion: 'poner', de: HOJAS, veces: 8 }],
    anuncio: 'Han aprendido a levantar chozas.',
  },
  ropa_piel: {
    nombre: 'Ropa de piel', era: 'cavernas', necesita: ['lanza'], mejora: { salud: 20 },
    problema: 'Pasan frío y no se atreven a subir a la montaña.',
    ayuda: 'Caza 2 animales con pelo o fabrica un abrigo donde te vean.',
    lecciones: [{ accion: 'cazar', de: CON_PIEL, veces: 2 }, { accion: 'fabricar', de: ['abrigo'], veces: 1 }],
    anuncio: 'Han cosido su primera ropa de piel.',
  },
  barro_cocido: {
    nombre: 'Barro cocido', era: 'cavernas', necesita: ['fuego'], mejora: { comida: 20 },
    problema: 'La comida se les estropea.',
    ayuda: 'Pon 6 cubos de tierra o haz un cuenco donde te vean.',
    lecciones: [{ accion: 'poner', de: TIERRAS, veces: 6 }, { accion: 'fabricar', de: ['cuenco'], veces: 1 }],
    anuncio: 'Han aprendido a cocer el barro.',
  },
  cultivo: {
    nombre: 'Cultivo', era: 'cavernas', necesita: ['choza', 'barro_cocido'], mejora: { comida: 20, saber: 20 },
    problema: 'Cada vez hay menos fruta cerca.',
    ayuda: 'Quita 8 cubos de hierba donde te vean, como si fuera un huerto.',
    lecciones: [{ accion: 'quitar', de: ['hierba'], veces: 8 }],
    anuncio: 'Han plantado su primer huerto. Empieza la era de las aldeas.',
  },
};

/** Rechaza las fichas con errores, nombrando la ficha y el campo. */
export function revisar(fichas: Record<string, Descubrimiento>, eras: readonly Era[]): void {
  const existe = (id: string) => Object.hasOwn(fichas, id);
  for (const { id, abre } of eras) if (abre !== null && !existe(abre)) throw new Error(`Era ${id}.abre: no existe «${abre}»`);
  const seguir = (id: string, vistos: string[]): void => {
    if (vistos.includes(id)) throw new Error(`${id}.necesita: en círculo (${[...vistos, id].join(' → ')})`);
    for (const n of fichas[id].necesita) {
      if (!existe(n)) throw new Error(`${id}.necesita: no existe «${n}»`);
      seguir(n, [...vistos, id]);
    }
  };
  for (const [id, d] of Object.entries(fichas)) {
    if (!eras.some((x) => x.id === d.era)) throw new Error(`${id}.era: no existe «${d.era}»`);
    seguir(id, []);
    for (const [cual, v] of Object.entries(d.mejora)) if (!(v >= 0 && v <= 50)) throw new Error(`${id}.mejora.${cual}: ${v} no está entre 0 y 50`);
    if (!d.lecciones.length) throw new Error(`${id}.lecciones: falta al menos una`);
    for (const l of d.lecciones) {
      if (!l.de.length || !(Number.isInteger(l.veces) && l.veces >= 1 && l.veces <= 64)) throw new Error(`${id}.lecciones: «${l.accion}» necesita con qué y de 1 a 64 veces`);
    }
  }
}
