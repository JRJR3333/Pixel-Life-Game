import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { copiaCercana, envolver, Estado, type Bloque } from '../src/comun/puerta.ts';
import { Almacen } from '../src/motor/almacen.ts';
import { Cambios } from '../src/motor/cambios.ts';
import { desempaquetar, empaquetar } from '../src/motor/guardado.ts';
import { CON_MARGEN, crearTablas, Malla, mallarZona, ZONA, type Caras } from '../src/motor/mallar.ts';
import { bytesDe, empaquetarZona, leerZona, ponerEnZona, zonaLisa, type Zona } from '../src/motor/zona.ts';
// @ts-expect-error herramienta sin tipos
import { buscarFallos } from '../herramientas/limites.mjs';

const bloque = (id: string, estado: Estado): Bloque => ({ id, estado, aspecto: id });
const BLOQUES = [bloque('aire', Estado.aire), bloque('piedra', Estado.solido), bloque('agua', Estado.liquido)];
const tablas = crearTablas(BLOQUES, (id) => ({
  arriba: 1, lados: 2, abajo: 3, opacidad: id === 'agua' ? 0.7 : 1, brillo: 0, colorMapa: 0,
}));
const A = CON_MARGEN;

/** La x, la y o la z de una esquina de una cara. */
const esquina = (c: Caras, cara: number, e: number, eje: number): number => {
  const p = (cara * 4 + e) * 4;
  return eje === 1 ? c.datos[p + 1] : eje === 0 ? c.datos[p] & 63 : c.datos[p] >> 6;
};
/** Superficie en cubos, comprobando que cada cara mira hacia donde dice y está en su grupo. */
function superficie(c: Caras | null): number {
  let total = 0;
  if (c) for (let n = 0; n < c.cortes[8]; n++) {
    const u = [0, 1, 2].map((i) => esquina(c, n, 1, i) - esquina(c, n, 0, i)), v = [0, 1, 2].map((i) => esquina(c, n, 3, i) - esquina(c, n, 0, i));
    const normal: number[] = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const cara: number = (c.datos[n * 16 + 2] >> 10) & 7, grupo: number = [...c.cortes].filter((k) => k <= n).length - 1;
    assert.equal(Math.sign(normal[cara >> 1]), cara & 1 ? -1 : 1);
    assert.ok(([[0, 1, 2, 4, 5], [0], [4], [2], [3], [1], [5], [0, 1, 2, 4, 5]][grupo]).includes(cara));
    total += Math.abs(normal[cara >> 1]);
  }
  return total;
}
function mallar(cubos: Uint16Array, suelo: number, y0 = 0): { opaca: Caras | null; agua: Caras | null } {
  const opaca = new Malla(), agua = new Malla();
  mallarZona(cubos, new Int16Array(A * A).fill(suelo), y0, tablas, opaca, agua);
  return { opaca: opaca.copiar(), agua: agua.copiar() };
}

test('vuelta del mundo', () => {
  assert.equal(envolver(-1, 2048), 2047);
  assert.equal(copiaCercana(2, 2047, 2048), 2050);
  assert.equal(copiaCercana(2047, 2, 2048), -1);
});

test('se pintan todas las caras visibles y ninguna más', () => {
  let azar = 7;
  const cubos = Uint16Array.from({ length: A ** 3 }, () => ((azar = (azar * 48271) % 2147483647) % 10 < 3 ? 1 : azar % 10 < 4 ? 2 : 0));
  const m = mallar(cubos, 767);
  let piedra = 0, agua = 0;
  for (let y = 1; y <= ZONA; y++) for (let z = 1; z <= ZONA; z++) for (let x = 1; x <= ZONA; x++) {
    const p = x + A * (z + A * y);
    for (const v of [1, -1, A, -A, A * A, -A * A]) {
      if (cubos[p] === 1 && cubos[p + v] !== 1) piedra++;
      if (cubos[p] === 2 && cubos[p + v] === 0) agua++;
    }
  }
  assert.equal(superficie(m.opaca), piedra);
  assert.equal(superficie(m.agua), agua);
});

test('caben más de 256 bloques y texturas', () => {
  const muchos = Array.from({ length: 900 }, (_, i) => bloque(`b${i}`, i ? Estado.solido : Estado.aire));
  const t = crearTablas(muchos, (id) => ({ arriba: Number(id.slice(1)), lados: 1023, abajo: 0, opacidad: 1, brillo: 1, colorMapa: 0 }));
  const cubos = new Uint16Array(A ** 3), m = new Malla();
  cubos[5 + A * (5 + A * 5)] = 899;
  mallarZona(cubos, new Int16Array(A * A), 0, t, m, new Malla());
  const { datos } = m.copiar()!;
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((c) => datos[c * 16 + 2]), [[1023, 0], [1023, 4], [899, 2], [0, 3], [1023, 1], [1023, 5]].map(([capa, cara]) => capa | (cara << 10) | (4 << 13)));
  assert.throws(() => crearTablas(muchos, () => ({ arriba: 1024, lados: 0, abajo: 0, opacidad: 1, brillo: 0, colorMapa: 0 })), /capa 1024/);
});

test('un llano es una sola cara, y sus bordes no se pintan', () => {
  const cubos = new Uint16Array(A ** 3).fill(1, 0, A * A * 11); // suelo en y = 10
  const { opaca } = mallar(cubos, 10);
  assert.equal(opaca!.cortes[8], 1);
  assert.equal(superficie(opaca), ZONA * ZONA);
});

test('una columna junta sus zonas a su altura y tapa lo que falta debajo', () => {
  const cubos = new Uint16Array(A ** 3).fill(1, 0, A * A * 11), m = new Malla(), nada = new Malla();
  mallarZona(cubos, new Int16Array(A * A).fill(10), 64, tablas, m, nada);
  mallarZona(new Uint16Array(A ** 3), new Int16Array(A * A).fill(10), 96, tablas, m, nada);
  m.tapar(64, 2);
  const todo = m.copiar()!;
  assert.deepEqual([...todo.cortes], [0, 5, 5, 5, 6, 6, 6, 6, 11]);
  assert.equal(esquina(todo, 5, 0, 1), 64 + 10);
  assert.equal(superficie(todo), ZONA * ZONA + 2 * (ZONA * ZONA + 4 * ZONA * 64));
  assert.deepEqual([...todo.caja], [0, 74, 0, 32, 74, 32]); // la tapa no cuenta
  m.vaciar();
  assert.equal(m.copiar(), null);
});

test('una zona empaquetada dice lo mismo que sus cubos, también al cambiarlos', () => {
  let s = 5;
  const azar = (n: number) => (s = (s * 48271) % 2147483647) % n, N = ZONA ** 3;
  for (const distintos of [1, 2, 3, 9, 40, 256, 5000]) {
    const cubos = Uint16Array.from({ length: N }, () => azar(distintos)), hecha = empaquetarZona(cubos, ZONA, 0, 0, 0);
    assert.equal(typeof hecha === 'number', distintos === 1);
    const zona: Zona = typeof hecha === 'number' ? zonaLisa(hecha) : hecha;
    const iguales = () => { for (let i = 0; i < N; i++) if (leerZona(zona, i & 31, i >> 10, (i >> 5) & 31) !== cubos[i]) return false; return true; };
    assert.ok(iguales());
    for (let k = 0; k < 20000; k++) {
      const i = azar(N), b = azar(k % 3 ? distintos : 1 << 16);
      cubos[i] = b;
      ponerEnZona(zona, i & 31, i >> 10, (i >> 5) & 31, b);
    }
    assert.ok(iguales());
    assert.ok(bytesDe(zona) < N * 4); // el sitio que deja un dado al crecer está acotado
  }
});

test('el almacén da la vuelta al mundo y avisa de lo que falta', () => {
  const a = new Almacen(BLOQUES), datos = zonaLisa(0);
  ponerEnZona(datos, 31, 5, 31, 1);
  a.guardar(Almacen.clave(-1, -1), [{ zy: 6, datos }, { zy: 7, datos: 0 }]);
  assert.equal(a.estadoEn(-1, 6 * 32 + 5, -1), Estado.solido);
  assert.equal(a.estadoEn(8191, 6 * 32 + 5, 8191), Estado.solido);
  assert.equal(a.estadoEn(-1, 6 * 32 + 6, -1), Estado.aire);
  assert.equal(a.estadoEn(-1, 700, -1), Estado.aire);
  assert.equal(a.estadoEn(-1, 40, -1), Estado.sinCargar);
  assert.equal(a.estadoEn(0, 200, 0), Estado.sinCargar);
  assert.equal(a.estadoEn(0, -1, 0), Estado.solido);
  assert.ok(a.falta(Almacen.clave(-1, -1), 5) && !a.falta(Almacen.clave(-1, -1), 8));
  a.soltar(Almacen.clave(-1, -1));
  assert.equal(a.estadoEn(-1, 700, -1), Estado.sinCargar);
});

test('poner y quitar cubos, también encima de lo cargado', () => {
  const a = new Almacen(BLOQUES);
  a.guardar(Almacen.clave(0, 0), [{ zy: 6, datos: 1 }]);
  a.poner(3, 200, 4, 0);
  assert.equal(a.bloqueEn(3, 200, 4), 0);
  assert.equal(a.bloqueEn(4, 200, 4), 1);
  assert.equal(a.estadoEn(3, 200, 4), Estado.aire);
  a.poner(3, 300, 4, 1); // dos zonas más arriba, donde solo había aire
  assert.equal(a.bloqueEn(3, 300, 4), 1);
  assert.equal(a.bloqueEn(3, 299, 4), 0);
  assert.equal(a.estadoEn(3, 230, 4), Estado.aire);
  assert.equal(a.bloqueEn(3, 100, 4), -1);
  assert.equal(a.bloqueEn(40, 200, 4), -1);
});

test('un cambio en el borde llega a los dos trozos, también en la vuelta del mundo', () => {
  const c = new Cambios();
  c.poner(8191, 210, 5, 2);
  c.poner(8191, 210, 5, 1);
  assert.deepEqual([...c.alrededor(255, 0)!], [32, 210, 6, 1]);
  assert.deepEqual([...c.alrededor(0, 0)!], [0, 210, 6, 1]);
  assert.deepEqual([...c.alrededor(-1, 0)!], [32, 210, 6, 1]);
  assert.equal(c.alrededor(1, 0), undefined);
  assert.equal(c.alrededor(255, 1), undefined);
});

test('lo guardado va por id: aguanta otro orden de bloques y conserva los que ya no existen', () => {
  const guardada = empaquetar(new Map([[7, 1], [40, 0], [9, 2]]), BLOQUES);
  assert.ok(guardada.valores instanceof Uint8Array);
  assert.deepEqual(desempaquetar({ ...guardada, valores: Uint16Array.from(guardada.valores) }, BLOQUES), desempaquetar(guardada, BLOQUES)); // las de antes
  const otros = [BLOQUES[0], bloque('nuevo', Estado.solido), BLOQUES[1]]; // sin agua
  const { zona, perdidos } = desempaquetar(guardada, otros);
  assert.deepEqual([...zona], [[7, 2], [40, 0]]);
  assert.deepEqual([...perdidos], [[9, 'agua']]);
  assert.deepEqual(desempaquetar(empaquetar(zona, otros, perdidos), BLOQUES).zona, new Map([[7, 1], [40, 0], [9, 2]]));
});

test('solo se guardan las zonas tocadas desde la última vez', () => {
  const c = new Cambios();
  let avisos = 0;
  c.alTocar = () => { avisos++; };
  c.cargar(0, 6, new Map([[1, 1]]));
  c.poner(2, 6 * 32, 0, 1); c.poner(3, 6 * 32, 0, 1);
  assert.equal(avisos, 2);
  assert.deepEqual(c.sacarTocadas().map((t) => [t.clave, t.zy, t.zona.size]), [[0, 6, 3]]);
  assert.equal(c.sacarTocadas().length, 0);
});

test('el comprobador de límites acepta la puerta y rechaza lo demás', () => {
  const con = (archivos: Record<string, string>) => {
    const raiz = mkdtempSync(join(tmpdir(), 'limites-'));
    for (const [nombre, texto] of Object.entries(archivos)) {
      mkdirSync(dirname(join(raiz, nombre)), { recursive: true });
      writeFileSync(join(raiz, nombre), texto);
    }
    return buscarFallos(raiz).length;
  };
  assert.equal(con({ 'jugador/a.ts': "import { x } from '../mundo/puerta.ts';\nimport './b.ts';\nimport 'three';" }), 0);
  assert.equal(con({ 'jugador/a.ts': "import { x } from '../mundo/agua.ts';" }), 1);
  assert.equal(con({ 'jugador/a.ts': "import '../mundo/agua.ts';" }), 1);
  assert.equal(con({ 'jugador/a.ts': "const m = await import('../mundo/agua.ts');" }), 1);
  assert.equal(con({ 'jugador/a.ts': "export * from '../motor/dentro/puerta.ts';" }), 1);
  assert.equal(con({ 'comun/a.ts': "import '../mundo/puerta.ts';" }), 1);
  assert.equal(con({ 'suelto.ts': '' }), 1);
});
