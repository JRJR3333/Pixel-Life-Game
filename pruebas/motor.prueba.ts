import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { copiaCercana, CUBO, envolver, Estado } from '../src/comun/puerta.ts';
import { ALTO, ANCHO, cajas, estadoEn, nacimiento, ORIGEN, SUELO } from '../src/motor/pista.ts';
// @ts-expect-error herramienta sin tipos
import { buscarFallos } from '../herramientas/limites.mjs';

const en = (x: number, y: number, z: number) => estadoEn(ORIGEN + x, SUELO + y, ORIGEN + z);

test('vuelta del mundo', () => {
  assert.equal(envolver(-1, 2048), 2047);
  assert.equal(copiaCercana(2, 2047, 2048), 2050);
  assert.equal(copiaCercana(2047, 2, 2048), -1);
  assert.equal(estadoEn(ORIGEN + 32 + 8192, SUELO, ORIGEN + 56 - 8192), Estado.solido);
});

test('las cajas caben en la pista y no se pisan', () => {
  const visto = new Set<number>();
  for (const c of cajas) {
    assert.ok(c.x >= 0 && c.z >= 0 && c.x + c.ancho <= ANCHO && c.z + c.fondo <= ANCHO && c.y + c.alto <= ALTO);
    for (let y = c.y; y < c.y + c.alto; y++) for (let z = c.z; z < c.z + c.fondo; z++)
      for (let x = c.x; x < c.x + c.ancho; x++) {
        const i = x + ANCHO * (z + ANCHO * y);
        assert.ok(!visto.has(i), `se pisan en ${x},${y},${z}`);
        visto.add(i);
      }
  }
});

test('escalones de 1 a 5, puerta de 8 y túnel de 5', () => {
  const libreDesde = (x: number, z: number) => { let y = 0; while (en(x, y, z) === Estado.solido) y++; return y; };
  const techo = (x: number, z: number) => { let y = 0; while (en(x, y, z) === Estado.aire) y++; return y; };
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => libreDesde(36 + i * 14, 60)), [1, 2, 3, 4, 5]);
  assert.equal(techo(64, 24), 8);
  assert.equal(techo(12, 60), 5);
  assert.equal(en(64, -1, 100), Estado.solido);
});

test('se nace en sitio libre y sobre el suelo', () => {
  const [x, y, z] = [nacimiento.x, nacimiento.y, nacimiento.z].map((v) => Math.floor(v / CUBO));
  for (let dy = 0; dy < 7; dy++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++)
    assert.equal(estadoEn(x + dx, y + dy, z + dz), Estado.aire);
  assert.equal(estadoEn(x, y - 1, z), Estado.solido);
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
