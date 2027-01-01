import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VERSION_GENERADOR } from '../src/mundo/puerta.ts';
import { aArchivo, deArchivo, PRIMERO, type Contenido } from '../src/motor/mundos.ts';

const mundo = (): Contenido => ({
  ficha: { nombre: 'Prueba', semilla: 'hola', modo: 'creativo', era: 'Cavernas', creado: 5, version: 1 },
  partida: { reloj: 12.5, vida: { a: [1, 2] } },
  zonas: [[70000, 7, { nombres: ['aire', 'piedra'], indices: Uint16Array.of(0, 32767), valores: Uint8Array.of(1, 0) }]],
});
const comprimir = (d: unknown) => new Response(new Blob([JSON.stringify(d)]).stream().pipeThrough(new CompressionStream('gzip'))).blob();

test('el primer mundo conserva la clave con la que se guardó', () => {
  assert.equal(PRIMERO.id, 'pixel-life/1');
  // Si cambia el generador: decidir antes qué pasa con los mundos que ya existen.
  assert.equal(PRIMERO.version, VERSION_GENERADOR);
});

test('un mundo vuelve igual de su archivo', async () => {
  assert.deepEqual(await deArchivo(await aArchivo(mundo())), mundo());
});

test('un archivo que no es un mundo, o que está mal, no entra', async () => {
  const bueno = { formato: 'pixel-life-mundo', ficha: mundo().ficha, partida: {}, zonas: [[1, 2, ['piedra'], [3], [0]]] };
  assert.equal((await deArchivo(await comprimir(bueno))).zonas.length, 1);
  const malos: unknown[] = [
    null, {}, [], { ...bueno, formato: 'otro' }, { ...bueno, partida: [] }, { ...bueno, ficha: { ...bueno.ficha, semilla: '' } },
    { ...bueno, zonas: [[1, 24, ['piedra'], [3], [0]]] }, // por encima del techo
    { ...bueno, zonas: [[1, 2, ['piedra'], [32768], [0]]] }, { ...bueno, zonas: [[1, 2, ['piedra'], [3], [1]]] },
    { ...bueno, zonas: [[1, 2, ['piedra'], [3, 4], [0]]] }, { ...bueno, zonas: [[-1, 2, ['piedra'], [3], [0]]] },
  ];
  for (const m of malos) await assert.rejects(deArchivo(await comprimir(m)), /no es un mundo/);
  await assert.rejects(deArchivo(new Blob(['hola'])), /no es un mundo/);
});
