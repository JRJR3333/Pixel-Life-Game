import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASPECTOS, DIBUJOS } from './fichas.ts';
import { PUNTOS } from './pintar.ts';
import { aspectoDe, CAPAS, pintarCapas } from './puerta.ts';

const capas = pintarCapas();
const BYTES = PUNTOS * PUNTOS * 4;
const color = (capa: number, x: number, y: number) => {
  const i = capa * BYTES + (x + PUNTOS * y) * 4;
  return (capas[i] << 16) | (capas[i + 1] << 8) | capas[i + 2];
};

test('cada bloque tiene sus tres caras, y lo que no existe avisa', () => {
  for (const id in ASPECTOS) {
    const a = aspectoDe(id);
    for (const c of [a.arriba, a.lados, a.abajo]) assert.ok(c >= 0 && c < CAPAS);
  }
  assert.throws(() => aspectoDe('no_existe'), /no_existe/);
});

test('las capas salen siempre iguales, opacas y solo con los tonos de su ficha', () => {
  assert.equal(capas.length, BYTES * CAPAS);
  assert.deepEqual(pintarCapas(), capas);
  Object.entries(DIBUJOS).forEach(([nombre, d], capa) => {
    const permitidos = new Set([...d.tonos, ...(d.flecos ?? []), ...(d.vetas ?? [])]), usados = new Set<number>();
    for (let y = 0; y < PUNTOS; y++)
      for (let x = 0; x < PUNTOS; x++) {
        const c = color(capa, x, y);
        assert.ok(permitidos.has(c), `${nombre}: color ${c.toString(16)} fuera de su ficha`);
        assert.equal(capas[capa * BYTES + (x + PUNTOS * y) * 4 + 3], 255);
        usados.add(c);
      }
    assert.ok(usados.size >= 3, `${nombre}: casi liso`);
  });
});

test('el lado de la hierba es verde y la tierra solo asoma en calvas', () => {
  const lado = aspectoDe('hierba').lados, { flecos, tonos } = DIBUJOS.hierba_lado;
  for (let cubo = 0; cubo < 4; cubo++) {
    let tierra = 0;
    for (let x = 0; x < PUNTOS; x++) {
      assert.ok(flecos!.includes(color(lado, x, cubo * 8 + 7)));
      if (tonos.includes(color(lado, x, cubo * 8))) tierra++;
    }
    assert.ok(tierra > 0 && tierra < PUNTOS / 4);
  }
});

test('los dibujos casan por los bordes: el salto no es mayor que por dentro', () => {
  const salto = (a: number, b: number) => [16, 8, 0].reduce((s, n) => s + Math.abs(((a >> n) & 255) - ((b >> n) & 255)), 0);
  for (let capa = 0; capa < CAPAS; capa++) {
    const columnas: number[] = [];
    for (let x = 0; x < PUNTOS; x++) {
      let s = 0;
      for (let y = 0; y < PUNTOS; y++) s += salto(color(capa, x, y), color(capa, (x + 1) % PUNTOS, y));
      columnas.push(s);
    }
    assert.ok(columnas[PUNTOS - 1] <= Math.max(...columnas.slice(0, -1)) * 1.25, Object.keys(DIBUJOS)[capa]);
  }
});

test('los tres tonos de piedra se separan de lejos', () => {
  const luz = (id: string) => { const c = Number(aspectoDe(id).colorMapa); return (c >> 16) + ((c >> 8) & 255) + (c & 255); };
  assert.ok(luz('piedra_clara') - luz('piedra') > 60);
  assert.ok(luz('piedra') - luz('piedra_oscura') > 60);
});
