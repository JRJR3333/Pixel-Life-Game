// FICHAS DE BLOQUES. Para añadir uno: copia una ficha y cambia lo que haga falta.
// `hereda` copia otra ficha entera. `golpes`: de 1 a 200 a mano, o null si no se puede romper.
// `suelta`: bloque que deja al romperse, o null si no deja nada; si falta, se suelta a sí mismo.
// `aspecto` es el nombre con el que Arte lo dibuja; si falta, es el del bloque.
import { type Bloque, Estado } from '../comun/puerta.ts';

export interface DatosBloque {
  hereda?: string;
  estado?: 'solido' | 'liquido' | 'gas';
  aspecto?: string;
  golpes?: number | null;
  suelta?: string | null;
  /** Metros que ilumina, de 0 a 20. */
  luz?: number;
  /** Para las herramientas y las reglas de otras áreas: madera, piedra, tierra, planta, calienta. */
  etiquetas?: string[];
  /** Cubos que aguanta a los lados sin nada debajo, de 0 (cae) a 16. Si falta, no cae nunca. */
  apoyo?: number;
  /** Líquidos: `de` es el líquido quieto del que sale y `nivel`, los cubos que aún puede avanzar, de 1 a 16. */
  corre?: { de: string; nivel: number };
  /** Líquidos: entre dos cubos quietos sale otro quieto, así que no se agota. */
  renace?: boolean;
  /** Apaga el fuego y enfría la lava. */
  moja?: boolean;
  /** En qué se convierte al mojarse. */
  mojado?: string;
  /** Contagio del fuego a cada vecino en el primer salto, de 0 a 0,3. */
  arde?: number;
  /** Qué queda al quemarse; si falta, aire. */
  quemado?: string;
  /** Grados que suma a su lado; bajan hasta cero a los dos metros. */
  calor?: number;
  /** Puntos de vida por segundo que quita al tocarlo, de 0 a 100, y puntos de sed que da al beberlo. */
  quema?: number; sed?: number;
  /** En qué se convierte cuando el sitio está a 0 °C o menos, y cuando está por encima. */
  helado?: string; fundido?: string;
  /** Se cubre con este bloque si lo tiene al lado y hay aire encima. */
  brota?: string;
  /** Partes de un árbol: sin madera que toque el suelo, la madera cae; sin madera cerca, las hojas también. */
  arbol?: 'madera' | 'hojas';
}

const DATOS: Record<string, DatosBloque> = {
  hierba: { hereda: 'tierra', suelta: 'tierra', arde: 0.3, quemado: 'tierra', brota: undefined },
  tierra: { estado: 'solido', golpes: 2, apoyo: 4, brota: 'hierba', etiquetas: ['tierra'] },
  arena: { estado: 'solido', golpes: 1, apoyo: 0, etiquetas: ['tierra'] },
  grava: { hereda: 'arena' },
  piedra: { estado: 'solido', golpes: 12, etiquetas: ['piedra'] },
  piedra_clara: { hereda: 'piedra' },
  piedra_oscura: { hereda: 'piedra' },
  nieve: { estado: 'solido', golpes: 1, apoyo: 4, etiquetas: ['tierra'] },
  roca_fondo: { hereda: 'piedra', golpes: null },
  tronco: { estado: 'solido', golpes: 6, arde: 0.08, arbol: 'madera', etiquetas: ['madera'] },
  tronco_pino: { hereda: 'tronco' },
  hojas: { estado: 'solido', golpes: 1, arde: 0.15, arbol: 'hojas', etiquetas: ['planta'] },
  hojas_claras: { hereda: 'hojas' },
  hojas_pino: { hereda: 'hojas' },
  agua: { estado: 'liquido', golpes: null, corre: { de: 'agua', nivel: 12 }, renace: true, moja: true, helado: 'hielo', sed: 20 },
  lava: { estado: 'liquido', golpes: null, corre: { de: 'lava', nivel: 6 }, mojado: 'piedra_oscura', calor: 120, luz: 14, quema: 40, etiquetas: ['calienta'] },
  hielo: { estado: 'solido', golpes: 4, fundido: 'agua', etiquetas: ['piedra'] },
  /** Lo que arde se vuelve fuego unos segundos. Si lo coloca alguien, como en una hoguera, se queda encendido y no contagia. */
  fuego: { estado: 'solido', golpes: 1, suelta: null, calor: 60, luz: 10, quema: 15, mojado: 'ceniza', etiquetas: ['calienta'] },
  /** Hoguera: no se apaga sola ni propaga el fuego. */
  brasas: { hereda: 'fuego', calor: 40, luz: 5, quema: 8 },
  ceniza: { hereda: 'arena' },
  ramas: { estado: 'solido', golpes: 2, arde: 0.15, etiquetas: ['madera'] },
  tabla: { hereda: 'ramas', golpes: 4, arde: 0.08 },
  mesa: { hereda: 'tabla', golpes: 6 },
  cesta: { hereda: 'ramas' },
  paja: { estado: 'solido', golpes: 1, arde: 0.3, etiquetas: ['planta'] },
  trigo: { hereda: 'paja', aspecto: 'paja' },
  bayas: { hereda: 'paja', aspecto: 'hojas', arde: 0.15 },
  piel: { estado: 'solido', golpes: 1, arde: 0.1 },
  tela_a: { hereda: 'piel', arde: 0.2 },
  tela_b: { hereda: 'tela_a' },
  carne: { estado: 'solido', golpes: 1, aspecto: 'piel' },
  barro: { hereda: 'tierra', brota: undefined },
  arcilla: { hereda: 'barro' },
  adobe: { hereda: 'piedra', golpes: 8 },
  piedra_tallada: { hereda: 'piedra' },
  carbon: { hereda: 'piedra', golpes: 14 },
  cobre: { hereda: 'piedra', golpes: 16 },
  estano: { hereda: 'cobre' },
  gas: { estado: 'gas', golpes: null },
};
// El líquido que corre: un bloque por cada nivel, igual que el quieto menos en lo que solo hace el quieto.
for (const id of ['agua', 'lava']) for (let n = DATOS[id].corre!.nivel - 1; n > 0; n--)
  DATOS[`${id}_${n}`] = { hereda: id, aspecto: id, corre: { de: id, nivel: n }, renace: false, helado: undefined };

export const AIRE = 0;

/** Lo que usan las reglas de la materia, con los nombres ya cambiados por números. */
export interface Materia {
  solido: boolean;
  apoyo: number | null;
  /** Número del líquido quieto, o 0 si no corre. */
  liquido: number; nivel: number;
  renace: boolean; moja: boolean; mojado: number;
  arde: number; quemado: number; calor: number;
  helado: number; fundido: number; brota: number;
  arbol: 'madera' | 'hojas' | null;
}

/** Completa las fichas y rechaza las que tienen errores, nombrando la ficha y el campo. */
function completar(datos: Record<string, DatosBloque>): [string, DatosBloque][] {
  const resolver = (id: string, vistos: string[]): DatosBloque => {
    const d = Object.hasOwn(datos, id) ? datos[id] : undefined;
    if (!d) throw new Error(`${vistos.at(-1)}.hereda: no existe la ficha «${id}»`);
    if (vistos.includes(id)) throw new Error(`${id}.hereda: herencia en círculo (${[...vistos, id].join(' → ')})`);
    if (!d.hereda) return d;
    // El aspecto no se hereda: cada bloque tiene el suyo mientras no diga otro.
    return { ...resolver(d.hereda, [...vistos, id]), aspecto: undefined, ...d };
  };
  return Object.keys(datos).map((id) => [id, resolver(id, [])]);
}

export function componer(datos: Record<string, DatosBloque>): Bloque[] {
  return completar(datos).map(([id, d]) => {
    if (d.estado !== 'solido' && d.estado !== 'liquido' && d.estado !== 'gas') throw new Error(`${id}.estado: «${d.estado}» no vale`);
    const { golpes } = d;
    if (golpes === undefined) throw new Error(`${id}.golpes: falta; pon null si no se puede romper`);
    if (golpes !== null && !(Number.isInteger(golpes) && golpes >= 1 && golpes <= 200)) throw new Error(`${id}.golpes: ${golpes} no está entre 1 y 200`);
    const entre = (campo: string, v: number | undefined, max: number) => {
      if (v !== undefined && !(v >= 0 && v <= max)) throw new Error(`${id}.${campo}: ${v} no está entre 0 y ${max}`);
    };
    entre('luz', d.luz, 20); entre('apoyo', d.apoyo, 16); entre('arde', d.arde, 0.3); entre('calor', d.calor, 1200); entre('quema', d.quema, 100); entre('sed', d.sed, 100); entre('corre', d.corre?.nivel, 16);
    for (const campo of ['suelta', 'mojado', 'quemado', 'helado', 'fundido', 'brota'] as const)
      if (d[campo] && !Object.hasOwn(datos, d[campo])) throw new Error(`${id}.${campo}: no existe la ficha «${d[campo]}»`);
    const suelta = golpes === null ? null : d.suelta === undefined ? id : d.suelta;
    return { id, estado: Estado[d.estado], aspecto: d.aspecto ?? id, golpes, suelta, luz: d.luz ?? 0, etiquetas: d.etiquetas ?? [],
      ...(d.quema ? { quema: d.quema } : {}), ...(d.sed ? { sed: d.sed } : {}) };
  });
}

/** El número de un bloque es su puesto; el 0 es el aire. Puede cambiar entre versiones y no se guarda nunca. */
export const BLOQUES: readonly Bloque[] = [{ id: 'aire', estado: Estado.aire, aspecto: '', golpes: null, suelta: null }, ...componer(DATOS)];

export function numeroDeBloque(id: string): number {
  const n = BLOQUES.findIndex((b) => b.id === id);
  if (n < 0) throw new Error(`No existe el bloque «${id}»`);
  return n;
}

const numeroO = (id: string | undefined) => (id ? numeroDeBloque(id) : AIRE);
/** En el mismo orden que BLOQUES. */
export const MATERIA: readonly Materia[] = [['aire', {}] as [string, DatosBloque], ...completar(DATOS)].map(([, d]) => ({
  solido: d.estado === 'solido', apoyo: d.apoyo ?? null,
  liquido: numeroO(d.corre?.de), nivel: d.corre?.nivel ?? 0, renace: !!d.renace, moja: !!d.moja, mojado: numeroO(d.mojado),
  arde: d.arde ?? 0, quemado: numeroO(d.quemado), calor: d.calor ?? 0,
  helado: numeroO(d.helado), fundido: numeroO(d.fundido), brota: numeroO(d.brota), arbol: d.arbol ?? null,
}));
