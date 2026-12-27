// Baja la nitidez cuando el aparato no llega a dibujar a tiempo, y solo si eso sirve de algo.

const VENTANA = 90; // imágenes que se miran antes de decidir
const LENTA = 19; // ms de media: por encima no se llega a 60 imágenes por segundo
const PARON = 250; // ms: una imagen así es una carga o una pausa, no cuenta
const ESPERA = 60_000; // ms hasta volver a mirar después de decidir

export interface Calidad {
  readonly nitidez: number;
  /** Una vez por imagen. Devuelve true si la nitidez ha cambiado. */
  anotar(ms: number): boolean;
}

/**
 * Prueba primero la nitidez mínima. Si no mejora, el tope es otro (por ejemplo, el ahorro de batería deja la
 * pantalla a 30) y vuelve a la máxima. Si mejora, se queda con la intermedia cuando va igual de bien.
 */
export function crearCalidad(maxima: number, minima: number): Calidad {
  const media = (maxima + minima) / 2;
  let nitidez = maxima, fase: 'mirar' | 'minima' | 'media' = 'mirar';
  let suma = 0, cuantas = 0, espera = 0, antes = 0, conMinima = 0;

  const poner = (n: number) => {
    const cambia = n !== nitidez;
    nitidez = n;
    return cambia;
  };
  return {
    get nitidez() { return nitidez; },
    anotar(ms) {
      if (ms <= 0 || ms > PARON || maxima <= minima) return false;
      if (espera > 0) { espera -= ms; return false; }
      suma += ms;
      if (++cuantas < VENTANA) return false;
      const tarda = suma / cuantas;
      suma = cuantas = 0;
      if (fase === 'mirar') {
        if (tarda <= LENTA || nitidez === minima) return false;
        antes = tarda;
        fase = 'minima';
        return poner(minima);
      }
      if (fase === 'minima') {
        if (tarda > antes * 0.93) {
          fase = 'mirar';
          espera = ESPERA;
          return poner(maxima);
        }
        conMinima = tarda;
        fase = 'media';
        return poner(media);
      }
      fase = 'mirar';
      espera = ESPERA;
      return tarda <= Math.max(LENTA, conMinima * 1.05) ? false : poner(minima);
    },
  };
}
