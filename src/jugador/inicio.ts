// Lo que hay antes de jugar: la animación de entrada, el inicio, la lista de mundos, crear uno y los ajustes.
// Se dibuja siempre en una hoja de 844 × 390 puntos que se agranda o encoge entera: nada cambia de sitio.
import { MODOS, type Inicio, type Modo, type Mundo, type OpcionesInicio } from '../comun/puerta.ts';
import { cargarAjustes, guardarAjustes } from './ajustes.ts';
import { emblema, puestoDeEra } from './iconos.ts';
import { DURA, finDeEra, Maqueta } from './maqueta.ts';
import { ESTILO_LETRAS, PIELES, vestir } from './pieles.ts';
import { nodo } from './tactil.ts';

const HOJA = { ancho: 844, alto: 390 };
const TITULO = 1.5; // s que se ve el título solo al acabar la entrada
const LENTO = 90; // ms entre dos dibujos cuando solo se mueve la hoguera
const MODO: Record<Modo, { nombre: string; dice: string }> = {
  supervivencia: { nombre: 'Supervivencia', dice: 'Con vida, hambre, sed y frío.' },
  creativo: { nombre: 'Creativo', dice: 'Todos los bloques, sin daño y volando.' },
};

const ESTILO = `${ESTILO_LETRAS}
.in{position:absolute;inset:0;overflow:hidden;pointer-events:auto;touch-action:none;background:linear-gradient(#7f86b8,#e8b7a0);font:18px/1.2 var(--texto);color:var(--tinta);user-select:none;-webkit-user-select:none}
.in *{box-sizing:border-box;min-width:0}.in [hidden]{display:none!important}
.in>canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;transition:opacity .35s}
.in-velo{position:absolute;inset:0;background:var(--velo)}
.in-borde{position:absolute;inset:0;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
.in-caja{position:relative;width:100%;height:100%}
.in-hoja{position:absolute;left:50%;top:50%;width:${HOJA.ancho}px;height:${HOJA.alto}px;margin:-${HOJA.alto / 2}px -${HOJA.ancho / 2}px}
.in h1{margin:0;font:var(--peso,400) var(--gran)/.9 var(--titulo);color:var(--color);text-shadow:var(--sombraT)}
.in h2{margin:0;font:var(--peso,400) 30px/1 var(--titulo);text-shadow:var(--relP)}
.in p{margin:0}
.in-entrada{position:absolute;left:0;right:0;top:12%;text-align:center;animation:in-sale .6s cubic-bezier(.2,1.6,.4,1) both}
.in-entrada h1{font-size:min(20vh,15vw)}
@keyframes in-sale{from{opacity:0;transform:translateY(-40px) scale(.7)}}
.in-saltar{position:absolute;right:calc(20px + env(safe-area-inset-right));bottom:calc(16px + env(safe-area-inset-bottom));color:#fff;text-shadow:0 1px 3px #000a}
.in-b{position:relative;display:flex;align-items:center;justify-content:center;gap:12px;width:100%;height:46px;padding:0 12px;border:0;cursor:pointer;touch-action:manipulation;font:var(--peso,400) 18px/1 var(--titulo);color:var(--tintaB);background:var(--texB) 0 0/144px;image-rendering:pixelated;box-shadow:var(--canto);clip-path:var(--forma);border-radius:var(--radio);text-shadow:var(--rel);white-space:nowrap}
.in-b.in-si{background-image:var(--texA);color:var(--tintaA);text-shadow:var(--relA,none)}
.in-b:active{filter:brightness(1.15)}.in-b:disabled{opacity:.45;cursor:default}
.in-b:focus-visible,.in input:focus-visible,.in-mundo:focus-visible{outline:3px solid #fff;outline-offset:-5px}
.in-panel{position:absolute;left:160px;top:22px;width:524px;height:346px;padding:22px 28px;background:var(--texP) 0 0/144px;image-rendering:pixelated;box-shadow:var(--cantoP);clip-path:var(--formaP);border-radius:var(--radio);display:flex;flex-direction:column;gap:12px}
.in-panel.in-ancho{width:656px}
.in-cabeza{display:flex;align-items:center;gap:12px;height:36px;flex:none}.in-cabeza canvas{width:34px;height:34px}.in-cabeza .in-adorno{width:150px;height:48px;object-fit:contain;object-position:right;margin-left:auto;opacity:.85;image-rendering:pixelated}
.in-fila{display:flex;gap:12px;align-items:center}
.in-campo{flex:1;display:block;font-size:15px}
.in-campo input[type=text]{display:block;width:100%;height:44px;margin-top:5px;padding:0 12px;border:0;border-radius:var(--radio);background:var(--hueco);color:var(--tintaH);font:18px/1 var(--texto);box-shadow:inset 0 3px 0 #0004;user-select:text;-webkit-user-select:text}
.in-campo input::placeholder{color:inherit;opacity:.7}
.in-lista{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;display:grid;gap:8px;align-content:start}
.in-mundo{display:flex;align-items:center;gap:14px;width:100%;height:62px;padding:0 12px;border:0;text-align:left;cursor:pointer;touch-action:pan-y;background:var(--hueco);color:var(--tintaH);font:18px/1.2 var(--texto);border-radius:var(--radio);box-shadow:inset 0 3px 0 #0004}
.in-mundo[aria-pressed=true]{box-shadow:inset 0 0 0 4px var(--acento)}
.in-mundo canvas{flex:none;width:40px;height:40px}.in-mundo img{flex:none;width:72px;height:46px;object-fit:cover}
.in-mundo div{flex:1}.in-mundo b{display:block;font-weight:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.in-mundo small{font-size:14px;opacity:.9}
.in-hacer{flex:none;width:176px;display:grid;gap:6px;align-content:start}
.in-hacer .in-b{height:38px;font-size:16px}.in-hacer .in-b:first-child{height:52px;font-size:22px}
.in input[type=range]{flex:1;height:44px;accent-color:var(--acento);touch-action:pan-x}
.in input[type=checkbox]{appearance:none;-webkit-appearance:none;flex:none;width:56px;height:30px;margin:0;border-radius:var(--radio);background:linear-gradient(var(--tintaH),var(--tintaH)) 4px 50%/22px 22px no-repeat var(--hueco)}.in input[type=checkbox]:checked{background-color:var(--acento);background-position:30px 50%}
.in-dice{min-height:20px;font-size:16px}
.in-abre{position:absolute;left:0;right:0;bottom:calc(8% + env(safe-area-inset-bottom));text-align:center;color:#fff;font-size:22px;text-shadow:0 2px 3px #000a}
.in-tubo{width:min(360px,60%);height:16px;margin:10px auto 0;padding:3px;background:#0009;box-shadow:0 0 0 2px var(--filo);border-radius:var(--radio)}.in-tubo i{display:block;height:100%;background:var(--acento)}
.in-girar{position:absolute;left:24px;right:24px;bottom:12%;text-align:center;color:#fff;font-size:22px;text-shadow:0 2px 3px #000a}
@media(prefers-reduced-motion:reduce){.in-entrada{animation:none}}
`;

type Pantalla = 'entrada' | 'inicio' | 'mundos' | 'crear' | 'ajustes' | 'abriendo';

/** «hoy», «ayer» o «hace 12 días». */
export function haceCuanto(cuando: number, ahora: number): string {
  const dia = (t: number) => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
  const dias = dia(ahora) - dia(cuando);
  return dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : dias < 60 ? `hace ${dias} días` : `hace ${Math.round(dias / 30)} meses`;
}

export function crearInicio({ raiz, mundos }: OpcionesInicio): Inicio {
  const estilo = document.createElement('style');
  estilo.textContent = ESTILO;
  document.head.append(estilo);
  const capa = nodo(raiz, 'div', 'in');
  capa.hidden = true;
  const maqueta = new Maqueta(capa), velo = nodo(capa, 'div', 'in-velo');
  const caja = nodo(nodo(capa, 'div', 'in-borde'), 'div', 'in-caja'), hoja = nodo(caja, 'div', 'in-hoja'), suelto = nodo(capa, 'div', '');
  const fotos: string[] = []; // direcciones que hay que soltar
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');

  let lista: Mundo[] = [], elegido = '', era = 0, pantalla: Pantalla = 'entrada', visto = false;
  let t = 0, hasta = 0, lado = 0, anterior = 0, pintado = 0, imagen = 0;
  let datos: { nombre: string; semilla: string; modo: Modo } = { nombre: '', semilla: '', modo: 'supervivencia' };

  const boton = (padre: HTMLElement, texto: string, hacer: () => void, si = false): HTMLButtonElement => {
    const b = nodo(padre, 'button', `in-b${si ? ' in-si' : ''}`, texto);
    b.type = 'button';
    b.addEventListener('click', hacer);
    return b;
  };
  const sitio = (el: HTMLElement, left: number, top: number, width: number, height: number, letra: number) => {
    Object.assign(el.style, { position: 'absolute', left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px`, fontSize: `${letra}px` });
  };
  const campo = (padre: HTMLElement, nombre: string, valor: string, ayuda: string, cambia: (v: string) => void): HTMLInputElement => {
    const i = nodo(nodo(padre, 'label', 'in-campo', nombre), 'input', '');
    Object.assign(i, { type: 'text', value: valor, placeholder: ayuda, maxLength: 40, autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' });
    i.addEventListener('input', () => cambia(i.value));
    i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') i.blur(); });
    return i;
  };
  const panel = (titulo: string, ancho = false): HTMLElement => {
    sitio(boton(hoja, 'Volver', () => ir('inicio')), 28, 22, 112, 46, 18);
    const p = nodo(hoja, 'section', `in-panel${ancho ? ' in-ancho' : ''}`), cabeza = nodo(p, 'div', 'in-cabeza');
    cabeza.append(emblema(era));
    nodo(cabeza, 'h2', '', titulo);
    const adorno = PIELES[era].adorno;
    if (adorno) { adorno.className = 'in-adorno'; cabeza.append(adorno); }
    return p;
  };
  const decir = (p: HTMLElement): ((texto: string) => void) => {
    const d = nodo(p, 'p', 'in-dice');
    d.setAttribute('role', 'status');
    return (texto) => { d.textContent = texto; };
  };
  const texto = (error: unknown): string => (error instanceof Error ? error.message : String(error));

  const pantallas: Record<Exclude<Pantalla, 'entrada' | 'abriendo'>, () => void> = {
    inicio() {
      const arriba = nodo(hoja, 'div', 'in-fila');
      Object.assign(arriba.style, { position: 'absolute', left: '46px', top: '34px', gap: '18px' });
      const dibujo = emblema(era);
      Object.assign(dibujo.style, { width: '84px', height: '84px' });
      arriba.append(dibujo);
      const titulo = nodo(arriba, 'h1', '');
      titulo.append('Pixel', document.createElement('br'), 'Life');
      const ultimo = lista.find((m) => !m.ajeno);
      sitio(boton(hoja, 'Jugar', () => { if (ultimo) void abrir(ultimo); else ir('crear'); }, true), 46, 206, 400, 62, 28);
      sitio(boton(hoja, 'Mundos', () => ir('mundos')), 46, 280, 112, 50, 18);
      sitio(boton(hoja, 'Crear mundo', () => ir('crear')), 168, 280, 156, 50, 18);
      sitio(boton(hoja, 'Ajustes', () => ir('ajustes')), 334, 280, 112, 50, 18);
      if (!ultimo) return;
      const pie = nodo(hoja, 'p', '', `Último mundo: ${ultimo.nombre}`);
      sitio(pie, 46, 346, 400, 22, 16);
      Object.assign(pie.style, { color: '#fff', textShadow: '0 1px 3px #000', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
    },

    mundos() {
      const p = panel('Mundos', true), fila = nodo(p, 'div', 'in-fila');
      Object.assign(fila.style, { flex: '1', minHeight: '0', alignItems: 'stretch', gap: '18px' });
      const izquierda = nodo(fila, 'div', ''), mios = nodo(izquierda, 'div', 'in-lista');
      Object.assign(izquierda.style, { flex: '1', display: 'flex', flexDirection: 'column', gap: '8px' });
      if (!lista.length) nodo(mios, 'p', '', 'Aún no tienes ningún mundo.');
      for (const m of lista) {
        const b = nodo(mios, 'button', 'in-mundo');
        b.type = 'button';
        b.setAttribute('aria-pressed', String(m.id === elegido));
        b.append(emblema(Math.max(0, puestoDeEra(m.era))));
        const dice = nodo(b, 'div', '');
        nodo(dice, 'b', '', m.nombre);
        nodo(dice, 'small', '', m.ajeno ? 'De otra versión: no se puede abrir' : `${MODO[m.modo].nombre}, ${haceCuanto(m.visto || m.creado, Date.now())}`);
        if (m.foto) {
          const f = nodo(b, 'img', '');
          f.alt = '';
          fotos.push(f.src = URL.createObjectURL(m.foto));
        }
        b.addEventListener('click', () => { elegido = m.id; const y = mios.scrollTop; ir('mundos'); hoja.querySelector('.in-lista')!.scrollTop = y; });
      }
      const abajo = nodo(izquierda, 'div', 'in-fila');
      boton(abajo, 'Crear mundo', () => ir('crear')).style.fontSize = '17px';
      const archivo = nodo(abajo, 'input', '');
      Object.assign(archivo, { type: 'file', hidden: true });
      archivo.addEventListener('change', () => { const a = archivo.files?.[0]; if (a) void cambiar(async () => { elegido = (await mundos.meter(a)).id; }); });
      boton(abajo, 'Traer copia', () => archivo.click()).style.fontSize = '17px';

      const hacer = nodo(fila, 'div', 'in-hacer'), m = lista.find((x) => x.id === elegido);
      const acciones: [string, () => void][] = m ? [
        ['Jugar', () => void abrir(m)],
        ['Cambiar nombre', () => preguntar(hacer, 'Nombre nuevo', m.nombre, 'Cambiar', (v) => mundos.renombrar(m.id, v))],
        ['Duplicar', () => void cambiar(async () => { elegido = (await mundos.duplicar(m.id)).id; })],
        ['Guardar copia', () => void cambiar(async () => { await descargar(await mundos.sacar(m.id), m.nombre); })],
        ['Borrar', () => preguntar(hacer, `¿Borrar «${m.nombre}» para siempre? Si dudas, guarda antes una copia.`, null, 'Sí, borrar', async () => { await mundos.borrar(m.id); elegido = ''; })],
      ] : [];
      acciones.forEach(([nombre, f], i) => { boton(hacer, nombre, f, !i).disabled = !i && !!m?.ajeno; });
    },

    crear() {
      const p = panel('Crear mundo'), fila = nodo(p, 'div', 'in-fila');
      campo(fila, 'Nombre', datos.nombre, 'Mundo nuevo', (v) => { datos.nombre = v; });
      campo(fila, 'Semilla', datos.semilla, 'Al azar', (v) => { datos.semilla = v; });
      nodo(p, 'p', '', 'Modo').style.cssText = 'font-size:15px;margin-bottom:-7px';
      const modos = nodo(p, 'div', 'in-fila'), dice = nodo(p, 'p', 'in-dice', MODO[datos.modo].dice);
      const botones = MODOS.map((modo) => boton(modos, MODO[modo].nombre, () => {
        datos.modo = modo;
        dice.textContent = MODO[modo].dice;
        pintarModo();
      }));
      const pintarModo = () => botones.forEach((b, i) => {
        b.classList.toggle('in-si', MODOS[i] === datos.modo);
        b.setAttribute('aria-pressed', String(MODOS[i] === datos.modo));
      });
      pintarModo();
      const crear = boton(p, 'Crear y jugar', async () => {
        crear.disabled = true;
        try {
          const m = await mundos.crear({ ...datos, nombre: datos.nombre.trim(), semilla: datos.semilla.trim() });
          datos = { nombre: '', semilla: '', modo: 'supervivencia' };
          lista = [m, ...lista];
          await abrir(m);
        } catch (error) { crear.disabled = false; dice.textContent = texto(error); }
      }, true);
      Object.assign(crear.style, { height: '54px', fontSize: '22px', marginTop: 'auto' });
    },

    ajustes() {
      const p = panel('Ajustes'), a = cargarAjustes();
      const sens = nodo(nodo(p, 'label', 'in-fila', 'Sensibilidad al mirar'), 'input', '');
      Object.assign(sens, { type: 'range', min: '0.3', max: '3', step: '0.1', value: String(a.sensibilidad) });
      sens.addEventListener('input', () => { a.sensibilidad = Number(sens.value); guardarAjustes(a); });
      for (const [nombre, clave] of [['Verte desde fuera', 'tercera'], ['Ver el mapa entero, también lo que no has descubierto', 'mapaEntero']] as const) {
        const l = nodo(p, 'label', 'in-fila', nombre), c = nodo(l, 'input', '');
        Object.assign(l.style, { justifyContent: 'space-between', minHeight: '44px' });
        Object.assign(c, { type: 'checkbox', checked: a[clave] });
        c.addEventListener('change', () => { a[clave] = c.checked; guardarAjustes(a); });
      }
    },
  };

  /** Cambia los botones de la derecha por una pregunta. valor: null si no hay nada que escribir. */
  function preguntar(donde: HTMLElement, pregunta: string, valor: string | null, si: string, hacer: (v: string) => Promise<void>): void {
    donde.replaceChildren();
    let v = valor ?? '';
    if (valor === null) nodo(donde, 'p', '', pregunta).style.cssText = 'overflow-wrap:anywhere;max-height:150px;overflow:hidden';
    else campo(donde, pregunta, valor, '', (x) => { v = x; }).focus();
    const dos = nodo(donde, 'div', '');
    dos.style.cssText = 'display:grid;gap:6px';
    boton(dos, 'No, volver', () => ir('mundos')).style.cssText = 'height:44px;font-size:17px';
    boton(dos, si, () => void cambiar(() => hacer(v.trim())), valor !== null).style.cssText = 'height:44px;font-size:17px';
  }

  /** Hace algo con los mundos y vuelve a enseñar la lista, con el fallo si lo hay. */
  async function cambiar(hacer: () => Promise<void>): Promise<void> {
    let fallo = '';
    try { await hacer(); } catch (error) { fallo = texto(error); }
    await leer();
    ir('mundos');
    if (fallo) decir(hoja.querySelector<HTMLElement>('.in-panel')!)(fallo);
  }

  async function leer(): Promise<void> {
    lista = await mundos.lista();
    if (!lista.some((m) => m.id === elegido)) elegido = lista[0]?.id ?? '';
    era = Math.max(0, puestoDeEra(lista.find((m) => !m.ajeno)?.era ?? ''));
    vestir(capa, era);
  }

  async function abrir(m: Mundo): Promise<void> {
    vestir(capa, era = Math.max(0, puestoDeEra(m.era)));
    ir('abriendo');
    const caja = nodo(suelto, 'div', 'in-abre'), dice = nodo(caja, 'p', '', `Preparando ${m.nombre}`), barra = nodo(nodo(caja, 'div', 'in-tubo'), 'i', '');
    barra.style.width = '0';
    try {
      await mundos.abrir(m.id, (parte) => {
        // La maqueta se construye lo mismo que va cargado el mundo de verdad.
        hasta = finDeEra(era) * Math.min(1, parte);
        barra.style.width = `${Math.round(parte * 100)}%`;
      });
      ocultar();
    } catch (error) {
      dice.textContent = texto(error);
      barra.parentElement!.remove();
      const b = boton(caja, 'Volver', () => void mostrar());
      Object.assign(b.style, { width: '160px', margin: '12px auto 0' });
    }
  }

  function ir(a: Pantalla): void {
    pantalla = a;
    hoja.replaceChildren(); suelto.replaceChildren();
    for (const f of fotos.splice(0)) URL.revokeObjectURL(f);
    velo.hidden = a === 'entrada' || a === 'abriendo';
    if (a === 'entrada') {
      t = 0; lado = 0; hasta = DURA + TITULO;
      nodo(suelto, 'p', 'in-saltar', 'Toca para saltar');
    } else if (a === 'abriendo') { t = 0; hasta = 0; lado = 0; } else {
      t = hasta = finDeEra(era); lado = 1;
      pantallas[a]();
    }
    medir();
  }

  function medir(): void {
    const w = capa.clientWidth, h = capa.clientHeight, tumbado = w >= h || pantalla === 'entrada' || pantalla === 'abriendo';
    if (!w || !h) return;
    hoja.style.transform = `scale(${Math.min(caja.clientWidth / HOJA.ancho, caja.clientHeight / HOJA.alto, 1.8)})`;
    hoja.hidden = !tumbado;
    velo.hidden = !tumbado || pantalla === 'entrada' || pantalla === 'abriendo';
    suelto.querySelector('.in-girar')?.remove();
    if (!tumbado) nodo(suelto, 'p', 'in-girar', 'Gira el móvil para jugar');
    maqueta.medir(w, h);
    pintado = 0;
  }

  const cadaImagen = (ahora: number): void => {
    imagen = requestAnimationFrame(cadaImagen);
    const dt = Math.min(0.05, (ahora - anterior) / 1000);
    anterior = ahora;
    const quedaba = t < hasta;
    if (quedaba) t = Math.min(hasta, t + dt * (pantalla === 'abriendo' ? 2 : 1));
    if (pantalla === 'entrada') {
      if (t >= DURA && !suelto.querySelector('.in-entrada')) nodo(nodo(suelto, 'div', 'in-entrada'), 'h1', '', 'Pixel Life');
      if (t >= hasta) pasar();
    }
    if (!quedaba && ahora - pintado < LENTO) return;
    pintado = ahora;
    maqueta.pintar(t, ahora / 1000, caja.clientWidth >= caja.clientHeight ? lado : 0);
  };

  /** De la entrada al inicio: la ciudad deja paso a la era de tu último mundo. */
  function pasar(): void {
    if (pantalla !== 'entrada') return;
    visto = true;
    maqueta.lienzo.style.opacity = '0';
    ir('inicio');
    setTimeout(() => { maqueta.lienzo.style.opacity = ''; }, 120);
  }
  capa.addEventListener('pointerdown', () => { if (pantalla === 'entrada') pasar(); });

  async function mostrar(): Promise<void> {
    capa.hidden = false;
    vestir(capa, era);
    // Mientras se leen los mundos ya se está construyendo la maqueta.
    ir(visto || quieto.matches ? 'inicio' : 'entrada');
    cancelAnimationFrame(imagen);
    anterior = performance.now();
    imagen = requestAnimationFrame(cadaImagen);
    try { await leer(); } catch (error) { console.error('Sin mundos:', error); }
    if (pantalla === 'inicio') ir('inicio');
  }
  function ocultar(): void {
    capa.hidden = true;
    cancelAnimationFrame(imagen);
    hoja.replaceChildren(); suelto.replaceChildren();
  }
  new ResizeObserver(() => { if (!capa.hidden) medir(); }).observe(capa);
  return { mostrar: () => void mostrar(), ocultar };
}

/** En el iPhone, la hoja de compartir deja guardarlo en Archivos; si no la hay, se descarga. */
async function descargar(datos: Blob, nombre: string): Promise<void> {
  const limpio = nombre.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'mundo';
  const archivo = new File([datos], `${limpio}.pixellife`, { type: 'application/octet-stream' });
  if (navigator.canShare?.({ files: [archivo] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [archivo] }); return; } catch (error) { if ((error as Error).name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(archivo);
  a.download = archivo.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
