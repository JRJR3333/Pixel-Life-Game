import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { copiaCercana, envolver, Estado, type Bloque } from '../src/comun/puerta.ts';
import { Almacen } from '../src/motor/almacen.ts';
import { Cambios } from '../src/motor/cambios.ts';
import { desempaquetar, empaquetar } from '../src/motor/guardado.ts';
import { CARAS_TAPA, CON_MARGEN, crearTablas, juntar, mallarZona, tapa, ZONA, type Caras } from '../src/motor/mallar.ts';
// @ts-expect-error herramienta sin tipos
import { buscarFallos } from '../herramientas/limites.mjs';

const bloque = (id: string, estado: Estado): Bloque => ({ id, estado, aspecto: id });
const BLOQUES = [bloque('aire', Estado.aire), bloque('piedra', Estado.solido), bloque('agua', Estado.liquido)];
const tablas = crearTablas(BLOQUES, (id) => ({
  arriba: 1, lados: 2, abajo: 3, opacidad: id === 'agua' ? 0.7 : 1, brillo: 0, colorMapa: 0,
}));
const A = CON_MARGEN;

/** Superficie en cubos, comprobando que cada cara mira hacia donde dice. */
function superficie(c: Caras | null): number {
  let total = 0;
  if (c) for (let n = 0; n < c.posiciones.length; n += 16) {
    const p = (e: number, i: number): number => c.posiciones[n + e * 4 + i];
    const u = [0, 1, 2].map((i) => p(1, i) - p(0, i)), v = [0, 1, 2].map((i) => p(3, i) - p(0, i));
    const normal: number[] = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const cara: number = c.datos[n + 1];
    assert.equal(Math.sign(normal[cara >> 1]), cara & 1 ? -1 : 1);
    total += Math.abs(normal[cara >> 1]);
  }
  return total;
}

test('vuelta del mundo', () => {
  assert.equal(envolver(-1, 2048), 2047);
  assert.equal(copiaCercana(2, 2047, 2048), 2050);
  assert.equal(copiaCercana(2047, 2, 2048), -1);
});

test('se pintan todas las caras visibles y ninguna más', () => {
  let azar = 7;
  const cubos = Uint16Array.from({ length: A ** 3 }, () => ((azar = (azar * 48271) % 2147483647) % 10 < 3 ? 1 : azar % 10 < 4 ? 2 : 0));
  const m = mallarZona(cubos, new Int16Array(A * A).fill(767), 0, tablas);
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

test('un llano es una sola cara, y sus bordes no se pintan', () => {
  const cubos = new Uint16Array(A ** 3).fill(1, 0, A * A * 11); // suelo en y = 10
  const { opaca } = mallarZona(cubos, new Int16Array(A * A).fill(10), 0, tablas);
  assert.equal(opaca!.posiciones.length / 16, 1);
  assert.equal(superficie(opaca), ZONA * ZONA);
});

test('una columna junta sus zonas a su altura y tapa lo que falta debajo', () => {
  const cubos = new Uint16Array(A ** 3).fill(1, 0, A * A * 11);
  const { opaca } = mallarZona(cubos, new Int16Array(A * A).fill(10), 0, tablas);
  const fondo = tapa(64, 2), todo = juntar([{ caras: opaca, y0: 64 }, { caras: null, y0: 96 }, { caras: fondo, y0: 0 }])!;
  assert.equal(todo.posiciones[1], 64 + 10);
  assert.equal(fondo.posiciones.length / 16, CARAS_TAPA);
  assert.equal(superficie(todo), 2 * ZONA * ZONA + 4 * ZONA * 64);
  assert.equal(juntar([{ caras: null, y0: 0 }]), null);
});

test('el almacén da la vuelta al mundo y avisa de lo que falta', () => {
  const a = new Almacen(BLOQUES), datos = new Uint8Array(ZONA ** 3);
  datos[31 + 32 * (31 + 32 * 5)] = 1;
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
