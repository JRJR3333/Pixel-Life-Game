// Mira, botones de arriba, pausa y aviso de girar el móvil. Solo toca la página cuando algo cambia.
import type { Ajustes } from './ajustes.ts';
import { boton, nodo } from './tactil.ts';

const ESTILO = `
.ju{position:absolute;inset:0;overflow:hidden;color:#fff;font:600 14px/1.3 system-ui,sans-serif;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none;pointer-events:none}
.ju *{box-sizing:border-box;touch-action:none;-webkit-tap-highlight-color:transparent}
.ju [hidden]{display:none!important}
.ju-mira{position:absolute;left:50%;top:50%;width:20px;height:20px;transform:translate(-50%,-50%);background:linear-gradient(#fff,#fff) center/2px 18px no-repeat,linear-gradient(#fff,#fff) center/18px 2px no-repeat,linear-gradient(#0009,#0009) center/4px 100% no-repeat,linear-gradient(#0009,#0009) center/100% 4px no-repeat}
.ju-boton{pointer-events:auto;color:#fff;font:inherit;background:rgba(20,24,28,.5);border:1.5px solid rgba(255,255,255,.55);border-radius:12px;padding:0 14px;min-height:44px;cursor:pointer}
.ju-pulsado{background:rgba(255,255,255,.75)!important;color:#1b2126}
.ju-arriba{position:absolute;top:calc(12px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));display:flex;align-items:flex-start;gap:8px}
.ju-mapa{position:absolute;left:calc(12px + env(safe-area-inset-left));bottom:calc(12px + env(safe-area-inset-bottom));padding:0;overflow:hidden}
.ju-mapa canvas,.ju-mundo canvas{display:block;width:100%;height:100%;image-rendering:pixelated}
.ju-flecha{position:absolute;left:50%;top:50%;width:12px;height:16px;margin:-8px -6px;background:#1b2126;clip-path:polygon(50% 0,100% 100%,50% 78%,0 100%)}
.ju-flecha::after{content:'';position:absolute;inset:3px 2.5px 3px;background:#fff;clip-path:inherit}
.ju-caja.ju-caja-mapa{width:auto;max-width:96%;padding:12px;display:flex;flex-wrap:wrap;justify-content:center;gap:16px}
.ju-mundo{position:relative;width:min(86vh,86vw,560px);aspect-ratio:1;background:#0d1114}
.ju-borde{position:absolute;color:#fff;font-size:12px;line-height:1;text-shadow:0 0 3px #000,0 0 3px #000}
.ju-borde-n{top:3px;left:calc(50% - 6px)}.ju-borde-s{bottom:3px;left:calc(50% - 6px)}.ju-borde-o{left:3px;top:calc(50% - 6px)}.ju-borde-e{right:3px;top:calc(50% - 6px)}
.ju-mapa-textos{width:200px;display:flex;flex-direction:column;gap:12px}
.ju-caja input[type=checkbox]{width:24px;height:24px;accent-color:#7fc08f}
.ju-tactil{position:absolute;inset:0}
.ju-zona-mirar,.ju-zona-andar{position:absolute;pointer-events:auto}
.ju-zona-mirar{inset:0}
.ju-zona-andar{left:0;bottom:0;width:42%;height:75%}
.ju-base{position:absolute;left:calc(128px + env(safe-area-inset-left));bottom:calc(12px + env(safe-area-inset-bottom));border-radius:50%;border:1.5px solid rgba(255,255,255,.55);background:rgba(20,24,28,.3)}
.ju-palanca{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px;border-radius:50%;background:rgba(255,255,255,.65)}
.ju-saltar,.ju-agachar,.ju-romper,.ju-poner,.ju-usar{position:absolute;border-radius:50%;padding:0}
.ju-saltar{width:84px;height:84px;right:calc(28px + env(safe-area-inset-right));bottom:calc(36px + env(safe-area-inset-bottom))}
.ju-agachar{width:68px;height:68px;font-size:13px;right:calc(128px + env(safe-area-inset-right));bottom:calc(24px + env(safe-area-inset-bottom))}
.ju-romper,.ju-poner{width:76px;height:76px}
.ju-romper{right:calc(28px + env(safe-area-inset-right));bottom:calc(130px + env(safe-area-inset-bottom))}
.ju-poner{right:calc(116px + env(safe-area-inset-right));bottom:calc(102px + env(safe-area-inset-bottom))}
.ju-usar{width:64px;height:64px;min-height:0;font-size:13px;right:calc(34px + env(safe-area-inset-right));bottom:calc(212px + env(safe-area-inset-bottom))}
.ju-barra{position:absolute;left:50%;bottom:calc(8px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:2px}
.ju-boton.ju-hueco{position:relative;width:40px;height:44px;min-height:0;padding:0;border-width:2px;border-radius:6px;border-color:rgba(255,255,255,.3)}
.ju-boton.ju-elegido{border-color:#fff;background:rgba(20,24,28,.75)}
.ju-bloque{position:absolute;inset:7px 7px 11px;border-radius:2px;box-shadow:inset 0 -5px rgba(0,0,0,.22)}
.ju-bloque.ju-con-icono{inset:5px 5px 9px;box-shadow:none;display:grid;place-items:center}
.ju-con-icono>*{width:100%;height:100%;object-fit:contain;image-rendering:pixelated}
.ju-cantidad{position:absolute;right:3px;bottom:1px;font-size:12px;text-shadow:0 0 2px #000,0 0 2px #000,0 1px 2px #000}
.ju-barra-aviso{position:absolute;left:50%;bottom:52px;transform:translateX(-50%);margin:0;padding:6px 12px;border-radius:8px;background:rgba(20,24,28,.75);white-space:nowrap}
/* Con dedos, los huecos llenan lo que queda entre el joystick y Agachar. */
.ju-con-dedos .ju-barra{left:calc(240px + env(safe-area-inset-left));right:calc(204px + env(safe-area-inset-right));transform:none;justify-content:center}
.ju-con-dedos .ju-boton.ju-hueco{flex:0 1 40px;width:auto;min-width:0}
/* Móvil pequeño en horizontal: no caben abajo. */
@media(max-width:740px) and (min-aspect-ratio:1){.ju-con-dedos .ju-barra{left:84px;right:180px;top:calc(12px + env(safe-area-inset-top));bottom:auto}.ju-con-dedos .ju-barra-aviso{top:52px;bottom:auto}.ju-con-dedos.ju-con-bolsa .ju-barra{right:262px}}
/* En vertical, el joystick va encima del mapa y los huecos, encima de todo. */
@media(max-aspect-ratio:1){.ju-con-dedos .ju-base{left:calc(12px + env(safe-area-inset-left));bottom:calc(128px + env(safe-area-inset-bottom))}.ju-con-dedos .ju-barra{left:8px;right:8px;bottom:calc(244px + env(safe-area-inset-bottom))}.ju-usar{bottom:calc(300px + env(safe-area-inset-bottom))}}
.ju-panel{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(12,16,20,.6);pointer-events:auto}
.ju-caja{width:min(400px,92%);max-height:94%;overflow:auto;padding:20px;border-radius:16px;background:#1b2126;display:grid;gap:12px;touch-action:pan-y}
.ju-caja h2{margin:0;font-size:20px}
.ju-caja p{margin:0;font-weight:400;color:#c3ccd3;white-space:pre-line}
.ju-caja label{display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:44px}
.ju-caja input[type=range]{width:55%;height:44px;accent-color:#7fc08f;touch-action:pan-x}
.ju-seguir{background:#3f7d53;border-color:#3f7d53;min-height:48px}
.ju-boton:focus-visible,.ju-caja input:focus-visible{outline:3px solid #9fd8ae;outline-offset:2px}
`;

const AYUDA_ORDENADOR = 'W A S D: andar. Doble toque en W: correr.\nRatón: mirar. Espacio: saltar. Mayúsculas: agacharse.\nV: cambiar de cámara. M: mapa. Esc: pausa.\nClic izquierdo: romper. Clic derecho: poner. 1 a 9 o rueda: elegir bloque.';
const VIVIR_ORDENADOR = '\nF: usar (comer, beber, cambiar, encender). E: fabricar.\nEn el agua, Espacio sube y Mayúsculas bucea.';
const VIVIR_TACTIL = '\nUsar sale cuando puedes comer, beber, cambiar o encender.\nEn el agua, Saltar sube y Agachar bucea.';
const AYUDA_TACTIL = 'Pulgar izquierdo: andar. Doble toque y adelante: correr.\nArrastra en el resto de la pantalla para mirar.\nRomper y Poner: apunta con la cruz. Sin soltar, siguen solos.';

export class Interfaz {
  readonly raiz: HTMLElement;
  private readonly estilo: HTMLStyleElement;
  private readonly arriba: HTMLElement;
  private readonly botones: HTMLButtonElement[];
  private readonly mira: HTMLElement;
  private readonly menu: HTMLElement;
  private readonly titulo: HTMLElement;
  private readonly ayuda: HTMLElement;
  private readonly seguir: HTMLButtonElement;
  private readonly girar: HTMLElement;

  private readonly vivir: boolean;

  /** bolsa: abre el panel de fabricar; sin ella no hay botón. */
  constructor(padre: HTMLElement, ajustes: Ajustes, hace: { bolsa?(): void; pruebas?(): void; seguir(): void; pausa(): void; vista(): void; cambio(): void; enVertical(): void }) {
    this.vivir = !!hace.bolsa;
    this.estilo = document.createElement('style');
    this.estilo.textContent = ESTILO;
    document.head.append(this.estilo);
    this.raiz = nodo(padre, 'div', 'ju');
    this.mira = nodo(this.raiz, 'div', 'ju-mira');
    this.arriba = nodo(this.raiz, 'div', 'ju-arriba');
    this.botones = [boton(this.arriba, '', 'Vista'), boton(this.arriba, '', 'Pausa')];
    if (hace.bolsa) {
      this.raiz.classList.add('ju-con-bolsa');
      const b = boton(this.arriba, '', 'Fabricar');
      this.arriba.prepend(b);
      this.botones.push(b);
      b.addEventListener('click', hace.bolsa);
    }
    this.botones[0].addEventListener('click', hace.vista);
    this.botones[1].addEventListener('click', hace.pausa);

    this.menu = nodo(this.raiz, 'div', 'ju-panel');
    const caja = nodo(this.menu, 'div', 'ju-caja');
    this.titulo = nodo(caja, 'h2', '', 'Pixel Life Game');
    this.seguir = boton(caja, 'ju-seguir', 'Jugar');
    this.seguir.addEventListener('click', hace.seguir);
    if (hace.pruebas) boton(caja, '', 'Pruebas').addEventListener('click', hace.pruebas);
    this.ayuda = nodo(caja, 'p', '');
    const sens = nodo(nodo(caja, 'label', '', 'Sensibilidad al mirar'), 'input', '');
    Object.assign(sens, { type: 'range', min: '0.3', max: '3', step: '0.1', value: String(ajustes.sensibilidad) });
    sens.addEventListener('input', () => { ajustes.sensibilidad = Number(sens.value); hace.cambio(); });

    this.girar = nodo(this.raiz, 'div', 'ju-panel');
    const aviso = nodo(this.girar, 'div', 'ju-caja');
    nodo(aviso, 'h2', '', 'Gira el móvil para jugar');
    nodo(aviso, 'p', '', 'Si la pantalla no gira, quita el bloqueo de giro del móvil.');
    boton(aviso, '', 'Jugar en vertical').addEventListener('click', hace.enVertical);
  }

  mostrar(jugando: boolean, tactil: boolean, vertical: boolean, otroPanel: boolean): void {
    this.menu.hidden = jugando || vertical || otroPanel;
    this.girar.hidden = !vertical;
    this.mira.hidden = !jugando;
    this.arriba.hidden = !jugando;
    for (const b of this.botones) b.hidden = !tactil;
    this.ayuda.textContent = tactil ? AYUDA_TACTIL + (this.vivir ? VIVIR_TACTIL : '') : AYUDA_ORDENADOR + (this.vivir ? VIVIR_ORDENADOR : '');
    if (jugando) {
      this.titulo.textContent = 'Pausa';
      this.seguir.textContent = 'Seguir';
    }
  }

  destruir(): void { this.raiz.remove(); this.estilo.remove(); }
}
