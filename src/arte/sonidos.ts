// FICHAS DE SONIDO. Todo se genera por código: no hay archivos ni licencias. Hz y segundos.
import { ASPECTOS } from './fichas.ts';

/** Un golpe: ruido filtrado más un toque con tono. */
export interface Familia {
  /** Filtro del ruido y lo estrecho que es. */
  ruido: number; estrecho: number; dura: number;
  /** Tono del toque y su fuerza de 0 a 1. */
  toque: number; fuerza: number; suena: number;
  /** Granos sueltos al romper. */
  granos: number;
}
export const FAMILIAS = {
  tierra: { ruido: 420, estrecho: 0.8, dura: 0.11, toque: 95, fuerza: 0.5, suena: 0.08, granos: 4 },
  hojas: { ruido: 3200, estrecho: 0.7, dura: 0.13, toque: 0, fuerza: 0, suena: 0, granos: 6 },
  arena: { ruido: 1800, estrecho: 0.5, dura: 0.14, toque: 0, fuerza: 0, suena: 0, granos: 5 },
  piedra: { ruido: 1500, estrecho: 1.6, dura: 0.06, toque: 330, fuerza: 0.45, suena: 0.05, granos: 5 },
  madera: { ruido: 800, estrecho: 1.8, dura: 0.06, toque: 185, fuerza: 0.8, suena: 0.09, granos: 3 },
  agua: { ruido: 900, estrecho: 1.2, dura: 0.2, toque: 420, fuerza: 0.3, suena: 0.1, granos: 5 },
  nieve: { ruido: 2400, estrecho: 1.1, dura: 0.12, toque: 0, fuerza: 0, suena: 0, granos: 3 },
  tela: { ruido: 600, estrecho: 0.6, dura: 0.12, toque: 0, fuerza: 0, suena: 0, granos: 2 },
  hielo: { ruido: 4200, estrecho: 2.5, dura: 0.05, toque: 1250, fuerza: 0.35, suena: 0.12, granos: 6 },
} satisfies Record<string, Familia>;

/** A qué suena cada bloque, por su aspecto. */
const SUENA: Record<keyof typeof FAMILIAS, string[]> = {
  tierra: ['hierba', 'tierra', 'arcilla', 'barro', 'adobe'],
  hojas: ['hojas', 'hojas_claras', 'hojas_pino', 'paja', 'ramas', 'trigo', 'bayas'],
  arena: ['arena', 'grava', 'ceniza', 'brasas', 'fuego'],
  piedra: ['piedra', 'piedra_clara', 'piedra_oscura', 'roca_fondo', 'carbon', 'cobre', 'estano', 'hierro', 'piedra_tallada'],
  madera: ['tronco', 'tronco_pino', 'tabla', 'mesa', 'cesta'],
  agua: ['agua', 'lava', 'vapor', 'gas'],
  nieve: ['nieve'],
  tela: ['piel', 'carne', 'tela_a', 'tela_b'],
  hielo: ['hielo'],
};
const deAspecto = new Map(Object.entries(SUENA).flatMap(([f, ids]) => ids.map((id) => [id, f as keyof typeof FAMILIAS] as const)));
export const sinSonido = (): string[] => Object.keys(ASPECTOS).filter((id) => !deAspecto.has(id));
/** Un bloque sin familia suena a tierra: que falte un sonido no para el juego. */
export const familiaDe = (aspecto: string): Familia => FAMILIAS[deAspecto.get(aspecto) ?? 'tierra'];

/** Una voz: sílabas de una onda que sube o baja, con una boca (filtro) y algo de aire. */
export interface Voz {
  onda: 'sine' | 'triangle' | 'sawtooth' | 'square';
  /** Tono al empezar y al acabar cada sílaba. */
  de: number; a: number;
  dura: number; silabas: number; pausa: number;
  boca: number;
  /** De 0 (limpia) a 1 (solo aire). */
  aire: number;
  /** Temblor: veces por segundo y cuánto, en partes del tono. */
  tiembla: [number, number];
  volumen: number;
}
type Animo = 'tranquilo' | 'alerta' | 'herido';
const voz = (onda: Voz['onda'], de: number, a: number, dura: number, silabas: number, pausa: number, boca: number, aire: number, tiembla: [number, number], volumen: number): Voz =>
  ({ onda, de, a, dura, silabas, pausa, boca, aire, tiembla, volumen });

const VOCES: Record<string, Record<Animo, Voz>> = {
  persona: {
    tranquilo: voz('sawtooth', 150, 125, 0.13, 3, 0.05, 750, 0.12, [5, 0.02], 0.35),
    alerta: voz('sawtooth', 230, 290, 0.16, 2, 0.05, 1100, 0.12, [6, 0.03], 0.5),
    herido: voz('sawtooth', 260, 150, 0.22, 1, 0, 900, 0.2, [9, 0.04], 0.55),
  },
  conejo: {
    tranquilo: voz('sine', 900, 800, 0.05, 2, 0.06, 2000, 0.4, [0, 0], 0.12),
    alerta: voz('triangle', 1500, 1900, 0.09, 2, 0.04, 2800, 0.15, [0, 0], 0.25),
    herido: voz('triangle', 2300, 1500, 0.2, 1, 0, 3000, 0.15, [18, 0.05], 0.35),
  },
  ciervo: {
    tranquilo: voz('sawtooth', 210, 180, 0.3, 1, 0, 700, 0.25, [8, 0.02], 0.3),
    alerta: voz('sawtooth', 420, 250, 0.18, 2, 0.25, 1100, 0.3, [0, 0], 0.5),
    herido: voz('sawtooth', 520, 260, 0.4, 1, 0, 1200, 0.25, [12, 0.05], 0.5),
  },
  oveja: {
    tranquilo: voz('sawtooth', 330, 290, 0.55, 1, 0, 1100, 0.08, [8, 0.07], 0.35),
    alerta: voz('sawtooth', 400, 350, 0.35, 2, 0.12, 1300, 0.08, [9, 0.08], 0.45),
    herido: voz('sawtooth', 470, 300, 0.5, 1, 0, 1400, 0.12, [13, 0.1], 0.5),
  },
  gallina: {
    tranquilo: voz('square', 480, 380, 0.07, 3, 0.11, 1300, 0.15, [0, 0], 0.2),
    alerta: voz('square', 620, 980, 0.12, 4, 0.06, 1800, 0.12, [0, 0], 0.3),
    herido: voz('square', 1100, 600, 0.25, 1, 0, 2000, 0.2, [22, 0.08], 0.35),
  },
  pajaro: {
    tranquilo: voz('sine', 2600, 3400, 0.07, 4, 0.05, 6000, 0.02, [28, 0.05], 0.16),
    alerta: voz('sine', 3800, 3000, 0.05, 6, 0.03, 6000, 0.02, [0, 0], 0.22),
    herido: voz('sine', 4000, 2200, 0.15, 1, 0, 6000, 0.1, [30, 0.05], 0.25),
  },
  lobo: {
    tranquilo: voz('triangle', 330, 520, 1.5, 1, 0, 1000, 0.05, [5, 0.012], 0.4),
    alerta: voz('sawtooth', 95, 75, 0.7, 1, 0, 480, 0.35, [26, 0.12], 0.7),
    herido: voz('triangle', 900, 420, 0.28, 2, 0.06, 1800, 0.1, [0, 0], 0.5),
  },
  jabali: {
    tranquilo: voz('sawtooth', 120, 90, 0.12, 3, 0.12, 480, 0.45, [30, 0.15], 0.45),
    alerta: voz('sawtooth', 170, 110, 0.35, 2, 0.08, 620, 0.4, [34, 0.18], 0.7),
    herido: voz('sawtooth', 700, 380, 0.45, 1, 0, 1500, 0.2, [25, 0.1], 0.55),
  },
  oso: {
    tranquilo: voz('sawtooth', 85, 65, 0.6, 1, 0, 320, 0.4, [18, 0.1], 0.55),
    alerta: voz('sawtooth', 130, 70, 1.1, 1, 0, 520, 0.35, [24, 0.16], 0.9),
    herido: voz('sawtooth', 200, 90, 0.6, 1, 0, 700, 0.3, [20, 0.12], 0.8),
  },
  abeja: {
    tranquilo: voz('sawtooth', 215, 235, 0.7, 1, 0, 900, 0.05, [11, 0.05], 0.13),
    alerta: voz('sawtooth', 290, 330, 0.8, 1, 0, 1300, 0.05, [17, 0.08], 0.25),
    herido: voz('sawtooth', 340, 180, 0.2, 1, 0, 1200, 0.1, [0, 0], 0.15),
  },
  // No cambia la música: solo se la oye.
  vibora: {
    tranquilo: voz('sine', 5200, 5000, 0.5, 1, 0, 5600, 1, [0, 0], 0.2),
    alerta: voz('sine', 5600, 5000, 1.2, 1, 0, 6000, 1, [32, 0.3], 0.5),
    herido: voz('sine', 6000, 4500, 0.3, 1, 0, 6000, 1, [0, 0], 0.4),
  },
};
export const vozDe = (figura: string, animo: Animo): Voz | undefined => VOCES[figura]?.[animo];

/** Avisos y ruidos sueltos: notas (Hz, cuándo, cuánto dura) y golpes de ruido (filtro, cuándo, cuánto dura). */
export interface Efecto { onda?: Voz['onda']; notas?: [number, number, number][]; ruidos?: [number, number, number][]; volumen: number }
export const EFECTOS = {
  chapuzon: { ruidos: [[700, 0, 0.35], [1800, 0.08, 0.4]], notas: [[240, 0, 0.12], [420, 0.1, 0.1]], volumen: 0.6 },
  caida: { ruidos: [[240, 0, 0.16]], notas: [[70, 0, 0.16]], volumen: 0.7 },
  dano: { onda: 'triangle', notas: [[210, 0, 0.09], [150, 0.06, 0.14]], ruidos: [[900, 0, 0.07]], volumen: 0.6 },
  comer: { ruidos: [[1500, 0, 0.07], [1200, 0.16, 0.07], [1600, 0.33, 0.08]], volumen: 0.4 },
  beber: { onda: 'sine', notas: [[330, 0, 0.09], [390, 0.17, 0.09], [350, 0.34, 0.1]], volumen: 0.35 },
  recoger: { onda: 'triangle', notas: [[520, 0, 0.06], [780, 0.05, 0.09]], volumen: 0.25 },
  descubrir: { onda: 'triangle', notas: [[293.7, 0, 0.5], [392, 0.16, 0.5], [440, 0.32, 0.5], [587.3, 0.5, 1.1]], volumen: 0.5 },
  morir: { onda: 'triangle', notas: [[293.7, 0, 0.5], [220, 0.35, 0.6], [146.8, 0.75, 1.3]], volumen: 0.5 },
  trueno: { ruidos: [[160, 0, 2.4], [90, 0.25, 3], [420, 0, 0.35]], volumen: 1 },
  boton: { onda: 'triangle', notas: [[440, 0, 0.04]], volumen: 0.18 },
} satisfies Record<string, Efecto>;

// --- Música ---

/** Escala de cinco notas desde re: suena antigua y no choca nunca. */
const ESCALA = [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23, 392, 440, 523.25];
export interface Nota { cuando: number; hz: number; dura: number; quien: 'flauta' | 'cuerda' }

/** Azar de 0 a 1 que se repite igual con la misma semilla. */
export function dado(semilla: number): () => number {
  let s = semilla | 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Pieza tranquila de unos 50 s: una frase de flauta que vuelve cambiada, sobre un punteo lento. */
export function componer(semilla: number): { notas: Nota[]; dura: number } {
  const azar = dado(semilla), pulso = 0.62 + azar() * 0.2, notas: Nota[] = [], frases = 5;
  const frase = Array.from({ length: 6 }, () => ({ salto: Math.floor(azar() * 5) - 2, largo: [1, 1, 2, 2, 3][Math.floor(azar() * 5)] }));
  const alto = ESCALA.length - 1;
  for (let f = 0; f < frases; f++) {
    const inicio = f * 16;
    for (let p = 0; p < 16; p += 2) if (azar() < 0.8) notas.push({ cuando: (inicio + p) * pulso, hz: ESCALA[p % 8 === 0 ? 0 : [2, 3, 5][Math.floor(azar() * 3)]], dura: 1.6, quien: 'cuerda' });
    if (f === 0) continue; // empieza solo el punteo
    let grado = 5 + Math.floor(azar() * 2), p = 0;
    for (const { salto, largo } of frase) {
      grado = Math.min(Math.max(grado + salto + (azar() < 0.25 ? 1 : 0), 3), alto);
      if (p + largo > 14) break;
      notas.push({ cuando: (inicio + p) * pulso, hz: ESCALA[grado], dura: largo * pulso * 0.95, quien: 'flauta' });
      p += largo;
    }
  }
  notas.sort((a, b) => a.cuando - b.cuando);
  return { notas, dura: frases * 16 * pulso + 2 };
}

/** Fuerza de cada capa de la música, de 0 a 1, según el peligro de 0 a 100. */
export function capasDe(peligro: number): { calma: number; grave: number; tambor: number } {
  const p = Math.min(Math.max(peligro, 0), 100);
  return { calma: Math.max(0, 1 - p / 20), grave: Math.min(1, p / 40), tambor: Math.min(1, Math.max(0, (p - 45) / 30)) };
}
/** El peligro que se oye sube en unos 2 s y baja en unos 8, sin saltos. */
export const seguirPeligro = (oido: number, real: number, dt: number): number =>
  real > oido ? Math.min(real, oido + 50 * dt) : Math.max(real, oido - 12.5 * dt);
