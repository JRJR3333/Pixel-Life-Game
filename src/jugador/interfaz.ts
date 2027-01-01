// Mira, botones de arriba, pausa y aviso de girar el móvil. Solo toca la página cuando algo cambia.
import type { Ajustes } from './ajustes.ts';
import { icono, type Icono } from './iconos.ts';
import { boton, nodo } from './tactil.ts';

// Jugando, el aspecto es siempre el mismo, sea cual sea la era: fondo oscuro que deja ver, borde claro y naranja para lo elegido.
const IZQ = 'env(safe-area-inset-left)', DER = 'env(safe-area-inset-right)', ABAJO = 'env(safe-area-inset-bottom)', ARRIBA = 'env(safe-area-inset-top)';
const ESTILO = `
.ju{--fondo:rgba(27,29,26,.7);--panel:rgba(27,29,26,.93);--filo:rgba(233,230,220,.65);--vivo:#ffb648;--tinta:#231a0c;position:absolute;inset:0;overflow:hidden;color:#fff;font:600 14px/1.3 system-ui,sans-serif;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;pointer-events:none}
.ju *{box-sizing:border-box;touch-action:none;-webkit-tap-highlight-color:transparent}
.ju [hidden]{display:none!important}
.ju-icono{display:block;image-rendering:pixelated}
.ju-mira{position:absolute;left:50%;top:50%;width:20px;height:20px;transform:translate(-50%,-50%);background:linear-gradient(#fff,#fff) center/2px 18px no-repeat,linear-gradient(#fff,#fff) center/18px 2px no-repeat,linear-gradient(#0009,#0009) center/4px 100% no-repeat,linear-gradient(#0009,#0009) center/100% 4px no-repeat}
.ju-boton{pointer-events:auto;color:#fff;font:inherit;background:var(--fondo);border:2px solid var(--filo);border-radius:10px;padding:0 14px;min-height:44px;cursor:pointer}
.ju-pulsado{background:var(--vivo)!important;color:var(--tinta)}
.ju-arriba{position:absolute;top:calc(14px + ${ARRIBA});right:calc(18px + ${DER});display:flex;gap:10px}
.ju-arriba .ju-boton{width:50px;height:50px;padding:0;display:grid;place-items:center}
.ju-arriba .ju-icono{width:28px;height:28px}
.ju-mundo canvas{display:block;width:100%;height:100%;image-rendering:pixelated}
.ju-flecha{position:absolute;left:50%;top:50%;width:12px;height:16px;margin:-8px -6px;background:#1b2126;clip-path:polygon(50% 0,100% 100%,50% 78%,0 100%)}
.ju-flecha::after{content:'';position:absolute;inset:3px 2.5px 3px;background:#fff;clip-path:inherit}
.ju-caja.ju-caja-mapa{width:auto;max-width:96%;padding:12px;display:flex;flex-wrap:wrap;justify-content:center;gap:16px}
.ju-mundo{position:relative;width:min(86vh,86vw,560px);aspect-ratio:1;background:#0d1114}
.ju-borde{position:absolute;color:#fff;font-size:12px;line-height:1;text-shadow:0 0 3px #000,0 0 3px #000}
.ju-borde-n{top:3px;left:calc(50% - 6px)}.ju-borde-s{bottom:3px;left:calc(50% - 6px)}.ju-borde-o{left:3px;top:calc(50% - 6px)}.ju-borde-e{right:3px;top:calc(50% - 6px)}
.ju-mapa-textos{width:200px;display:flex;flex-direction:column;gap:12px}
.ju-caja input[type=checkbox]{width:24px;height:24px;accent-color:var(--vivo)}
.ju-tactil{position:absolute;inset:0}
.ju-zona-mirar,.ju-zona-andar{position:absolute;pointer-events:auto}
.ju-zona-mirar{inset:0}
.ju-zona-andar{left:0;bottom:0;width:42%;height:75%}
.ju-base{position:absolute;left:calc(26px + ${IZQ});bottom:calc(24px + ${ABAJO});border-radius:50%;border:2px solid var(--filo);background:rgba(27,29,26,.35)}
.ju-palanca{position:absolute;left:50%;top:50%;width:52px;height:52px;margin:-26px;border-radius:50%;border:2px solid var(--filo);background:var(--fondo)}
.ju-mando{position:absolute;border-radius:50%;padding:0;min-height:0;display:grid;place-items:center}
.ju-mando .ju-icono{width:54%;height:54%}
.ju-saltar{width:72px;height:72px;right:calc(16px + ${DER});bottom:calc(18px + ${ABAJO})}
.ju-correr{width:62px;height:62px;right:calc(18px + ${DER});bottom:calc(102px + ${ABAJO})}
.ju-romper{width:94px;height:94px;right:calc(98px + ${DER});bottom:calc(62px + ${ABAJO})}
.ju-agachar{width:52px;height:52px;right:calc(202px + ${DER});bottom:calc(72px + ${ABAJO})}
.ju-lleva{width:84%;height:84%;display:grid;place-items:center}
.ju-lleva>*{width:100%;height:100%;object-fit:contain;image-rendering:pixelated}
.ju-lleva>.ju-icono{width:60%;height:60%}
/* Lo que se puede hacer ahora: sale solo. */
.ju-accion{position:absolute;display:flex;align-items:center;gap:9px;height:46px;padding:0 16px 0 11px;font-size:17px;white-space:nowrap}
.ju-accion .ju-icono{width:28px;height:28px}
.ju-poner{right:calc(86px + ${DER});bottom:calc(168px + ${ABAJO})}
.ju-usar{right:calc(86px + ${DER});bottom:calc(222px + ${ABAJO})}
.ju-barra{position:absolute;left:50%;bottom:calc(8px + ${ABAJO});transform:translateX(-50%);display:flex;gap:5px}
.ju-boton.ju-hueco{position:relative;width:46px;height:46px;min-height:0;padding:0;display:grid;place-items:center}
.ju-boton.ju-elegido{border:3px solid var(--vivo);outline:2px solid #fff;outline-offset:0}
.ju-hueco>.ju-icono{width:26px;height:26px}
.ju-bloque{position:absolute;inset:8px;border-radius:2px;box-shadow:inset 0 -5px rgba(0,0,0,.22)}
.ju-bloque.ju-con-icono{inset:2px;box-shadow:none;display:grid;place-items:center}
.ju-con-icono>*{width:100%;height:100%;object-fit:contain;image-rendering:pixelated}
.ju-cantidad{position:absolute;right:3px;bottom:1px;font-size:12px;text-shadow:0 0 2px #000,0 0 2px #000,0 1px 2px #000}
.ju-barra-aviso{position:absolute;left:50%;bottom:56px;transform:translateX(-50%);margin:0;padding:6px 12px;border-radius:8px;background:var(--panel);white-space:nowrap}
/* Con dedos, los huecos llenan lo que queda entre el joystick y Saltar. */
.ju-con-dedos .ju-barra{left:calc(164px + ${IZQ});right:calc(96px + ${DER});transform:none;justify-content:center}
.ju-con-dedos .ju-boton.ju-hueco{flex:0 1 46px;width:auto;min-width:0}
/* En vertical, los huecos van encima de los mandos. */
@media(max-aspect-ratio:1){.ju-con-dedos .ju-barra{left:8px;right:8px;bottom:calc(290px + ${ABAJO})}}
.ju-panel{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(12,14,12,.55);pointer-events:auto}
.ju-caja{width:min(400px,92%);max-height:94%;overflow:auto;padding:20px;border-radius:12px;border:2px solid var(--filo);background:var(--panel);display:grid;gap:12px;touch-action:pan-y}
.ju-caja h2{margin:0;font-size:20px;font-weight:800}
.ju-caja p{margin:0;font-weight:400;color:#d5d3ca;white-space:pre-line}
.ju-caja label{display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:44px}
.ju-caja input[type=range]{width:55%;height:44px;accent-color:var(--vivo);touch-action:pan-x}
.ju-seguir{background:var(--vivo);border-color:#ffe0ae;color:var(--tinta);min-height:48px;font-weight:800}
.ju-boton:focus-visible,.ju-caja input:focus-visible{outline:3px solid #ffe0ae;outline-offset:2px}
`;

const AYUDA_ORDENADOR = 'W A S D: andar. Doble toque en W: correr.\nRatón: mirar. Espacio: saltar. Mayúsculas: agacharse.\nV: cambiar de cámara. M: mapa. Esc: pausa.\nClic izquierdo: romper. Clic derecho: poner. 1 a 8 o rueda: elegir bloque.';
const VIVIR_ORDENADOR = '\nF: usar (comer, beber, cambiar, encender). E: fabricar.\nEn el agua, Espacio sube y Mayúsculas bucea.';
const VIVIR_TACTIL = '\nInteractuar, Comer, Beber y Encender salen solos cuando se pueden usar.\nEn el agua, Saltar sube y Agachar bucea.';
const AYUDA_TACTIL = 'Pulgar izquierdo: andar. Para correr, su botón o doble toque y adelante.\nArrastra en el resto de la pantalla para mirar.\nEl botón grande golpea y rompe lo que señala la cruz; sin soltar, sigue solo.\nPoner sale cuando llevas un bloque en la mano.';

export class Interfaz {
  readonly raiz: HTMLElement;
  private readonly estilo: HTMLStyleElement;
  private readonly arriba: HTMLElement;
  private readonly mira: HTMLElement;
  private readonly menu: HTMLElement;
  private readonly titulo: HTMLElement;
  private readonly ayuda: HTMLElement;
  private readonly seguir: HTMLButtonElement;
  private readonly girar: HTMLElement;
  private readonly pausa: HTMLElement;
  private readonly ajustes: HTMLElement;

  /** La cámara puede haber cambiado con una tecla. */
  readonly alDia: () => void;
  private readonly vivir: boolean;

  /** bolsa, mapa: sin ellos no hay botón. */
  constructor(padre: HTMLElement, ajustes: Ajustes, hace: { bolsa?(): void; mapa?(): void; pruebas?(): void; salir?(): void; seguir(): void; pausa(): void; ajustes(): void; vista(): void; cambio(): void; enVertical(): void }) {
    this.vivir = !!hace.bolsa;
    this.estilo = document.createElement('style');
    this.estilo.textContent = ESTILO;
    document.head.append(this.estilo);
    this.raiz = nodo(padre, 'div', 'ju');
    this.mira = nodo(this.raiz, 'div', 'ju-mira');
    this.arriba = nodo(this.raiz, 'div', 'ju-arriba');
    const arriba = (cual: Icono, nombre: string, f: () => void) => {
      const b = boton(this.arriba, '', '');
      b.append(icono(cual));
      b.setAttribute('aria-label', nombre);
      b.addEventListener('click', f);
    };
    if (hace.mapa) arriba('mapa', 'Mapa', hace.mapa);
    arriba('pausa', 'Pausa', hace.pausa);
    arriba('ajustes', 'Ajustes', hace.ajustes);

    this.menu = nodo(this.raiz, 'div', 'ju-panel');
    this.pausa = nodo(this.menu, 'div', 'ju-caja');
    this.titulo = nodo(this.pausa, 'h2', '', 'Pixel Life');
    this.seguir = boton(this.pausa, 'ju-seguir', 'Jugar');
    this.seguir.addEventListener('click', hace.seguir);
    boton(this.pausa, '', 'Ajustes').addEventListener('click', hace.ajustes);
    if (hace.pruebas) boton(this.pausa, '', 'Pruebas').addEventListener('click', hace.pruebas);
    if (hace.salir) boton(this.pausa, '', 'Salir al inicio').addEventListener('click', hace.salir);

    const caja = this.ajustes = nodo(this.menu, 'div', 'ju-caja');
    nodo(caja, 'h2', '', 'Ajustes');
    const sens = nodo(nodo(caja, 'label', '', 'Sensibilidad al mirar'), 'input', '');
    Object.assign(sens, { type: 'range', min: '0.3', max: '3', step: '0.1', value: String(ajustes.sensibilidad) });
    sens.addEventListener('input', () => { ajustes.sensibilidad = Number(sens.value); hace.cambio(); });
    const tercera = nodo(nodo(caja, 'label', '', 'Verte desde fuera'), 'input', '');
    Object.assign(tercera, { type: 'checkbox', checked: ajustes.tercera });
    tercera.addEventListener('change', hace.vista);
    this.alDia = () => { tercera.checked = ajustes.tercera; };
    boton(caja, 'ju-seguir', 'Seguir').addEventListener('click', hace.seguir);
    this.ayuda = nodo(caja, 'p', '');

    this.girar = nodo(this.raiz, 'div', 'ju-panel');
    const aviso = nodo(this.girar, 'div', 'ju-caja');
    nodo(aviso, 'h2', '', 'Gira el móvil para jugar');
    nodo(aviso, 'p', '', 'Si la pantalla no gira, quita el bloqueo de giro del móvil.');
    boton(aviso, '', 'Jugar en vertical').addEventListener('click', hace.enVertical);
  }

  /** controles: se ven, aunque un panel los tape. */
  mostrar(jugando: boolean, controles: boolean, tactil: boolean, vertical: boolean, panel: string | null): void {
    this.menu.hidden = jugando || vertical || (panel !== null && panel !== 'ajustes');
    this.pausa.hidden = panel === 'ajustes';
    this.ajustes.hidden = panel !== 'ajustes';
    this.girar.hidden = !vertical;
    this.mira.hidden = !jugando;
    this.arriba.hidden = !controles || !tactil;
    this.ayuda.textContent = tactil ? AYUDA_TACTIL + (this.vivir ? VIVIR_TACTIL : '') : AYUDA_ORDENADOR + (this.vivir ? VIVIR_ORDENADOR : '');
    if (jugando) {
      this.titulo.textContent = 'Pausa';
      this.seguir.textContent = 'Seguir';
    }
  }

  destruir(): void { this.raiz.remove(); this.estilo.remove(); }
}
