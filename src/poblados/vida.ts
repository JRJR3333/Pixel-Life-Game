// Junta los animales y los poblados, y es lo que Motor pone en marcha.
import { CUBO, MUNDO, type Celda, type Datos, type Entorno, type Punto, type Ser, type Trato, type Vida, type Vista, copiaCercana, envolver } from '../comun/puerta.ts';
import { BLOQUES } from '../mundo/puerta.ts';
import { crearDado, numeroDe } from './azar.ts';
import { Fauna } from './fauna.ts';
import { PERSONAS, POBLADO, revisarFichas } from './fichas.ts';
import { type Mapa, crearMapa, mirar } from './mapa.ts';
import { Poblado } from './poblado.ts';
import { trucosDeVida } from './trucos.ts';

const VERSION = 1;
const LADO = MUNDO.lado * CUBO;
interface Guardado { version: number; fauna: unknown; poblados: unknown[]; fuegos: [number, number, number][] }

const CALIENTAN = new Set(BLOQUES.flatMap((b, i) => (b.etiquetas?.includes('calienta') || b.id === 'fuego' || b.id === 'brasas' ? [i] : [])));

/** El primer poblado queda a la vista de donde se empieza, sin caerle encima al jugador; los demás, en el centro de su llano. */
function centros(mapa: Mapa, semilla: string): Celda[] {
  const dado = crearDado(numeroDe(`centro ${semilla}`)), giro = dado() * Math.PI * 2;
  const libres = (x: number, z: number) => mirar(mapa, x - 80, z - 80, 16, 11).filter((s) => s.ambiente === 'pradera').length;
  return mapa.llanos.map((l, i) => {
    let mejor = { x: l.x, z: l.z }, mas = -1;
    for (let n = 0; n < 8; n++) {
      const a = giro + n * Math.PI / 4, r = POBLADO.delInicio / CUBO, de = i === 0 ? mapa.inicio : l;
      const x = Math.round(de.x + Math.cos(a) * r), z = Math.round(de.z + Math.sin(a) * r), hay = libres(x, z);
      if (hay > mas) { mas = hay; mejor = { x, z }; }
    }
    const x = envolver(mejor.x, MUNDO.lado), z = envolver(mejor.z, MUNDO.lado);
    return { x, y: mirar(mapa, x, z, 1, 1)[0].y, z };
  });
}

export function crearVida(e: Entorno, guardado: unknown, mapa: Mapa = crearMapa(e.semilla)): Vida & { readonly fauna: Fauna } {
  revisarFichas();
  const antes = guardado && typeof guardado === 'object' && (guardado as Guardado).version === VERSION ? guardado as Partial<Guardado> : null;
  const poblados = centros(mapa, e.semilla).map((c, i) => new Poblado(e, mapa, i, c, (antes?.poblados?.[i] ?? null) as never));
  const fauna = new Fauna(e, mapa, poblados, antes?.fauna);
  const vistas: Vista[] = [];

  // Los fuegos que se apuntaron la otra vez, los de las hogueras y los que vayan saliendo.
  for (const f of antes?.fuegos ?? []) if (Array.isArray(f) && f.every(Number.isFinite)) fauna.fuego(f[0], f[1], f[2], true);
  e.sucesos.escuchar('cubo', (c) => {
    if (CALIENTAN.has(c.ahora)) fauna.fuego(c.x, c.y, c.z, true);
    else if (CALIENTAN.has(c.antes)) fauna.fuego(c.x, c.y, c.z, false);
    if (c.ahora === 0) for (const p of poblados) p.obras.quitado(c.x, c.y, c.z);
  });

  // Hacia dónde mira el jugador: lo dice al apuntar, en cada imagen.
  const mira = { x: 0, z: -1 };
  const quien = (id: number) => poblados.find((p) => p.vecinos.some((v) => v.p.id === id));
  return {
    vistas,
    fauna, // solo para las pruebas
    get peligro() { return fauna.peligro; },
    poblados,
    avanzar(segundos) {
      fauna.avanzar(segundos);
      for (const p of poblados) p.avanzar(segundos);
      vistas.length = 0;
      for (const v of fauna.vistas) vistas.push(v);
      for (const p of poblados) if (p.activo) p.pintar(vistas);
    },
    testigo(en) {
      let mejor = Infinity, id: number | null = null;
      for (const p of poblados) if (p.activo) {
        const d = p.loVe(en);
        if (d < mejor) { mejor = d; id = p.id; }
      }
      return id;
    },
    apuntar(origen: Punto, direccion: Punto, alcance: number): Ser | null {
      const l = Math.hypot(direccion.x, direccion.z);
      if (l > 0.01) { mira.x = direccion.x / l; mira.z = direccion.z / l; }
      return [fauna.apuntar(origen, direccion, alcance), ...poblados.map((p) => p.apuntar(origen, direccion, alcance))]
        .reduce((a, b) => (b && (!a || b.distancia < a.distancia) ? b : a), null);
    },
    golpear(id, dano) { if (!fauna.golpear(id, dano)) quien(id)?.golpear(id, dano); },
    ocupa(c) {
      const x = (c.x + 0.5) * CUBO, y = c.y * CUBO, z = (c.z + 0.5) * CUBO, medio = CUBO / 2;
      const toca = (p: Punto, ancho: number, alto: number) => Math.abs(copiaCercana(p.x, x, LADO) - x) < medio + ancho / 2
        && Math.abs(copiaCercana(p.z, z, LADO) - z) < medio + ancho / 2 && p.y < y + CUBO - 0.01 && p.y + alto > y + 0.01;
      return fauna.activos.some((a) => toca(a, a.f.ancho, a.f.alto)) || poblados.some((p) => p.vecinos.some((v) => v.puesto && toca(v, PERSONAS.ancho, PERSONAS.alto)));
    },
    trato: (id): Trato | null => quien(id)?.trato(id) ?? null,
    aceptar: (id) => quien(id)?.aceptar(id) ?? false,
    trucos: () => trucosDeVida(e, fauna, poblados, mira),
    guardar: (): Guardado => ({
      version: VERSION, fauna: fauna.guardar(), poblados: poblados.map((p) => p.guardar()), fuegos: fauna.dondeHayFuego(),
    }),
    datos: (): Datos => ({ Animales: fauna.activos.length, Personas: poblados.map((p) => p.personas).join(' y ') }),
  };
}
