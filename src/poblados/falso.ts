// Un mundo de mentira para las pruebas: el terreno de verdad de la semilla, sin página ni dibujo.
import { CUBO, DIA, Estado, type Entorno, type Historia, type MapaSucesos, MUNDO, type Punto, crearSucesos, envolver } from '../comun/puerta.ts';
import { BLOQUES, crearGenerador } from '../mundo/puerta.ts';

const L = 32;

export function mundoFalso(semilla: string, sabe: string[] = []) {
  const g = crearGenerador(semilla), dados = new Map<number, Uint16Array>(), sucesos = crearSucesos();
  const jugador: Punto = { x: 0, y: 0, z: 0 }, reloj = { segundos: 0, dia: 0, hora: 0.3, luz: 1 };
  /** Radio cargado alrededor del jugador, en metros. */
  const mundo = { cargado: 128, lista: [] as { tipo: keyof MapaSucesos; que: never }[] };
  const dado = (x: number, y: number, z: number) => {
    const k = (x >> 5) + 256 * ((z >> 5) + 256 * (y >> 5));
    let d = dados.get(k);
    if (!d) { g.rellenar(x & -32, y & -32, z & -32, L, d = new Uint16Array(L ** 3)); dados.set(k, d); }
    return d;
  };
  const en = (x: number, y: number, z: number) => (x & 31) + L * ((z & 31) + L * (y & 31));
  const leer = (x: number, y: number, z: number) => {
    if (y < 0) return 1;
    if (y >= MUNDO.alto) return 0;
    x = envolver(x, MUNDO.lado); z = envolver(z, MUNDO.lado);
    return dado(x, y, z)[en(x, y, z)];
  };
  const lejos = (x: number, z: number) => {
    const corta = (d: number) => { const m = envolver(d, MUNDO.lado * CUBO); return Math.min(m, MUNDO.lado * CUBO - m); };
    return Math.hypot(corta(x * CUBO - jugador.x), corta(z * CUBO - jugador.z)) > mundo.cargado;
  };
  const poner = (x: number, y: number, z: number, b: number) => {
    x = envolver(x, MUNDO.lado); z = envolver(z, MUNDO.lado);
    const d = dado(x, y, z), i = en(x, y, z), antes = d[i];
    if (antes === b) return false;
    d[i] = b;
    if (!lejos(x, z)) sucesos.emitir('cubo', { x, y, z, antes, ahora: b });
    return true;
  };
  const deArbol = new Set(BLOQUES.flatMap((b, i) => (/tronco|hojas/.test(b.id) ? [i] : [])));
  const historia = {
    conoce: (_: number, id: string) => sabe.includes(id), mejoras: () => ({}), topePersonas: () => 15,
  } as unknown as Historia;
  const entorno: Entorno = {
    semilla, reloj, sucesos, jugador, materia: null, vida: null, historia,
    estadoEn: (x, y, z) => (lejos(x, z) ? Estado.sinCargar : BLOQUES[leer(x, y, z)].estado),
    cubos: {
      bloqueEn: (x, y, z) => (lejos(x, z) ? -1 : leer(x, y, z)),
      poner: (x, y, z, b) => !lejos(x, z) && poner(x, y, z, b),
      ponerVarios: (cambios) => { for (const c of cambios) poner(c.x, c.y, c.z, c.bloque); },
    },
    sueloEn(x, z) {
      let y = 420;
      while (y > 1) { const b = leer(x, y - 1, z); if (b && !deArbol.has(b) && BLOQUES[b].estado === Estado.solido) break; y--; }
      return y;
    },
  };
  for (const tipo of ['dano', 'cae', 'hecho', 'voz', 'recibe', 'aviso'] as const) sucesos.escuchar(tipo, (que) => mundo.lista.push({ tipo, que: que as never }));
  return {
    entorno, jugador, reloj, mundo, leer, poner,
    /** Pone los pies del jugador en ese sitio. */
    ir(x: number, z: number) { jugador.x = x; jugador.z = z; jugador.y = entorno.sueloEn(Math.floor(x / CUBO), Math.floor(z / CUBO)) * CUBO; },
    /** Deja correr el juego, con el reloj a ese ritmo. */
    pasar(segundos: number, cada: (dt: number) => void, dt = 0.05, ritmo = 1) {
      for (let t = 0; t < segundos; t += dt) {
        reloj.segundos += dt * ritmo;
        const total = reloj.segundos / DIA + 0.3;
        reloj.dia = Math.floor(total);
        reloj.hora = total % 1;
        reloj.luz = Math.min(1, Math.max(0, 0.5 + 2 * Math.sin((reloj.hora - 0.25) * Math.PI * 2)));
        cada(dt);
      }
    },
  };
}
