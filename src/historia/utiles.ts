// FICHAS DE ÚTILES Y RECETAS de las cavernas. Para añadir uno: copia una ficha y cambia lo que haga falta.
// Un id que también es de un bloque es la misma cosa: se puede poner y además usar como útil.
// Los ids se guardan en la mochila: no se cambian nunca. Su dibujo, con el mismo id, lo pone Arte.
import type { Monton, Receta, Util } from '../comun/puerta.ts';
import { BLOQUES } from '../mundo/puerta.ts';
import { DESCUBRIMIENTOS } from './fichas.ts';

/** Golpes por etiqueta de bloque: a mano, 1. Daño a un ser: a mano, 5. */
const DATOS: Record<string, Omit<Util, 'id'>> = {
  palo: { nombre: 'Palo', dano: 8 },
  piedra_mano: { nombre: 'Piedra tallada', golpes: { piedra: 2, madera: 2 }, dano: 10, usos: 100 },
  hacha: { nombre: 'Hacha', golpes: { madera: 4 }, dano: 15, usos: 250 },
  pico: { nombre: 'Pico', golpes: { piedra: 4 }, dano: 10, usos: 250 },
  pala: { nombre: 'Pala', golpes: { tierra: 2 }, dano: 8, usos: 250 },
  lanza: { nombre: 'Lanza', dano: 25, usos: 80 },
  antorcha: { nombre: 'Antorcha', dano: 8, usos: 20 },
  cuenco: { nombre: 'Cuenco' },
  piel: { nombre: 'Piel', abriga: 2 },
  lana: { nombre: 'Lana', abriga: 2 },
  pluma: { nombre: 'Pluma' },
  abrigo: { nombre: 'Abrigo', abriga: 12 },
  carne: { nombre: 'Carne cruda', come: { hambre: 12 } },
  carne_asada: { nombre: 'Carne asada', come: { hambre: 35, vida: 5 } },
  pescado: { nombre: 'Pescado', come: { hambre: 12 } },
  bayas: { nombre: 'Bayas', come: { hambre: 8, sed: 5 } },
  miel: { nombre: 'Miel', come: { hambre: 15, vida: 5 } },
  huevo: { nombre: 'Huevo', come: { hambre: 10 } },
};
export const UTILES: readonly Util[] = Object.entries(DATOS).map(([id, d]) => ({ id, ...d }));

/** `sabe`: el jugador puede hacerla si algún poblado conoce ese descubrimiento o está a punto. Sin él, siempre. */
export interface FichaReceta extends Receta { sabe?: string }

const m = (id: string, cantidad = 1): Monton => ({ id, cantidad });
/** Las que piden lo mismo con distinto material: una receta por cada uno. */
const conCada = (materiales: readonly string[], hacer: (material: string) => FichaReceta): FichaReceta[] =>
  materiales.map((x, i) => { const r = hacer(x); return i ? { ...r, id: `${r.id}_${x}` } : r; });

const TRONCOS = ['tronco', 'tronco_pino'], HOJAS = ['hojas', 'hojas_claras', 'hojas_pino'];
const PIEDRAS = ['piedra', 'piedra_clara', 'piedra_oscura'];

export const RECETAS: readonly FichaReceta[] = [
  ...conCada(TRONCOS, (x) => ({ id: 'palo', da: m('palo', 4), pide: [m(x)] })),
  ...conCada(PIEDRAS, (x) => ({ id: 'mesa', da: m('mesa'), pide: [m(x, 4)] })),
  ...conCada(PIEDRAS, (x) => ({ id: 'piedra_mano', da: m('piedra_mano'), pide: [m(x, 2)], sabe: 'piedra_tallada' })),
  ...conCada(HOJAS, (x) => ({ id: 'antorcha', da: m('antorcha'), pide: [m('palo'), m(x, 2)], sabe: 'fuego' })),
  { id: 'hacha', da: m('hacha'), pide: [m('palo'), m('piedra_mano')], junto: 'mesa', sabe: 'piedra_tallada' },
  { id: 'pico', da: m('pico'), pide: [m('palo'), m('piedra_mano', 2)], junto: 'mesa', sabe: 'piedra_tallada' },
  { id: 'pala', da: m('pala'), pide: [m('palo', 2), m('piedra_mano')], junto: 'mesa', sabe: 'piedra_tallada' },
  { id: 'lanza', da: m('lanza'), pide: [m('palo', 3), m('piedra_mano')], junto: 'mesa', sabe: 'lanza' },
  ...conCada(TRONCOS, (x) => ({ id: 'brasas', da: m('brasas'), pide: [m(x, 3), m('antorcha')], sabe: 'fuego' })),
  { id: 'carne_asada', da: m('carne_asada'), pide: [m('carne')], junto: 'brasas', sabe: 'comida_caliente' },
  { id: 'pescado_asado', da: m('carne_asada'), pide: [m('pescado')], junto: 'brasas', sabe: 'comida_caliente' },
  { id: 'cuenco', da: m('cuenco'), pide: [m('tierra', 2)], junto: 'brasas', sabe: 'barro_cocido' },
  { id: 'abrigo', da: m('abrigo'), pide: [m('piel', 3), m('piedra_mano')], junto: 'mesa', sabe: 'ropa_piel' },
  { id: 'abrigo_lana', da: m('abrigo'), pide: [m('lana', 3), m('piedra_mano')], junto: 'mesa', sabe: 'ropa_piel' },
];

/** Rechaza útiles y recetas con errores, nombrando la ficha y el campo. */
export function revisarUtiles(utiles: readonly Util[], recetas: readonly FichaReceta[], bloques: readonly string[]): void {
  const entre = (donde: string, v: number | undefined, min: number, max: number) => {
    if (v !== undefined && !(v >= min && v <= max)) throw new Error(`${donde}: ${v} no está entre ${min} y ${max}`);
  };
  for (const u of utiles) {
    entre(`${u.id}.dano`, u.dano, 1, 100);
    entre(`${u.id}.usos`, u.usos, 1, 10000);
    entre(`${u.id}.abriga`, u.abriga, 0, 40);
    for (const [k, v] of Object.entries(u.golpes ?? {})) entre(`${u.id}.golpes.${k}`, v, 1, 200);
    for (const [k, v] of Object.entries(u.come ?? {})) entre(`${u.id}.come.${k}`, v, 0, 100);
  }
  const vistos = new Set<string>();
  for (const r of recetas) {
    if (vistos.has(r.id)) throw new Error(`Receta ${r.id}: repetida`);
    vistos.add(r.id);
    if (r.sabe && !Object.hasOwn(DESCUBRIMIENTOS, r.sabe)) throw new Error(`Receta ${r.id}.sabe: no existe «${r.sabe}»`);
    if (r.junto && !bloques.includes(r.junto)) throw new Error(`Receta ${r.id}.junto: no existe el bloque «${r.junto}»`);
    for (const x of [r.da, ...r.pide]) {
      if (!bloques.includes(x.id) && !utiles.some((u) => u.id === x.id)) throw new Error(`Receta ${r.id}: no existe «${x.id}»`);
      entre(`Receta ${r.id}, ${x.id}`, x.cantidad, 1, 64);
    }
  }
}
revisarUtiles(UTILES, RECETAS, BLOQUES.map((b) => b.id));
