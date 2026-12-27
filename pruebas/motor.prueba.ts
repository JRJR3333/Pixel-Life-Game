import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { copiaCercana, envolver, Estado, type Bloque } from '../src/comun/puerta.ts';
import { Almacen } from '../src/motor/almacen.ts';
import { CON_MARGEN, crearTablas, mallarLejos, mallarZona, muestrasDeCopas, nuevoRelieve, resumirCopas, ZONA, type Caras } from '../src/motor/mallar.ts';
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
  // Suelo altísimo: en el borde no hay falda.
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

test('un llano se une en muy pocas caras y lleva falda en los bordes', () => {
  const cubos = new Uint16Array(A ** 3).fill(1, 0, A * A * 11); // suelo en y = 10
  const { opaca } = mallarZona(cubos, new Int16Array(A * A).fill(10), 0, tablas);
  assert.equal(opaca!.posiciones.length / 16, 5);
  assert.equal(superficie(opaca), ZONA * ZONA + 4 * ZONA * 4);
});

test('lo lejano cubre el suelo entero, con agua y copas encima', () => {
  const suelo = nuevoRelieve(), copas = nuevoRelieve();
  suelo.alturas.fill(40); copas.alturas.fill(40);
  suelo.bloques.fill(1); copas.bloques.fill(1);
  suelo.agua.fill(50);
  const paso = 4, area = (ZONA * paso) ** 2, falda = 2 * paso + 2;
  const llano = mallarLejos(suelo, copas, paso, tablas);
  assert.equal(superficie(llano.opaca), area + 4 * ZONA * paso * falda);
  assert.equal(superficie(llano.agua), area);
  copas.alturas[17 + 17 * A] = 60;
  const conArbol = mallarLejos(suelo, copas, paso, tablas);
  assert.ok(superficie(conArbol.opaca) > superficie(llano.opaca) + paso * paso);
});

test('lo lejano conserva hasta el árbol más fino, con su altura', () => {
  const paso = 16, f = muestrasDeCopas(paso), n = (A * f) ** 2;
  const suelo = nuevoRelieve(), copas = nuevoRelieve(), llano = nuevoRelieve(n), lleno = nuevoRelieve(n);
  for (const r of [suelo, llano, lleno]) { r.alturas.fill(50); r.bloques.fill(1); }
  // Una sola muestra con árbol, lejos del centro de su celda.
  lleno.alturas[5 * f + 7 * f * A * f] = 80;
  resumirCopas(llano, lleno, f, paso, suelo, copas);
  assert.equal(copas.alturas[5 + 7 * A], 80);
  assert.equal(copas.alturas.filter((h) => h !== 50).length, 1);
});

test('el almacén da la vuelta al mundo y avisa de lo que falta', () => {
  const a = new Almacen(BLOQUES), datos = new Uint16Array(ZONA ** 3);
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
