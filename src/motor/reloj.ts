// El tiempo de la partida. Solo corre cuando se le hace avanzar: en pausa o con el juego cerrado, no pasa.
import { DIA, type Reloj } from '../comun/puerta.ts';

/** Hora a la que empieza una partida: recién amanecido. */
const EMPIEZA = 0.3;

export interface RelojMotor extends Reloj {
  /** Veces más deprisa que corre el día al jugar. No se guarda. */
  ritmo: number;
  avanzar(segundos: number): void;
}

export function crearReloj(guardado: unknown): RelojMotor {
  let segundos = typeof guardado === 'number' && Number.isFinite(guardado) && guardado > 0 ? guardado : 0;
  const dias = () => segundos / DIA + EMPIEZA;
  return {
    ritmo: 1,
    get segundos() { return segundos; },
    get dia() { return Math.floor(dias()); },
    get hora() { return dias() % 1; },
    get luz() {
      // Altura del sol, de -1 a 1; el cambio dura desde un poco antes de asomar hasta un poco después.
      const t = Math.min(1, Math.max(0, (Math.sin((dias() - 0.25) * 2 * Math.PI) + 0.15) / 0.45));
      return t * t * (3 - 2 * t);
    },
    avanzar(s) { segundos += s; },
  };
}
