import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUBO, Estado, type EstadoEn } from '../comun/puerta.ts';
import { Cuerpo, PASO, type Intencion } from './cuerpo.ts';
import { FICHA_CAMARA, FICHA_CONTROLES, FICHA_JUGADOR, leerFicha, TECLAS } from './fichas.ts';

const nada: Intencion = { adelante: 0, lado: 0, correr: false, saltar: false, agachar: false };
const adelante = { ...nada, adelante: 1 };
// Suelo en y < 0. Con giro 0 se anda hacia -Z: el obstáculo empieza en el cubo z = -8.
const suelo: EstadoEn = (_x, y) => (y < 0 ? Estado.solido : Estado.aire);
const bloque = (alto: number): EstadoEn => (_x, y, z) => (y < 0 || (z < -8 && y < alto) ? Estado.solido : Estado.aire);
const andar = (c: Cuerpo, q: Intencion, s: number, giro = 0, auto = false) => {
  for (let i = 0; i < Math.round(s / PASO); i++) c.avanzar(q, giro, auto);
};
const nuevo = (m: EstadoEn, y = 0) => { const c = new Cuerpo(m, { x: 0.1, y, z: 0.1 }); andar(c, nada, 0.1); return c; };

test('las fichas están dentro de sus límites y ninguna tecla se repite', () => {
  leerFicha('jugador', FICHA_JUGADOR); leerFicha('camara', FICHA_CAMARA); leerFicha('controles', FICHA_CONTROLES);
  assert.throws(() => leerFicha('x', { salto: { valor: 99, min: 1, max: 8, unidad: 'cubos' } }), /x, salto: 99/);
  const todas = Object.values(TECLAS).flat();
  assert.equal(new Set(todas).size, todas.length);
});

test('anda a 4 m/s, corre a 6 y en diagonal no va más rápido', () => {
  for (const [q, v] of [[adelante, 4], [{ ...adelante, correr: true }, 6], [{ ...adelante, lado: 1 }, 4]] as const) {
    const c = nuevo(suelo); andar(c, q, 2);
    assert.ok(Math.abs(Math.hypot(c.vel.x, c.vel.z) - v) < 0.01);
  }
});

test('con giro 0 va hacia -Z y con un cuarto de vuelta, hacia -X', () => {
  const a = nuevo(suelo); andar(a, adelante, 1);
  assert.ok(a.pos.z < -3 && Math.abs(a.pos.x - 0.1) < 1e-6);
  const b = nuevo(suelo); andar(b, adelante, 1, Math.PI / 2);
  assert.ok(b.pos.x < -3 && Math.abs(b.pos.z - 0.1) < 1e-6);
});

test('sube andando 1 cubo y no 2', () => {
  const uno = nuevo(bloque(1)); andar(uno, adelante, 2);
  assert.ok(Math.abs(uno.pos.y - CUBO) < 1e-3 && uno.pos.z < -4);
  const dos = nuevo(bloque(2)); andar(dos, adelante, 2);
  assert.ok(Math.abs(dos.pos.y) < 1e-3 && dos.pos.z > -2);
});

test('sube y baja una escalera sin despegarse del suelo', () => {
  // Sube 6 peldaños y los vuelve a bajar, uno cada 2 cubos.
  const altura = (z: number) => Math.max(0, Math.min(Math.floor((-z - 6) / 2), Math.floor((34 + z) / 2), 6));
  const c = nuevo((_x, y, z) => (y < altura(z) ? Estado.solido : Estado.aire));
  let arriba = 0;
  for (let i = 0; i < 200; i++) { c.avanzar(adelante, 0, false); assert.ok(c.enSuelo, `en el aire en el paso ${i}`); arriba = Math.max(arriba, c.pos.y); }
  assert.ok(Math.abs(arriba - 6 * CUBO) < 1e-3 && Math.abs(c.pos.y) < 1e-3);
});

test('saltando sube 4 cubos y no 5, ni combinando salto y escalón', () => {
  const q = { ...adelante, saltar: true };
  const c4 = nuevo(bloque(4)); andar(c4, q, 3);
  assert.ok(c4.pos.z < -3);
  const c5 = nuevo(bloque(5)); andar(c5, { ...q, correr: true }, 5);
  assert.ok(c5.pos.z > -2);
});

test('el salto sube 4 cubos justos, parado, andando y corriendo', () => {
  for (const q of [nada, adelante, { ...adelante, correr: true }]) {
    const c = nuevo(suelo); andar(c, q, 1);
    let alto = 0;
    c.avanzar({ ...q, saltar: true }, 0, false);
    while (!c.enSuelo) { alto = Math.max(alto, c.pos.y); c.avanzar(q, 0, false); }
    assert.ok(alto >= 4 * CUBO && alto < 4.1 * CUBO, `${alto / CUBO} cubos`);
  }
});

test('sube el bloque de 4 desde cualquier distancia, a mano o con salto automático', () => {
  for (let k = 0; k < 100; k++) for (const auto of [false, true]) for (const correr of [false, true]) {
    const c = new Cuerpo(bloque(4), { x: 0.1, y: 0, z: 1 + k * 0.013 });
    andar(c, { ...adelante, correr, saltar: !auto }, 4, 0, auto);
    assert.ok(c.pos.z < -3, `salida ${k}, auto ${auto}, correr ${correr}`);
  }
});

test('el salto automático sube de 2 a 4 cubos y no salta contra un muro', () => {
  for (const n of [2, 3, 4]) { const c = nuevo(bloque(n)); andar(c, adelante, 3, 0, true); assert.ok(c.pos.z < -3, `${n} cubos`); }
  const c = nuevo(bloque(5));
  for (let i = 0; i < 180; i++) { c.avanzar(adelante, 0, true); assert.ok(c.enSuelo); }
});

test('en un túnel de 5 cubos solo entra agachado y dentro no se levanta', () => {
  const tunel: EstadoEn = (_x, y, z) => (y < 0 || (z < -8 && z > -40 && y >= 5) ? Estado.solido : Estado.aire);
  const c = nuevo(tunel); andar(c, adelante, 2);
  assert.ok(c.pos.z > -2);
  andar(c, { ...adelante, agachar: true }, 2);
  assert.ok(c.pos.z < -3);
  andar(c, nada, 0.5); assert.ok(c.agachado);
  andar(c, adelante, 6); assert.ok(!c.agachado && c.pos.z < -10);
});

test('a máxima caída no atraviesa un suelo de un cubo', () => {
  const c = new Cuerpo((_x, y) => (y === 0 ? Estado.solido : Estado.aire), { x: 0.1, y: 200, z: 0.1 });
  andar(c, nada, 10);
  assert.ok(c.enSuelo && Math.abs(c.pos.y - CUBO) < 1e-3);
});

test('lo que no ha cargado frena; líquidos y gases se atraviesan', () => {
  const con = (e: Estado): EstadoEn => (_x, y, z) => (y < 0 ? Estado.solido : z < -8 ? e : Estado.aire);
  const c = nuevo(con(Estado.sinCargar)); andar(c, adelante, 2); assert.ok(c.pos.z > -2);
  for (const e of [Estado.liquido, Estado.gas]) { const d = nuevo(con(e)); andar(d, adelante, 2); assert.ok(d.pos.z < -4); }
});

test('en un terreno al azar nunca acaba dentro de un cubo', () => {
  let s = 7; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const m: EstadoEn = (x, y, z) => (y < 0 || ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) % 100 < (y < 6 ? 12 : 3) ? Estado.solido : Estado.aire);
  const c = new Cuerpo(m, { x: 0, y: 60, z: 0 });
  while (!c.cabe(c.pos.x, c.pos.y, c.pos.z)) c.pos.x += CUBO;
  for (let n = 0; n < 1500; n++) {
    const q = { adelante: azar() * 2 - 1, lado: azar() * 2 - 1, correr: azar() < 0.5, saltar: azar() < 0.4, agachar: azar() < 0.3 };
    const giro = azar() * 6.3;
    for (let i = 0; i < 20; i++) { c.avanzar(q, giro, n % 2 === 0); assert.ok(c.cabe(c.pos.x, c.pos.y, c.pos.z), `dentro en ${n}`); }
  }
});
