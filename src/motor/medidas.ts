// Pantalla de medidas: se abre y se cierra tocando la esquina de arriba a la izquierda.
import type { Datos } from '../comun/puerta.ts';

const IMAGENES = 240;

export function crearMedidas(raiz: HTMLElement, leer: () => Datos) {
  const boton = document.createElement('button');
  boton.id = 'medidas';
  boton.type = 'button';
  boton.setAttribute('aria-expanded', 'false');
  const texto = document.createElement('span');
  boton.append(texto);
  raiz.append(boton);

  const tiempos = new Float32Array(IMAGENES);
  let cuantas = 0, ultimo = 0, abierta = false;

  const media = () => {
    const n = Math.min(cuantas, IMAGENES);
    let suma = 0;
    for (let i = 0; i < n; i++) suma += tiempos[i];
    return n ? (1000 * n) / suma : 0;
  };
  const pintar = () => {
    const fps = Math.round(media());
    if (!abierta) return void (texto.textContent = `${fps} fps`);
    // Solo se ordena con la pantalla abierta: la peor de cada cien imágenes.
    const orden = tiempos.slice(0, Math.min(cuantas, IMAGENES)).sort();
    const peor = orden[Math.floor(orden.length * 0.99)] ?? 0;
    const datos: Datos = { 'Imágenes por segundo': fps, 'Peor imagen': `${peor.toFixed(0)} ms`, ...leer() };
    texto.textContent = Object.entries(datos).map(([k, v]) => `${k}: ${v}`).join('\n');
  };
  boton.addEventListener('click', () => {
    abierta = !abierta;
    boton.setAttribute('aria-expanded', String(abierta));
    boton.blur(); // para que el espacio siga siendo saltar
    pintar();
  });

  return {
    /** Una vez por imagen, con los milisegundos desde la anterior. */
    anotar(ms: number, ahora: number) {
      tiempos[cuantas++ % IMAGENES] = ms;
      if (ahora - ultimo < 500) return;
      ultimo = ahora;
      pintar();
    },
    /** Al volver de estar oculta, lo anterior no cuenta. */
    reiniciar() { cuantas = 0; },
    /** Debajo de las barras del jugador, y escondidas hasta que se juega. */
    bajar() { boton.classList.add('bajo'); boton.hidden = true; },
    enseñar() { boton.hidden = false; },
    quitar() { boton.remove(); },
  };
}
