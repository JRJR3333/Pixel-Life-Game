// Acorta la distancia a la que se ve cuando el aparato no llega a unas 30 imágenes por segundo.

const VENTANA = 90; // imágenes que se miran antes de decidir
const LENTA = 36; // ms de media; con ahorro de batería la pantalla va a 33 y eso no cuenta como lento
const PARON = 250; // ms: una imagen así es una carga o una pausa, no cuenta
const ESPERA = 8000; // ms al empezar y tras cada cambio; al empezar, también para que antes pruebe la nitidez
const PASO = 32; // metros de cada recorte
const VELOCIDAD = 0.008; // metros por ms a los que se cierra la niebla: tapa antes de quitar nada

export interface Alcance {
  readonly metros: number;
  /** Una vez por imagen. */
  anotar(ms: number): void;
}

export function crearAlcance(maximo: number, minimo: number): Alcance {
  let metros = maximo, meta = maximo, espera = ESPERA, suma = 0, cuantas = 0;
  return {
    get metros() { return metros; },
    anotar(ms) {
      if (ms <= 0) return;
      metros = Math.max(meta, metros - ms * VELOCIDAD);
      if (ms > PARON) return;
      if (espera > 0) { espera -= ms; return; }
      suma += ms;
      if (++cuantas < VENTANA) return;
      if (suma / cuantas > LENTA && meta > minimo) {
        meta = Math.max(minimo, meta - PASO);
        espera = ESPERA;
      }
      suma = cuantas = 0;
    },
  };
}
