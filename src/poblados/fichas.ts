// FICHAS DEL ÁREA 4. Para cambiar un animal, un oficio o un trueque basta con tocar aquí. Para añadir uno, copia uno parecido.
// Metros y segundos, salvo lo que diga días: un día de juego son 20 minutos. La vida y el daño van sobre 100, como los del jugador.
import type { Vista } from '../comun/puerta.ts';

export type Caracter = 'bueno' | 'neutral' | 'hostil';
export type Medio = 'tierra' | 'aire' | 'agua';
export type Ambiente = 'pradera' | 'bosque' | 'monte' | 'agua';

export interface Especie {
  nombre: string;
  /** Los buenos huyen, los neutrales atacan si les pegas y los hostiles, en cuanto te ven. */
  caracter: Caracter;
  medio: Medio;
  /** Dónde sale. */
  ambiente: Ambiente[];
  /** En cuántas zonas de 128 × 128 m sale, de 0 a 1; cuántos hay al empezar y máximo con las crías. */
  zonas: number;
  empiezan: number;
  maximo: number;
  /** Van juntos. */
  grupo: boolean;
  /** Cuántos se dibujan por cada uno: un banco de peces o un enjambre cuentan como un solo ser. */
  juntos?: number;
  /** Bulto para apuntarle: de ancho y de alto. */
  ancho: number;
  alto: number;
  /** m/s */
  andar: number;
  correr: number;
  /** Segundos que aguanta corriendo, parte de la velocidad que le queda cansado y segundos que tarda en recuperarse. */
  aguante: number;
  cansado: number;
  descanso: number;
  vida: number;
  /** Lo que quita de un mordisco o una picadura. */
  dano: number;
  /** Desde dónde ve al jugador; 0 si no le importa. */
  ve: number;
  /** A qué distancia del fuego da media vuelta. */
  miedoFuego: number;
  /** De noche duerme, o sigue despierto. */
  noche: 'duerme' | 'activo';
  /** Días de una cría a la siguiente en cada pareja, y días hasta hacerse adulto. */
  cria: number;
  adulto: number;
  /** Nace de un huevo. */
  huevos: boolean;
  /** Días entre un huevo suelto y otro, además de los de criar. */
  pone?: number;
  /** No cuenta para la música de peligro. */
  callado?: boolean;
  /** Lo que deja al morir: id de útil y cuántos. */
  da: Record<string, number>;
}

const BUENO = {
  caracter: 'bueno', medio: 'tierra', grupo: false, dano: 0, miedoFuego: 6, noche: 'duerme', huevos: false,
} as const;
const HOSTIL = {
  caracter: 'hostil', medio: 'tierra', grupo: false, miedoFuego: 8, noche: 'duerme', huevos: false,
} as const;

/** La clave es también la figura con la que lo dibuja Arte. */
export const ESPECIES = {
  conejo: { ...BUENO, nombre: 'Conejo', ambiente: ['pradera', 'bosque'], zonas: 0.7, empiezan: 5, maximo: 12, ancho: 0.4, alto: 0.4, andar: 1.2, correr: 6, aguante: 6, cansado: 0.4, descanso: 15, vida: 10, ve: 9, cria: 2, adulto: 1, da: { carne: 1, piel: 1 } },
  ciervo: { ...BUENO, nombre: 'Ciervo', ambiente: ['bosque', 'pradera'], zonas: 0.5, grupo: true, empiezan: 3, maximo: 4, ancho: 0.8, alto: 1.5, andar: 1.3, correr: 7, aguante: 10, cansado: 0.4, descanso: 20, vida: 50, ve: 16, cria: 4, adulto: 3, da: { carne: 3, piel: 2 } },
  oveja: { ...BUENO, nombre: 'Oveja', ambiente: ['pradera'], zonas: 0.5, grupo: true, empiezan: 4, maximo: 6, ancho: 0.8, alto: 1, andar: 0.9, correr: 4, aguante: 8, cansado: 0.5, descanso: 20, vida: 35, ve: 2, cria: 3, adulto: 2, da: { lana: 2, carne: 2, piel: 1 } },
  gallina: { ...BUENO, nombre: 'Gallina', ambiente: ['pradera'], zonas: 0.5, grupo: true, empiezan: 4, maximo: 6, ancho: 0.4, alto: 0.5, andar: 0.8, correr: 3.5, aguante: 5, cansado: 0.5, descanso: 10, vida: 10, ve: 2, cria: 2, adulto: 1.5, huevos: true, pone: 0.5, da: { carne: 1, pluma: 2 } },
  pajaro: { ...BUENO, nombre: 'Pájaro', ambiente: ['bosque', 'pradera'], zonas: 0.8, medio: 'aire', empiezan: 4, maximo: 8, ancho: 0.35, alto: 0.35, andar: 3, correr: 6, aguante: 20, cansado: 0.8, descanso: 5, vida: 5, ve: 7, cria: 2, adulto: 1, huevos: true, da: { pluma: 2 } },
  pez: { ...BUENO, nombre: 'Peces', ambiente: ['agua'], zonas: 1, medio: 'agua', juntos: 4, empiezan: 3, maximo: 3, ancho: 0.8, alto: 0.4, andar: 0.7, correr: 3, aguante: 6, cansado: 0.5, descanso: 8, vida: 5, ve: 3, noche: 'activo', cria: 2, adulto: 1, da: { pescado: 1 } },
  abeja: { ...BUENO, nombre: 'Abejas', caracter: 'neutral', ambiente: ['bosque', 'pradera'], zonas: 0.5, medio: 'aire', juntos: 5, empiezan: 1, maximo: 1, ancho: 0.9, alto: 0.9, andar: 1.2, correr: 5, aguante: 10, cansado: 0.6, descanso: 15, vida: 15, dano: 4, ve: 0, cria: 4, adulto: 1, da: { miel: 1 } },
  lobo: { ...HOSTIL, nombre: 'Lobo', ambiente: ['bosque', 'monte'], zonas: 0.35, grupo: true, empiezan: 2, maximo: 4, ancho: 0.7, alto: 0.9, andar: 1.4, correr: 7, aguante: 10, cansado: 0.35, descanso: 30, vida: 60, dano: 12, ve: 16, noche: 'activo', cria: 6, adulto: 4, da: { piel: 2 } },
  jabali: { ...HOSTIL, nombre: 'Jabalí', ambiente: ['bosque'], zonas: 0.3, empiezan: 1, maximo: 3, ancho: 0.8, alto: 0.9, andar: 1, correr: 6.5, aguante: 6, cansado: 0.35, descanso: 25, vida: 65, dano: 14, ve: 8, miedoFuego: 6, cria: 5, adulto: 3, da: { carne: 3, piel: 1 } },
  oso: { ...HOSTIL, nombre: 'Oso', ambiente: ['monte', 'bosque'], zonas: 0.15, empiezan: 1, maximo: 1, ancho: 1.2, alto: 1.4, andar: 1.1, correr: 6.5, aguante: 7, cansado: 0.35, descanso: 30, vida: 130, dano: 24, ve: 11, miedoFuego: 6, cria: 8, adulto: 5, da: { carne: 4, piel: 3 } },
  vibora: { ...HOSTIL, nombre: 'Víbora', ambiente: ['pradera', 'monte'], zonas: 0.3, empiezan: 1, maximo: 2, ancho: 0.5, alto: 0.25, andar: 0.3, correr: 2.5, aguante: 3, cansado: 0.3, descanso: 20, vida: 10, dano: 10, ve: 3, miedoFuego: 4, cria: 6, adulto: 3, huevos: true, callado: true, da: {} },
} satisfies Record<string, Especie>;

export type IdEspecie = keyof typeof ESPECIES;
export const IDS_ESPECIES = Object.keys(ESPECIES) as IdEspecie[];
export const especie = (id: IdEspecie): Especie => ESPECIES[id];

export const ANIMALES = {
  /** Los más cercanos se mueven en cada imagen; los demás, una de cada cuatro. Ninguno desaparece ni cambia. */
  aTodaMarcha: 10,
  /** Metros desde el jugador hasta donde hay animales en marcha. */
  alcance: 200,
  /** Tamaño, sobre 1, de cada etapa: recién nacido, cría, joven y adulto. */
  etapas: [0, 0.35, 0.7, 1],
  /** Días que tarda en abrirse un huevo, y días que tarda en volver una especie que se ha acabado en una zona. */
  incubar: 0.5,
  vuelven: 3,
  /** Metros alrededor de un poblado, y de donde se empieza, en los que no salen hostiles. */
  lejosDelPoblado: 60,
  lejosDelInicio: 45,
  /** Huevos sueltos que se ponen al día como mucho en cada zona. */
  huevosAlDia: 2,
  /** Segundos entre un mordisco y otro. */
  muerde: 1.3,
};

/** Lo que cambia una persona. `si`: descubrimiento que hace falta. */
export interface Trueque { pide: [string, number]; da: [string, number]; si?: string }
export interface Oficio {
  nombre: string;
  nombreElla: string;
  /** Metros del centro del poblado a su puesto. El constructor va a la obra. */
  sitio: number | 'obra';
  /** Cada cuántos segundos cambia de puesto; 0 si tiene uno fijo. */
  ronda: number;
  gesto: Vista['gesto'];
  /** Parte del día en que trabaja: 0 medianoche, 0,5 mediodía. */
  horario: [number, number];
  /** Raciones que trae al día. */
  comida: number;
  /** Lo que lleva en la mano. `si`: con un descubrimiento, cambia a otra cosa. */
  mano: string;
  manoCon?: { si: string; mano: string };
  /** Descubrimiento que lo abre. Sin él, existe desde el principio. */
  necesita?: string;
  trueques: Trueque[];
}

/** La clave es también la ropa con la que lo viste Arte. */
export type IdOficio = 'constructor' | 'vendedor' | 'cazador' | 'recolector' | 'artesano';
export const OFICIOS: Record<IdOficio, Oficio> = {
  constructor: { nombre: 'constructor', nombreElla: 'constructora', sitio: 'obra', ronda: 0, gesto: 'colocar', horario: [0.27, 0.75], comida: 0, mano: 'palo', trueques: [] },
  vendedor: {
    nombre: 'vendedor de alimentos', nombreElla: 'vendedora de alimentos', sitio: 7, ronda: 0, gesto: 'atender', horario: [0.3, 0.77], comida: 0, mano: 'cesta',
    trueques: [
      { pide: ['piel', 1], da: ['bayas', 4] },
      { pide: ['huevo', 2], da: ['carne', 1] },
      { pide: ['lana', 1], da: ['carne', 1] },
      { pide: ['tronco', 6], da: ['bayas', 2] },
      { pide: ['piel', 1], da: ['carne_asada', 2], si: 'comida_caliente' },
    ],
  },
  cazador: { nombre: 'cazador', nombreElla: 'cazadora', sitio: 34, ronda: 90, gesto: 'acechar', horario: [0.25, 0.7], comida: 6, mano: 'palo', manoCon: { si: 'lanza', mano: 'lanza' }, trueques: [] },
  recolector: { nombre: 'recolector', nombreElla: 'recolectora', sitio: 21, ronda: 60, gesto: 'recoger', horario: [0.28, 0.72], comida: 4, mano: 'cesta', trueques: [] },
  artesano: {
    nombre: 'artesano', nombreElla: 'artesana', sitio: 9, ronda: 0, gesto: 'tallar', horario: [0.29, 0.76], comida: 0, mano: 'piedra_mano',
    trueques: [
      { pide: ['piel', 2], da: ['hacha', 1], si: 'piedra_tallada' },
      { pide: ['piel', 2], da: ['lanza', 1], si: 'lanza' },
      { pide: ['lana', 4], da: ['abrigo', 1], si: 'ropa_piel' },
    ],
  },
};
export const IDS_OFICIOS = Object.keys(OFICIOS) as IdOficio[];
export const oficio = (id: IdOficio): Oficio => OFICIOS[id];

export const PERSONAS = {
  aTodaMarcha: 15,
  /** Personas de cada oficio al empezar, y máximo por poblado si Historia no dice otro. Al llegar no nace nadie. */
  porOficio: 2,
  maximo: 15,
  /** Días hasta ser adulto, de un hijo a otro en cada pareja, y de vida; la vida varía un quinto arriba o abajo. */
  adulto: 3,
  hijo: 2,
  vida: 30,
  /** Hasta qué parte de su vida puede tener hijos. */
  fertil: 0.7,
  /** Si quedan menos, llega un forastero cada tantos días. */
  pocos: 8,
  forastero: 2,
  /** Probabilidad de heredar el oficio de cada padre; lo que falta hasta 1 es para otro cualquiera. */
  hereda: 0.4,
  /** Trueques con los que alguien se hace amigo del jugador, y máximo de amigos. Un amigo no muere de viejo ni ocupa plaza. */
  amigo: 5,
  amigos: 8,
  andar: 1.5,
  correr: 4.5,
  ancho: 0.6,
  alto: 1.75,
  vida100: 100,
  /** Segundos que pasa en el suelo si lo hieren. En la 0.1 nadie muere por un ataque. */
  herido: 60,
  /** Raciones que come cada uno al día, y las que caben guardadas por persona. */
  come: 1,
  despensa: 6,
  /** Tratos al día con cada persona. */
  tratos: 5,
  /** Metros a los que alguien ve lo que hace el jugador. */
  testigo: 12,
};

export const POBLADO = {
  nombres: ['Umbra', 'Tarok'],
  radio: 40,
  /** Metros de donde empieza el jugador al centro del primer poblado. */
  delInicio: 38,
  /** Metros a los que la gente se pone en marcha; más lejos solo se echan las cuentas. */
  alcance: 200,
};

export interface FichaObra {
  nombre: string;
  /** Forma, en planos.ts. */
  plano: string;
  /** Metros del centro del poblado. */
  lejos: number;
  /** Minutos de juego que tarda, contando las noches, con los constructores que dice. El ritmo de cubos sale de aquí. */
  minutos: number;
  constructores: number;
  /** Ya está hecha al empezar la partida. */
  hecha?: boolean;
  necesita?: string;
}
/** Se hacen en este orden, saltando las que aún no se saben hacer. */
export const OBRAS: FichaObra[] = [
  { nombre: 'puesto de comida', plano: 'puesto', lejos: 9, minutos: 20, constructores: 2, hecha: true },
  { nombre: 'taller', plano: 'taller', lejos: 11, minutos: 20, constructores: 2, hecha: true },
  { nombre: 'paravientos', plano: 'paravientos', lejos: 15, minutos: 15, constructores: 2, hecha: true },
  { nombre: 'hoguera', plano: 'hoguera', lejos: 0, minutos: 4, constructores: 2, necesita: 'fuego' },
  { nombre: 'paravientos', plano: 'paravientos', lejos: 15, minutos: 15, constructores: 2 },
  { nombre: 'choza', plano: 'choza', lejos: 18, minutos: 45, constructores: 2, necesita: 'choza' },
  { nombre: 'choza', plano: 'choza', lejos: 18, minutos: 45, constructores: 2, necesita: 'choza' },
  { nombre: 'huerto', plano: 'huerto', lejos: 25, minutos: 20, constructores: 2, necesita: 'cultivo' },
  { nombre: 'choza', plano: 'choza', lejos: 18, minutos: 45, constructores: 2, necesita: 'choza' },
  { nombre: 'choza', plano: 'choza', lejos: 18, minutos: 45, constructores: 2, necesita: 'choza' },
];

/** Límites de cada número. Fuera de ellos el juego no arranca y dice cuál está mal. */
const LIMITES: { [K in keyof Especie]?: [number, number] } = {
  zonas: [0, 1], empiezan: [0, 20], maximo: [1, 20], juntos: [1, 8], ancho: [0.1, 3], alto: [0.1, 4], andar: [0.1, 5], correr: [0.5, 12],
  aguante: [1, 60], cansado: [0.1, 1], descanso: [1, 120], vida: [1, 500], dano: [0, 100], ve: [0, 40], miedoFuego: [0, 30],
  cria: [0.5, 30], adulto: [0.5, 20], pone: [0.1, 10],
};

export function revisarFichas(especies: Record<string, Especie> = ESPECIES, oficios: Record<string, Oficio> = OFICIOS): void {
  const dentro = (donde: string, v: number, min: number, max: number) => {
    if (!(v >= min && v <= max)) throw new Error(`${donde}: ${v} se sale de ${min} a ${max}`);
  };
  for (const [id, f] of Object.entries(especies)) {
    for (const [campo, [min, max]] of Object.entries(LIMITES)) {
      const v = f[campo as keyof Especie] as number | undefined;
      if (v !== undefined) dentro(`${id}.${campo}`, v, min, max);
    }
    if (f.empiezan > f.maximo) throw new Error(`${id}.empiezan: pasa de su máximo`);
    if (f.caracter === 'hostil' && !(f.dano > 0 && f.ve > 0)) throw new Error(`${id}: un hostil necesita daño y vista`);
  }
  for (const [id, o] of Object.entries(oficios)) {
    if (!(o.horario[0] >= 0 && o.horario[0] < o.horario[1] && o.horario[1] <= 1)) throw new Error(`${id}.horario: no vale`);
    if (o.sitio !== 'obra') dentro(`${id}.sitio`, o.sitio, 3, 60);
    dentro(`${id}.comida`, o.comida, 0, 20);
  }
}
