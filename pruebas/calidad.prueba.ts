import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearCalidad, type Calidad } from '../src/motor/calidad.ts';

/** Pasa `segundos` de juego en un aparato que tarda `coste(nitidez)` y enseña imágenes a 60 o a su tope. */
function jugar(c: Calidad, segundos: number, coste: (n: number) => number, pantalla = 1000 / 60): number {
  let cambios = 0;
  for (let t = 0; t < segundos * 1000;) {
    const ms = Math.ceil(coste(c.nitidez) / pantalla - 1e-9) * pantalla;
    if (c.anotar(ms)) cambios++;
    t += ms;
  }
  return cambios;
}

test('si va bien no toca nada', () => {
  const c = crearCalidad(1.5, 1);
  assert.equal(jugar(c, 120, () => 8), 0);
  assert.equal(c.nitidez, 1.5);
});

test('si la pantalla está limitada a 30, conserva la nitidez', () => {
  const c = crearCalidad(1.5, 1);
  jugar(c, 30, () => 8, 1000 / 30);
  assert.equal(c.nitidez, 1.5);
});

test('si no llega, baja lo justo', () => {
  const justo = crearCalidad(1.5, 1);
  jugar(justo, 30, (n) => 10 * n * n); // 22 ms a 1,5; 16 a 1,25
  assert.equal(justo.nitidez, 1.25);
  const flojo = crearCalidad(1.5, 1);
  jugar(flojo, 30, (n) => 15 * n * n); // solo llega a 1
  assert.equal(flojo.nitidez, 1);
});

test('no cambia sin parar', () => {
  assert.ok(jugar(crearCalidad(1.5, 1), 600, (n) => 40 * n * n) <= 3);
  assert.ok(jugar(crearCalidad(1.5, 1), 600, () => 8, 1000 / 30) <= 20);
});

test('una pausa larga no cuenta y con pantalla de nitidez 1 no hace nada', () => {
  const c = crearCalidad(1.5, 1);
  for (let i = 0; i < 500; i++) assert.equal(c.anotar(5000), false);
  assert.equal(jugar(crearCalidad(1, 1), 30, () => 60), 0);
});
