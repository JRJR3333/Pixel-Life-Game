// Lo que se ve y se oye de lo que pasa: cielo, figuras, partículas, lluvia y sonido. Los hace Arte; aquí se les dice qué y cuándo.
import type { Object3D } from 'three';
import {
  CUBO, Estado, type Bloque, type Entorno, type EstadoEn, type MapaSucesos, type Punto, type Vista,
} from '../comun/puerta.ts';
import type { Luz } from './escena.ts';

type Animo = MapaSucesos['voz']['animo'];
/** La parte de la puerta de Arte que hace falta. */
export interface ArteVivo {
  luzDe(hora: number, nubes: number): Luz;
  crearCielo(): { objeto: Object3D; actualizar(camara: Punto, hora: number, nubes: number, hondura: number, tiempo: number): void };
  crearFiguras(tope: number): { objeto: Object3D; pintar(vistas: Iterable<Vista>): void };
  crearParticulas(tope: number): {
    objeto: Object3D;
    soltar(tipo: string, x: number, y: number, z: number, cuantas: number, aspecto?: string): void;
    clima(tipo: 'nada' | 'lluvia' | 'nieve', cuanto: number, techo: (x: number, z: number) => number): void;
    avanzar(dt: number, p: Punto): void;
  };
  crearSonido(): {
    activar(): void;
    /** Silencio hasta el siguiente `activar`: se ha salido del mundo. */
    callar?(): void;
    oyente(p: Punto, giro: number): void;
    material(que: 'paso' | 'golpe' | 'romper' | 'poner', aspecto: string, p?: Punto): void;
    voz(figura: string, animo: Animo, p: Punto, edad?: number): void;
    efecto(cual: string, p?: Punto): void;
    actualizar(estado: { hora: number; hondura: number; lluvia: number; altura: number; agua: number; fuego: number; peligro: number }, dt: number): void;
  };
}
export interface Mirada { camara: Punto; giro: number; hondura: number; fuego: number; /** Metros hasta donde se ve. */ lejos: number; vistas: readonly Vista[]; jugando: boolean }
export interface Sentidos { objetos: Object3D[]; luz(): Luz; avanzar(segundos: number, m: Mirada): void; cerrar(): void }

const MAX_FIGURAS = 160, MAX_PARTICULAS = 600;
const CUMBRE = 100; // m sobre el mar a los que el viento suena del todo
const NIEVA = 5; // grados
const TECHO = 160; // cubos por encima del jugador en los que se busca techo para la lluvia
const RUIDO: Partial<Record<MapaSucesos['hecho']['tipo'], 'golpe' | 'romper' | 'poner'>> = { golpear: 'golpe', quitar: 'romper', poner: 'poner' };

/** Altura, en cubos, bajo la que ya no llueve en esa columna. */
export function techoEn(estadoEn: EstadoEn, x: number, z: number, y: number): number {
  for (let h = y + TECHO; h > y - TECHO; h--) {
    const e = estadoEn(x, h, z);
    if (e === Estado.solido || e === Estado.liquido) return h + 1;
  }
  return y - TECHO;
}

/** Las que pueden verse: ni tras la niebla ni a la espalda. Primero las cercanas, por si no caben todas. */
export function aLaVista(vistas: readonly Vista[], { camara, giro, lejos }: Pick<Mirada, 'camara' | 'giro' | 'lejos'>): Vista[] {
  const r: { v: Vista; d: number }[] = [], dx = -Math.sin(giro), dz = -Math.cos(giro);
  for (const v of vistas) {
    const x = v.x - camara.x, z = v.z - camara.z, d = Math.hypot(x, z);
    // A menos de 20 m se dibuja aunque esté detrás: su sombra puede verse.
    if (d < lejos && (d < 20 || x * dx + z * dz > 0)) r.push({ v, d });
  }
  return r.sort((a, b) => a.d - b.d).map((e) => e.v);
}

/** mar: altura del agua, en metros. */
export function crearSentidos(arte: ArteVivo, entorno: Entorno, bloques: readonly Bloque[], mar: number): Sentidos {
  const cielo = arte.crearCielo(), figuras = arte.crearFiguras(MAX_FIGURAS), particulas = arte.crearParticulas(MAX_PARTICULAS), sonido = arte.crearSonido();
  const { sucesos, jugador, reloj, estadoEn } = entorno;
  const aspecto = new Map(bloques.map((b) => [b.id, b.aspecto]));

  const fin = new AbortController();
  for (const tipo of ['pointerdown', 'pointerup', 'keydown']) addEventListener(tipo, () => sonido.activar(), { capture: true, signal: fin.signal });

  sucesos.escuchar('hecho', ({ tipo, de, en }) => {
    const que = RUIDO[tipo], a = aspecto.get(de);
    if (!que || !a) return;
    sonido.material(que, a, en);
    if (que !== 'poner') particulas.soltar('trozos', en.x, en.y, en.z, que === 'golpe' ? 3 : 14, a);
  });
  sucesos.escuchar('paso', ({ bloque, en }) => { const a = aspecto.get(bloque); if (a) sonido.material('paso', a, en); });
  sucesos.escuchar('voz', ({ figura, animo, en, edad }) => sonido.voz(figura, animo, en, edad));
  sucesos.escuchar('efecto', ({ cual, en }) => sonido.efecto(cual, en));
  sucesos.escuchar('dano', () => sonido.efecto('dano'));
  sucesos.escuchar('descubierto', () => sonido.efecto('descubrir'));
  sucesos.escuchar('particulas', ({ tipo, en, cuantas }) => particulas.soltar(tipo, en.x, en.y, en.z, cuantas));

  // El techo se pregunta por cada gota: se recuerda un rato.
  const techos = new Map<number, number>();
  const techo = (x: number, z: number): number => {
    const cx = Math.floor(x / CUBO), cz = Math.floor(z / CUBO), clave = cx * 65536 + cz;
    let y = techos.get(clave);
    if (y === undefined) techos.set(clave, y = techoEn(estadoEn, cx, cz, Math.floor(jugador.y / CUBO)) * CUBO);
    return y;
  };
  /** De 0 a 1: cuánta agua hay alrededor. */
  const aguaCerca = (): number => {
    const x = Math.floor(jugador.x / CUBO), y = Math.floor(jugador.y / CUBO), z = Math.floor(jugador.z / CUBO);
    let hay = 0;
    for (let k = -3; k <= 3; k++) for (let i = -3; i <= 3; i++) for (let j = 4; j >= -12; j -= 2) {
      const e = estadoEn(x + i * 8, y + j, z + k * 8);
      if (e === Estado.liquido) { hay++; break; }
      if (e !== Estado.aire) break;
    }
    return Math.min(1, hay / 12);
  };
  let falta = 0, agua = 0, nieva = false, lluvia = 0;
  return {
    objetos: [cielo.objeto, figuras.objeto, particulas.objeto],
    luz: () => arte.luzDe(reloj.hora, lluvia),
    cerrar() { fin.abort(); sonido.callar?.(); },
    avanzar(segundos, m) {
      if ((falta -= segundos) <= 0) {
        falta = 1;
        techos.clear();
        agua = aguaCerca();
        nieva = (entorno.materia?.clima.temperaturaEn(jugador) ?? 15) <= NIEVA;
      }
      lluvia = entorno.materia?.clima.lluvia ?? 0;
      figuras.pintar(aLaVista(m.vistas, m));
      cielo.actualizar(m.camara, reloj.hora, lluvia, m.hondura, reloj.segundos);
      const quieto = m.jugando ? segundos : 0;
      particulas.clima(lluvia > 0.02 && m.hondura < 0.5 ? (nieva ? 'nieve' : 'lluvia') : 'nada', lluvia, techo);
      particulas.avanzar(quieto, jugador);
      sonido.oyente(m.camara, m.giro);
      sonido.actualizar({
        hora: reloj.hora, hondura: m.hondura, lluvia: nieva ? 0 : lluvia, altura: Math.min(1, Math.max(0, (jugador.y - mar) / CUMBRE)),
        agua, fuego: m.fuego, peligro: entorno.vida?.peligro ?? 0,
      }, segundos);
    },
  };
}
