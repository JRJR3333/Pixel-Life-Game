// Las cuentas de un poblado, día a día: comida, familias, oficios, vejez y forasteros. No sabe dónde está cada uno ni si alguien mira.
import { type Dado, sortear, uno } from './azar.ts';
import { IDS_OFICIOS, type IdOficio, PERSONAS, oficio } from './fichas.ts';
import { type Genes, alAzar, heredar } from './genes.ts';

export interface Persona {
  id: number;
  nombre: string;
  ella: boolean;
  /** Días, con decimales, desde que empezó la partida. */
  nace: number;
  /** Días que vivirá. */
  vive: number;
  padres: [number, number] | null;
  pareja: number | null;
  /** Null mientras es niño. */
  oficio: IdOficio | null;
  genes: Genes;
  /** Trueques cerrados con el jugador. */
  trato: number;
  /** Último día en que cambió de oficio. */
  cambio: number;
}

export interface Censo {
  gente: Persona[];
  comida: number;
  /** Último día con las cuentas hechas. */
  dia: number;
  siguiente: number;
  /** Día en que puede llegar otro forastero, y en que puede tener otro hijo cada pareja. */
  forastero: number;
  hijos: Record<number, number>;
}

/** Lo que Historia aporta. */
export interface Ayudas { tope: number; conoce(id: string): boolean; mejoras: Readonly<Record<string, number>> }
export const SIN_AYUDAS: Ayudas = { tope: PERSONAS.maximo, conoce: () => false, mejoras: {} };
const mas = (a: Ayudas, que: string) => 1 + (a.mejoras[que] ?? 0) / 100;

const ELLAS = ['Ana', 'Ura', 'Noa', 'Lía', 'Mara', 'Suri', 'Ena', 'Tala', 'Ika', 'Vera', 'Oma', 'Nila', 'Runa', 'Zoa', 'Alba', 'Kira'];
const ELLOS = ['Tor', 'Bru', 'Oto', 'Kan', 'Gael', 'Uro', 'Dago', 'Milo', 'Aro', 'Teo', 'Ruk', 'Nor', 'Izan', 'Bor', 'Luk', 'Ciro'];

export const esAdulto = (p: Persona, dia: number): boolean => dia - p.nace >= PERSONAS.adulto;
export const esAmigo = (p: Persona): boolean => p.trato >= PERSONAS.amigo;

function persona(c: Censo, dado: Dado, nace: number, padres: Persona['padres'], genes: Genes): Persona {
  const ella = dado() < 0.5, libres = (ella ? ELLAS : ELLOS).filter((n) => !c.gente.some((p) => p.nombre === n));
  const p: Persona = {
    id: c.siguiente++, nombre: uno(libres.length ? libres : ella ? ELLAS : ELLOS, dado), ella, nace,
    vive: PERSONAS.vida * (0.8 + 0.4 * dado()), padres, pareja: null, oficio: null, genes, trato: 0, cambio: -99,
  };
  c.gente.push(p);
  return p;
}

export function fundar(primerId: number, dado: Dado): Censo {
  const c: Censo = { gente: [], comida: 20, dia: 0, siguiente: primerId, forastero: 0, hijos: {} };
  const oficios = IDS_OFICIOS.filter((id) => !oficio(id).necesita).flatMap((id) => Array<IdOficio>(PERSONAS.porOficio).fill(id));
  oficios.forEach((id, i) => {
    const p = persona(c, dado, -PERSONAS.adulto - dado() * PERSONAS.vida * 0.45, null, alAzar(dado));
    // Mitad y mitad, para que haya familias.
    if (p.ella !== (i % 2 === 0)) { p.ella = !p.ella; p.nombre = uno((p.ella ? ELLAS : ELLOS).filter((n) => !c.gente.some((q) => q.nombre === n)), dado); }
    p.oficio = id;
  });
  return c;
}

/** ¿Son hermanos, o uno es hijo del otro? */
const familia = (a: Persona, b: Persona): boolean =>
  !!(a.padres?.includes(b.id) || b.padres?.includes(a.id) || a.padres?.some((id) => b.padres?.includes(id)));

const cuantos = (c: Censo, id: IdOficio) => c.gente.filter((p) => p.oficio === id).length;

/** Oficio de un joven: el que no tiene a nadie; si no, el de un padre o el de otro, con más peso para los que faltan. */
export function elegirOficio(c: Censo, p: Persona, ayudas: Ayudas, dado: Dado): IdOficio {
  const hay = IDS_OFICIOS.filter((id) => !oficio(id).necesita || ayudas.conoce(oficio(id).necesita!));
  const vacio = hay.find((id) => cuantos(c, id) === 0);
  if (vacio) return vacio;
  const deUnPadre = (i: number) => c.gente.find((q) => q.id === p.padres?.[i])?.oficio ?? null;
  const [a, b] = [deUnPadre(0), deUnPadre(1)], r = dado();
  if (a && r < PERSONAS.hereda) return a;
  if (b && r >= PERSONAS.hereda && r < 2 * PERSONAS.hereda) return b;
  return hay[sortear(hay.map((id) => 1 / (1 + cuantos(c, id))), dado)];
}

/** Llega un adulto de fuera. */
export function llegar(c: Censo, ayudas: Ayudas, dado: Dado): Persona {
  const p = persona(c, dado, c.dia - PERSONAS.adulto - dado() * 5, null, alAzar(dado));
  p.oficio = elegirOficio(c, p, ayudas, dado);
  return p;
}

export interface Novedades { nacen: Persona[]; mueren: Persona[]; llegan: Persona[] }

/** Hace las cuentas de un día entero. */
export function pasarDia(c: Censo, ayudas: Ayudas, dado: Dado): Novedades {
  const dia = ++c.dia, n: Novedades = { nacen: [], mueren: [], llegan: [] };

  // Vejez. Los amigos del jugador se quedan, hasta un máximo.
  const vida = mas(ayudas, 'salud') * (0.5 + 0.5 * mas(ayudas, 'cobijo')), amigos = c.gente.filter(esAmigo).slice(0, PERSONAS.amigos);
  n.mueren = c.gente.filter((p) => dia - p.nace > p.vive * vida && !amigos.includes(p));
  c.gente = c.gente.filter((p) => !n.mueren.includes(p));
  const vive = (id: number | null) => id !== null && c.gente.some((p) => p.id === id);
  for (const p of c.gente) if (!vive(p.pareja)) p.pareja = null;

  // Comida.
  const adultos = c.gente.filter((p) => esAdulto(p, dia));
  const traen = c.gente.reduce((s, p) => s + (p.oficio ? oficio(p.oficio).comida : 0), 0) * mas(ayudas, 'comida');
  const comen = c.gente.reduce((s, p) => s + PERSONAS.come * (esAdulto(p, dia) ? 1 : 0.5), 0);
  c.comida = Math.min(PERSONAS.despensa * c.gente.length, Math.max(0, c.comida + traen - comen));

  // Oficios: los jóvenes eligen; si uno se queda sin nadie, lo coge quien lo tenga repetido.
  for (const p of adultos) if (!p.oficio) p.oficio = elegirOficio(c, p, ayudas, dado);
  for (const id of IDS_OFICIOS) if (cuantos(c, id) === 0 && (!oficio(id).necesita || ayudas.conoce(oficio(id).necesita!))) {
    const p = adultos.filter((q) => q.oficio && cuantos(c, q.oficio) > 1 && dia - q.cambio > 2).sort((a, b) => cuantos(c, b.oficio!) - cuantos(c, a.oficio!))[0];
    if (p) { p.oficio = id; p.cambio = dia; }
  }

  // Parejas e hijos.
  const fertil = (p: Persona) => dia - p.nace < p.vive * PERSONAS.fertil;
  for (const p of adultos) if (p.ella && p.pareja === null && fertil(p)) {
    const q = adultos.find((o) => !o.ella && o.pareja === null && fertil(o) && !familia(p, o));
    if (q) { p.pareja = q.id; q.pareja = p.id; c.hijos[p.id] = dia + PERSONAS.hijo * dado(); }
  }
  const plazas = () => c.gente.length - c.gente.filter(esAmigo).slice(0, PERSONAS.amigos).length;
  for (const p of adultos) {
    const q = p.ella && p.pareja !== null ? c.gente.find((o) => o.id === p.pareja) : undefined;
    if (!q || !fertil(p) || !fertil(q) || c.comida <= 0 || dia < (c.hijos[p.id] ?? 0) || plazas() >= ayudas.tope) continue;
    n.nacen.push(persona(c, dado, dia, [p.id, q.id], heredar(p.genes, q.genes, dado)));
    c.hijos[p.id] = dia + PERSONAS.hijo;
  }
  for (const id of Object.keys(c.hijos)) if (!vive(Number(id))) delete c.hijos[Number(id)];

  // Forasteros, si quedan pocos.
  if (c.gente.length < PERSONAS.pocos && dia >= c.forastero) {
    c.forastero = dia + PERSONAS.forastero;
    n.llegan.push(llegar(c, ayudas, dado));
  }
  return n;
}
