// Ajustes de desarrollador del tiempo. Los de las demás partes los da cada una.
import { DIA, type Truco } from '../comun/puerta.ts';
import type { RelojMotor } from './reloj.ts';

const HORAS: Record<string, [nombre: string, hora: number]> = {
  amanecer: ['Amanecer', 0.27], mediodia: ['Mediodía', 0.5], atardecer: ['Atardecer', 0.73], medianoche: ['Medianoche', 0],
};
const SALTOS: Record<string, [nombre: string, dias: number]> = {
  hora: ['1 hora', 1 / 24], dia: ['1 día', 1], cinco: ['5 días', 5], veinte: ['20 días', 20],
};
const RITMOS: Record<string, string> = { 0: 'Parado', 1: 'Normal', 10: '×10', 60: '×60' };

/** El tiempo solo va hacia delante: ir a una hora es ir a la próxima vez que lo sea. */
export function trucosDeTiempo(reloj: RelojMotor): Truco[] {
  return [
    {
      id: 'hora', grupo: 'Tiempo', nombre: 'Ir a', opciones: Object.entries(HORAS).map(([id, [nombre]]) => ({ id, nombre })),
      usar(id) { reloj.avanzar((((HORAS[id!][1] - reloj.hora) % 1 + 1) % 1 || 1) * DIA); },
    },
    {
      id: 'saltar', grupo: 'Tiempo', nombre: 'Adelantar', opciones: Object.entries(SALTOS).map(([id, [nombre]]) => ({ id, nombre })),
      usar(id) { reloj.avanzar(SALTOS[id!][1] * DIA); },
    },
    {
      id: 'ritmo', grupo: 'Tiempo', nombre: 'Velocidad del día', opciones: Object.entries(RITMOS).map(([id, nombre]) => ({ id, nombre })),
      elegida: () => String(reloj.ritmo),
      usar(id) { reloj.ritmo = Number(id); },
    },
  ];
}
