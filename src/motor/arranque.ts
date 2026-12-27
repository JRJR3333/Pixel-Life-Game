// Arranque y bucle. Une las áreas: es el único sitio que las conoce a todas.
import { PCFShadowMap, WebGLRenderer } from 'three';
import { CUBO } from '../comun/puerta.ts';
import { crearJugador } from '../jugador/puerta.ts';
import { elegirAjustes, LADO_MUNDO } from './ajustes.ts';
import { crearCalidad } from './calidad.ts';
import { crearEscena } from './escena.ts';
import { crearMedidas } from './medidas.ts';
import { estadoEn, nacimiento } from './pista.ts';

const por = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function avisar(error: unknown) {
  console.error(error);
  const aviso = por('aviso');
  aviso.textContent = `El juego se ha parado. Recarga la página; si vuelve a pasar, envía este texto: ${
    error instanceof Error ? error.message : String(error)}`;
  aviso.hidden = false;
}

function arrancar() {
  const lienzo = por<HTMLCanvasElement>('lienzo');
  const ajustes = elegirAjustes(matchMedia('(pointer: coarse)').matches);
  const dibujante = new WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
  dibujante.shadowMap.enabled = ajustes.sombras > 0;
  dibujante.shadowMap.type = PCFShadowMap;

  const { escena, texturas, seguir } = crearEscena(ajustes);
  const jugador = crearJugador({
    estadoEn, lienzo, interfaz: por('interfaz'), nacimiento, lado: LADO_MUNDO * CUBO,
  });
  escena.add(jugador.figura);
  // Todo preparado antes de jugar, para que no haya un tirón la primera vez que se ve cada cosa.
  seguir(jugador.posicion);
  dibujante.compile(escena, jugador.camara);
  for (const t of texturas) dibujante.initTexture(t);
  const calidad = crearCalidad(Math.min(devicePixelRatio, ajustes.nitidezMaxima), ajustes.nitidezMinima);

  let msJugador = 0, msDibujo = 0;
  const medidas = crearMedidas(document.body, () => ({
    Jugador: `${msJugador.toFixed(1)} ms`,
    'Dibujar (procesador)': `${msDibujo.toFixed(1)} ms`,
    Triángulos: dibujante.info.render.triangles,
    'Órdenes de dibujo': dibujante.info.render.calls,
    Nitidez: dibujante.getPixelRatio(),
    Pantalla: `${lienzo.width} × ${lienzo.height}`,
    ...jugador.datos(),
  }));

  const ajustar = () => {
    dibujante.setPixelRatio(Math.min(devicePixelRatio, calidad.nitidez));
    dibujante.setSize(innerWidth, innerHeight, false);
  };
  addEventListener('resize', ajustar);
  ajustar();

  let anterior = 0;
  // Con la página oculta no hay imágenes: al volver se sigue donde estaba, sin dar un salto.
  document.addEventListener('visibilitychange', () => { anterior = 0; medidas.reiniciar(); });

  dibujante.setAnimationLoop((ahora) => {
    try {
      const ms = anterior ? ahora - anterior : 0;
      anterior = ahora;
      if (calidad.anotar(ms)) ajustar();
      const a = performance.now();
      jugador.avanzar(Math.min(ms / 1000, ajustes.pasoMaximo));
      const b = performance.now();
      seguir(jugador.posicion);
      dibujante.render(escena, jugador.camara);
      const c = performance.now();
      msJugador += (b - a - msJugador) * 0.05;
      msDibujo += (c - b - msDibujo) * 0.05;
      if (ms) medidas.anotar(ms, ahora);
    } catch (error) {
      dibujante.setAnimationLoop(null);
      avisar(error);
    }
  });
}

try { arrancar(); } catch (error) { avisar(error); }
