import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASPECTOS, DIBUJOS } from './fichas.ts';
import { PUNTOS } from './pintar.ts';
import { aspectoDe, CAPAS, FLORES, pintarCapas } from './puerta.ts';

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

test('las capas salen siempre iguales y sin salirse de los tonos de su ficha', () => {
  assert.equal(capas.length, BYTES * CAPAS);
  assert.deepEqual(pintarCapas(), capas);
  Object.entries(DIBUJOS).forEach(([nombre, d], capa) => {
    const fichas = [...d.tonos, ...(d.flecos ?? []), ...(d.vetas ?? []), ...(d.flores ?? [])], usados = new Set<number>();
    const limites = [16, 8, 0].map((n) => { const v = fichas.map((c) => (c >> n) & 255); return [Math.min(...v), Math.max(...v)]; });
    for (let y = 0; y < PUNTOS; y++) for (let x = 0; x < PUNTOS; x++) {
      const c = color(capa, x, y);
      [16, 8, 0].forEach((n, i) => { const v = (c >> n) & 255; assert.ok(v >= (d.flores ? 0 : limites[i][0]) && v <= limites[i][1], `${nombre}: color ${c.toString(16)} fuera de su ficha`); });
      usados.add(c);
    }
    assert.ok(usados.size >= 6, `${nombre}: casi liso`);
  });
});

test('por el lado de la hierba se ve hierba arriba y tierra abajo en cada cubo', () => {
  const lado = aspectoDe('hierba').lados, alto = PUNTOS / 4, verde = (c: number) => ((c >> 8) & 255) > (c >> 16);
  for (let cubo = 0; cubo < 4; cubo++) for (let x = 0; x < PUNTOS; x++) {
    assert.ok(verde(color(lado, x, cubo * alto + alto - 1)));
    assert.ok(!verde(color(lado, x, cubo * alto)));
  }
});

test('las hierbas con flores van seguidas y sustituyen a la lisa', () => {
  const nombres = Object.keys(DIBUJOS);
  assert.equal(FLORES.capa, aspectoDe('hierba').arriba);
  assert.ok(FLORES.cuantas > 0);
  for (let i = 0; i < FLORES.cuantas; i++) assert.ok(DIBUJOS[nombres[FLORES.desde + i]].flores);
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
