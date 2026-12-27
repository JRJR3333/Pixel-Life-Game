// Cómo se mueve cada parte del cuerpo en cada gesto. Ángulos en radianes; hacia delante, positivo.

import type { Vista } from '../comun/puerta.ts';

export type Gesto = Vista['gesto'];

/** Giro de una pieza (x, y, z), o de la figura entera con lo que sube o baja (en partes de la pierna). */
export type Giro = [x: number, y: number, z: number];
export interface Postura { giro: (papel: string) => Giro; cuerpo: Giro; sube: number }

const { sin, cos, max, abs, PI } = Math;
const CERO: Giro = [0, 0, 0];
/** Golpe seco: sube despacio y baja deprisa. t en vueltas. */
const golpe = (t: number) => { const f = t - Math.floor(t); return f < 0.6 ? f / 0.6 : 1 - (f - 0.6) / 0.4; };

/** Pose de persona: brazos (con codo) y piernas (con rodilla), derecha e izquierda. */
interface Pose { brazos: [number, number]; codos: [number, number]; abre?: number; piernas?: [number, number]; rodillas?: [number, number]; tronco?: number; cabeza?: number; cuerpo?: Giro; sube?: number }

function posePersona(gesto: Gesto, t: number, paso: number): Pose {
  const respira = sin(t * 1.6) * 0.03;
  switch (gesto) {
    case 'andar': case 'correr': {
      const corre = gesto === 'correr', a = sin(paso), b = corre ? 0.95 : 0.55;
      return {
        brazos: [-a * b, a * b], codos: corre ? [1.5, 1.5] : [0.25, 0.25], piernas: [a * b, -a * b],
        rodillas: [-max(0, -cos(paso)) * b * 1.5, -max(0, cos(paso)) * b * 1.5], tronco: corre ? -0.18 : -0.04, sube: abs(cos(paso)) * 0.04 * (corre ? 2 : 1),
      };
    }
    case 'golpear': { const g = golpe(t * 2.5); return { brazos: [0.5 + g * 1.9, 0.3], codos: [0.4 + g * 0.6, 0.6], tronco: 0.06 - (1 - g) * 0.14, piernas: [-0.15, 0.2], rodillas: [0, -0.15] }; }
    case 'sentado': return { brazos: [0.7, 0.7], codos: [0.7, 0.7], piernas: [1.5, 1.4], rodillas: [-1.1, -0.95], tronco: respira, sube: -0.83 };
    case 'dormir': return { brazos: [0.1, 0.1], codos: [0.2, 0.2], piernas: [0.05, 0.1], rodillas: [-0.1, -0.2], cuerpo: [PI / 2, 0, 0], sube: 0.16 + respira * 0.2 };
    case 'comer': { const g = golpe(t * 0.9); return { brazos: [0.7 + g * 0.5, 0.1], codos: [1 + g, 0.2], cabeza: -0.1 - g * 0.12 }; }
    case 'nadar': return { brazos: [2.6 + sin(t * 4) * 0.8, 2.6 - sin(t * 4) * 0.8], codos: [0.3, 0.3], piernas: [sin(t * 8) * 0.35, -sin(t * 8) * 0.35], cuerpo: [-1.15, 0, 0], cabeza: 0.9, sube: 0.2 };
    case 'colocar': { const g = sin(t * 2.4) * 0.5 + 0.5; return { brazos: [0.7 + g * 0.7, 0.7 + g * 0.7], codos: [0.9 - g * 0.6, 0.9 - g * 0.6], tronco: -0.1 - g * 0.06, cabeza: 0.1 }; }
    case 'atender': { const s = sin(t * 1.3); return { brazos: [0.6 + max(0, s) * 0.9, 0.5], codos: [1.1 - max(0, s) * 0.5, 1.2], abre: max(0, s) * 0.25, cabeza: s * 0.08 }; }
    case 'acechar': return { brazos: [0.9, 0.5], codos: [1.1, 0.7], piernas: [0.95, -0.25], rodillas: [-1.3, -0.95], tronco: -0.5 + respira, cabeza: 0.45, sube: -0.24 };
    case 'recoger': { const g = sin(t * 1.8) * 0.5 + 0.5; return { brazos: [0.6 + g * 0.8, 0.5], codos: [0.2, 0.9], piernas: [0.7 * g + 0.15, 0.35 * g], rodillas: [-1.2 * g - 0.2, -0.9 * g], tronco: -0.95 * g - 0.1, sube: -0.18 * g }; }
    case 'tallar': { const g = golpe(t * 1.8); return { brazos: [0.6 + g * 0.6, 0.65], codos: [1 + g * 0.6, 1.15], piernas: [1.45, 1.45], rodillas: [-1.35, -1.35], tronco: -0.22, cabeza: -0.3, sube: -0.72 }; }
    default: return { brazos: [respira, -respira], codos: [0.12, 0.12], cabeza: sin(t * 0.7) * 0.04 };
  }
}

function persona(gesto: Gesto, t: number, paso: number, mirada: number): Postura {
  const p = posePersona(gesto, t, paso), abre = 0.07 + (p.abre ?? 0), tronco = p.tronco ?? 0;
  return {
    cuerpo: p.cuerpo ?? CERO, sube: p.sube ?? 0,
    giro(papel) {
      const n = papel.at(-1) === '1' ? 1 : 0;
      if (papel === 'tronco') return [tronco, 0, 0];
      if (papel === 'cabeza') return [(p.cabeza ?? 0) - tronco * 0.6 + mirada * 0.8, 0, 0];
      if (papel.startsWith('brazo')) return [p.brazos[n], 0, n ? -abre : abre];
      if (papel.startsWith('codo')) return [p.codos[n], 0, 0];
      // Las piernas no se inclinan con el tronco del que cuelgan.
      if (papel.startsWith('pierna')) return [(p.piernas?.[n] ?? 0) - tronco, 0, 0];
      if (papel.startsWith('rodilla')) return [p.rodillas?.[n] ?? 0, 0, 0];
      return CERO;
    },
  };
}

function animal(figura: string, gesto: Gesto, t: number, paso: number, mirada: number): Postura {
  const mueve = gesto === 'andar' || gesto === 'correr' || gesto === 'nadar', corre = gesto === 'correr';
  const salta = figura === 'conejo', p = gesto === 'nadar' ? t * 5 : paso, b = corre ? 0.85 : 0.5;
  const come = gesto === 'comer' || gesto === 'recoger', duerme = gesto === 'dormir', ataca = gesto === 'golpear' ? golpe(t * 2) : 0;
  const echado = duerme || gesto === 'sentado', vuela = gesto === 'volar' || figura === 'abeja';
  return {
    cuerpo: [mueve && (salta || corre) ? sin(p) * 0.12 : ataca * 0.18, 0, 0],
    sube: echado ? -0.8 : gesto === 'acechar' ? -0.25 : mueve && (salta || corre) ? max(0, sin(p)) * (salta ? 0.9 : 0.12) : 0,
    giro(papel) {
      const n = Number(papel.at(-1));
      if (papel.startsWith('pata')) {
        if (echado) return [n < 2 ? 1.35 : -1.35, 0, 0];
        if (vuela) return [-0.9, 0, 0];
        if (!mueve) return [n < 2 ? ataca * 0.9 : gesto === 'acechar' ? 0.4 : 0, 0, 0];
        // Al correr o saltar van por parejas; al andar, en diagonal.
        const fase = corre || salta ? (n < 2 ? 0 : PI * 0.8) : n === 0 || n === 3 ? 0 : PI;
        return [sin(p + fase) * b, 0, 0];
      }
      if (papel.startsWith('cana')) return echado ? [n < 2 ? -0.3 : 0.4, 0, 0] : mueve ? [-max(0, cos(p + (n === 0 || n === 3 ? 0 : PI))) * b * 0.7, 0, 0] : CERO;
      if (papel === 'cuello') return [come ? -1.15 + sin(t * 5) * 0.08 : duerme ? -0.7 : gesto === 'acechar' ? -0.35 : ataca * 0.3 + mirada * 0.4 + (mueve ? sin(p * 2) * 0.05 : sin(t * 0.9) * 0.04), sin(t * 0.5) * (mueve || come || duerme ? 0 : 0.18), 0];
      if (papel === 'cabeza') return [come ? 0.35 : mirada * 0.4, 0, 0];
      if (papel === 'cola') return figura === 'pez' ? [0, sin(t * 9) * 0.6, 0] : [0, sin(t * (corre ? 9 : 3)) * 0.25, 0];
      if (papel === 'media') return [0, sin(t * 9 + 1) * 0.3, 0];
      if (papel.startsWith('ala')) {
        const lado = n ? -1 : 1;
        return [0, 0, lado * (vuela ? 1.5 + sin(t * (figura === 'abeja' ? 60 : 16)) * 0.75 : 0.06 + ataca * 0.8)];
      }
      if (papel.startsWith('anillo')) {
        if (duerme || gesto === 'acechar') return [n === 0 && !duerme ? 0.25 : 0, n ? 0.85 : 0, 0];
        return [n === 0 ? ataca * 0.4 : 0, sin((mueve ? p : t * 0.6) - n * 0.95) * (mueve ? 0.55 : 0.4), 0];
      }
      return CERO;
    },
  };
}

/** `fase`: metros recorridos al andar o correr; segundos en lo demás. */
export function posar(figura: string, gesto: Gesto, fase: number, pierna: number, mirada: number): Postura {
  if (figura === 'persona') return persona(gesto, fase, (fase * 3) / pierna, mirada);
  return animal(figura, gesto, fase, (fase * 2.7) / pierna, mirada);
}
