// Puerta del área 3: es lo único que las demás áreas usan de esta carpeta.
import type { Object3D, PerspectiveCamera } from 'three';
import { CUBO, type Datos, type EstadoEn, type Punto } from '../comun/puerta.ts';
import { cargarAjustes, guardarAjustes } from './ajustes.ts';
import { Camara } from './camara.ts';
import { Cuerpo, PASO } from './cuerpo.ts';
import { Figura } from './figura.ts';
import { Interfaz } from './interfaz.ts';
import { Mandos } from './mandos.ts';
import { Tactil } from './tactil.ts';
import { Teclado } from './teclado.ts';

export interface OpcionesJugador {
  estadoEn: EstadoEn;
  /** Donde se pinta el juego; recibe el ratón. */
  lienzo: HTMLElement;
  /** Capa encima del lienzo, del mismo tamaño, para botones y menús. */
  interfaz: HTMLElement;
  /** Pies del jugador al empezar, en metros. */
  nacimiento: Punto;
  /** Lado del mundo en metros si da la vuelta; null si no. */
  lado: number | null;
}

export interface Jugador {
  readonly camara: PerspectiveCamera;
  readonly figura: Object3D;
  /** Pies, en metros. Se actualiza en cada avanzar; no modificar. */
  readonly posicion: Readonly<Punto>;
  readonly jugando: boolean;
  /** Llamar una vez por imagen, con los segundos desde la anterior. */
  avanzar(segundos: number): void;
  datos(): Datos;
  destruir(): void;
}

const MAX_PASOS = 6; // tras un tirón se pierde tiempo, no se acumula trabajo
const FONDO = -20; // m: por debajo se ha caído del mundo

export function crearJugador(op: OpcionesJugador): Jugador {
  const cuerpo = new Cuerpo(op.estadoEn, op.nacimiento);
  const camara = new Camara(op.estadoEn);
  const figura = new Figura();
  const mandos = new Mandos();
  let tactil = matchMedia('(pointer: coarse)').matches;
  let jugando = false, vertical = false, aceptaVertical = false;
  const ajustes = cargarAjustes(tactil);

  const antes = { ...cuerpo.pos }; // posición del paso anterior, para dibujar entre dos pasos
  const posicion = { ...cuerpo.pos };
  let sobra = 0; // tiempo que aún no llega a un paso
  let desfase = 0; // m que la vista va por detrás al subir un escalón
  let alto = cuerpo.alto;

  const pintar = () => {
    interfaz.mostrar(jugando, tactil, vertical);
    pantalla.raiz.hidden = !jugando || !tactil;
  };
  const ponerJugando = (si: boolean) => {
    jugando = si && !vertical;
    teclado.activo = pantalla.activo = jugando;
    mandos.soltarTodo();
    teclado.liberar();
    pantalla.liberar();
    pintar();
  };
  const pausa = () => { if (jugando) ponerJugando(false); };
  const vista = () => {
    camara.tercera = ajustes.tercera = !camara.tercera;
    guardarAjustes(ajustes);
  };
  const usado = (esTactil: boolean) => {
    if (esTactil === tactil) return;
    tactil = esTactil;
    medir();
  };
  const avisos = { vista, pausa, usado };

  const teclado = new Teclado(op.lienzo, mandos, avisos);
  const marco = document.createElement('div');
  marco.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  op.interfaz.append(marco);
  const interfaz = new Interfaz(marco, ajustes, {
    seguir: () => {
      ponerJugando(true);
      if (jugando && !tactil) teclado.capturar();
    },
    pausa,
    vista,
    enVertical: () => { aceptaVertical = true; medir(); },
    cambio: () => { mandos.sensibilidad = ajustes.sensibilidad; guardarAjustes(ajustes); },
  });
  const pantalla = new Tactil(interfaz.raiz, mandos, avisos);
  interfaz.raiz.prepend(pantalla.raiz); // debajo de los botones de arriba y de los menús

  function medir(): void {
    const w = op.lienzo.clientWidth || innerWidth, h = op.lienzo.clientHeight || innerHeight;
    camara.redimensionar(w, h);
    vertical = tactil && h > w && !aceptaVertical;
    if (vertical && jugando) ponerJugando(false); else pintar();
  }
  const observador = new ResizeObserver(medir);
  observador.observe(op.lienzo);
  const fin = new AbortController();
  addEventListener('blur', pausa, { signal: fin.signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(); }, { signal: fin.signal });
  // Un ordenador con pantalla táctil empieza con ratón; el primer toque cambia los controles.
  interfaz.raiz.addEventListener('pointerdown', (ev) => usado(ev.pointerType !== 'mouse'), { signal: fin.signal, capture: true });
  op.lienzo.addEventListener('pointerdown', (ev) => usado(ev.pointerType !== 'mouse'), { signal: fin.signal, capture: true });

  mandos.sensibilidad = ajustes.sensibilidad;
  camara.tercera = ajustes.tercera;
  medir();

  const paso = () => {
    antes.x = cuerpo.pos.x; antes.y = cuerpo.pos.y; antes.z = cuerpo.pos.z;
    cuerpo.avanzar(mandos.quiere, mandos.giro, ajustes.saltoAutomatico);
    desfase = Math.max(-0.5, Math.min(0.5, desfase - cuerpo.escalonado));
    antes.y += cuerpo.escalonado;
    if (op.lado !== null) {
      for (const eje of ['x', 'z'] as const) {
        const v = cuerpo.pos[eje], salto = v < 0 ? op.lado : v >= op.lado ? -op.lado : 0;
        cuerpo.pos[eje] += salto;
        antes[eje] += salto;
      }
    }
    if (cuerpo.pos.y < FONDO) { cuerpo.colocar(op.nacimiento); Object.assign(antes, cuerpo.pos); }
  };

  return {
    camara: camara.vista,
    figura: figura.grupo,
    posicion,
    get jugando() { return jugando; },
    avanzar(segundos) {
      const dt = Math.min(Math.max(segundos, 0), 0.25);
      if (jugando) {
        sobra = Math.min(sobra + dt, MAX_PASOS * PASO);
        while (sobra >= PASO) { paso(); sobra -= PASO; }
        desfase *= Math.exp(-16 * dt);
      }
      const k = sobra / PASO;
      posicion.x = antes.x + (cuerpo.pos.x - antes.x) * k;
      posicion.y = antes.y + (cuerpo.pos.y - antes.y) * k;
      posicion.z = antes.z + (cuerpo.pos.z - antes.z) * k;
      alto += (cuerpo.alto - alto) * (1 - Math.exp(-16 * dt));
      const y = posicion.y + desfase;
      camara.colocar(posicion.x, y + alto - camara.ficha.ojos, posicion.z, mandos.giro, mandos.mirada, dt);
      figura.grupo.visible = camara.figuraVisible;
      if (camara.figuraVisible) {
        figura.colocar(posicion.x, y, posicion.z, mandos.giro, mandos.mirada, alto,
          cuerpo.recorrido, Math.hypot(cuerpo.vel.x, cuerpo.vel.z), cuerpo.enSuelo, dt);
      }
    },
    datos: () => ({
      Cubo: [posicion.x, posicion.y, posicion.z].map((v) => Math.floor(v / CUBO + 1e-3)).join(', '),
      Velocidad: `${Math.hypot(cuerpo.vel.x, cuerpo.vel.z).toFixed(1)} m/s`,
      Cuerpo: `${cuerpo.enSuelo ? 'en el suelo' : 'en el aire'}${cuerpo.agachado ? ', agachado' : cuerpo.corriendo ? ', corriendo' : ''}`,
    }),
    destruir() {
      jugando = false;
      fin.abort(); observador.disconnect();
      teclado.destruir(); pantalla.destruir(); interfaz.destruir(); figura.destruir(); marco.remove();
    },
  };
}
