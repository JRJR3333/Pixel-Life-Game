// Arranque y bucle. Une las áreas: es el único sitio que las conoce a todas.
import { PCFShadowMap, WebGLRenderer } from 'three';
import { CUBO } from '../comun/puerta.ts';
import { crearJugador, type Jugador } from '../jugador/puerta.ts';
import { crearAlcance } from './alcance.ts';
import { elegirAjustes, LADO_MUNDO } from './ajustes.ts';
import { crearCalidad } from './calidad.ts';
import { crearEscena } from './escena.ts';
import { crearMedidas } from './medidas.ts';
import { crearTerreno } from './terreno.ts';

/** Provisional: cada partida tendrá la suya cuando se pueda guardar. */
const SEMILLA = 'pixel-life';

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

  const { escena, seguir } = crearEscena(ajustes);
  const terreno = crearTerreno(SEMILLA, ajustes);
  escena.add(terreno.objeto);
  dibujante.initTexture(terreno.textura);
  let jugador: Jugador | null = null;
  const cargando = por('cargando');
  /** Cuando ya está cargado todo lo que se ve. */
  const empezar = (): Jugador => {
    const j = crearJugador({
      estadoEn: terreno.estadoEn, relieve: terreno.relieve, lienzo, interfaz: por('interfaz'), nacimiento: terreno.nacimiento, lado: LADO_MUNDO * CUBO,
    });
    escena.add(j.figura);
    // Todo preparado antes de jugar, para que no haya un tirón la primera vez que se ve cada cosa.
    seguir(j.posicion, 0, ajustes.vista);
    dibujante.compile(escena, j.camara);
    cargando.hidden = true;
    return j;
  };
  const calidad = crearCalidad(Math.min(devicePixelRatio, ajustes.nitidezMaxima), ajustes.nitidezMinima);

  const alcance = crearAlcance(ajustes.vista, ajustes.vistaMinima);

  let msJugador = 0, msTerreno = 0, msDibujo = 0;
  const medidas = crearMedidas(document.body, () => ({
    Jugador: `${msJugador.toFixed(1)} ms`,
    Terreno: `${msTerreno.toFixed(1)} ms`,
    'Dibujar (procesador)': `${msDibujo.toFixed(1)} ms`,
    Triángulos: dibujante.info.render.triangles,
    'Órdenes de dibujo': dibujante.info.render.calls,
    Nitidez: dibujante.getPixelRatio(),
    Pantalla: `${lienzo.width} × ${lienzo.height}`,
    ...terreno.datos(),
    ...jugador?.datos(),
  }));

  const ajustar = () => {
    dibujante.setPixelRatio(Math.min(devicePixelRatio, calidad.nitidez));
    dibujante.setSize(innerWidth, innerHeight, false);
  };
  addEventListener('resize', ajustar);
  ajustar();

  let anterior = 0, hondura = 0, despejado = ajustes.vista;
  // Con la página oculta no hay imágenes: al volver se sigue donde estaba, sin dar un salto.
  document.addEventListener('visibilitychange', () => { anterior = 0; medidas.reiniciar(); });

  dibujante.setAnimationLoop((ahora) => {
    try {
      const ms = anterior ? ahora - anterior : 0;
      anterior = ahora;
      if (!jugador) {
        terreno.actualizar(terreno.nacimiento);
        cargando.textContent = `Preparando el mundo: ${Math.floor(terreno.preparado * 100)} %`;
        if (terreno.preparado < 1) return;
        jugador = empezar();
      }
      if (calidad.anotar(ms)) ajustar();
      alcance.anotar(ms);
      terreno.verHasta(alcance.metros);
      const a = performance.now();
      jugador.avanzar(Math.min(ms / 1000, ajustes.pasoMaximo));
      const b = performance.now();
      terreno.actualizar(jugador.posicion);
      const t = performance.now();
      hondura += (terreno.hondura(jugador.posicion) - hondura) * (1 - Math.exp(-ms / 400));
      despejado = Math.min(terreno.despejado, alcance.metros, despejado + ms * 0.02);
      seguir(jugador.posicion, hondura, despejado);
      dibujante.render(escena, jugador.camara);
      const c = performance.now();
      msJugador += (b - a - msJugador) * 0.05;
      msTerreno += (t - b - msTerreno) * 0.05;
      msDibujo += (c - t - msDibujo) * 0.05;
      if (ms) medidas.anotar(ms, ahora);
    } catch (error) {
      dibujante.setAnimationLoop(null);
      avisar(error);
    }
  });
}

try { arrancar(); } catch (error) { avisar(error); }
