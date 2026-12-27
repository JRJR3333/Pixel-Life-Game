import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUBO, Estado, type EstadoEn } from '../comun/puerta.ts';
import { Camara } from './camara.ts';
import { Cuerpo, PASO, type Intencion } from './cuerpo.ts';
import { CELDAS, Descubierto, pintarPieza } from './mapa.ts';
import { DobleToque } from './mandos.ts';
import { FICHA_CAMARA, FICHA_CONTROLES, FICHA_JUGADOR, FICHA_MAPA, leerFicha, TECLAS } from './fichas.ts';

const nada: Intencion = { adelante: 0, lado: 0, correr: false, saltar: false, agachar: false };
const adelante = { ...nada, adelante: 1 };
// Suelo en y < 0. Con giro 0 se anda hacia -Z: el obstáculo empieza en el cubo z = -8.
const suelo: EstadoEn = (_x, y) => (y < 0 ? Estado.solido : Estado.aire);
const bloque = (alto: number): EstadoEn => (_x, y, z) => (y < 0 || (z < -8 && y < alto) ? Estado.solido : Estado.aire);
const andar = (c: Cuerpo, q: Intencion, s: number, giro = 0) => {
  for (let i = 0; i < Math.round(s / PASO); i++) c.avanzar(q, giro);
};
const nuevo = (m: EstadoEn, y = 0) => { const c = new Cuerpo(m, { x: 0.1, y, z: 0.1 }); andar(c, nada, 0.1); return c; };

test('las fichas están dentro de sus límites y ninguna tecla se repite', () => {
  leerFicha('jugador', FICHA_JUGADOR); leerFicha('camara', FICHA_CAMARA); leerFicha('controles', FICHA_CONTROLES); leerFicha('mapa', FICHA_MAPA);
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
  for (let i = 0; i < 200; i++) { c.avanzar(adelante, 0); assert.ok(c.enSuelo, `en el aire en el paso ${i}`); arriba = Math.max(arriba, c.pos.y); }
  assert.ok(Math.abs(arriba - 6 * CUBO) < 1e-3 && Math.abs(c.pos.y) < 1e-3);
});

test('saltando sube 3 cubos y no 4, ni combinando salto y escalón', () => {
  const q = { ...adelante, saltar: true };
  const c3 = nuevo(bloque(3)); andar(c3, q, 3);
  assert.ok(c3.pos.z < -3);
  for (const correr of [false, true]) {
    const c4 = nuevo(bloque(4)); andar(c4, { ...q, correr }, 5);
    assert.ok(c4.pos.z > -2);
  }
});

test('el salto sube 3 cubos justos, parado, andando y corriendo', () => {
  for (const q of [nada, adelante, { ...adelante, correr: true }]) {
    const c = nuevo(suelo); andar(c, q, 1);
    let alto = 0;
    c.avanzar({ ...q, saltar: true }, 0);
    while (!c.enSuelo) { alto = Math.max(alto, c.pos.y); c.avanzar(q, 0); }
    assert.ok(alto >= 3 * CUBO && alto < 3.1 * CUBO, `${alto / CUBO} cubos`);
  }
});

test('sube el bloque de 3 saltando desde cualquier distancia', () => {
  for (let k = 0; k < 100; k++) for (const correr of [false, true]) {
    const c = new Cuerpo(bloque(3), { x: 0.1, y: 0, z: 1 + k * 0.013 });
    andar(c, { ...adelante, correr, saltar: true }, 4);
    assert.ok(c.pos.z < -3, `salida ${k}, correr ${correr}`);
  }
});

test('sin pulsar saltar no salta solo contra bloques de 2 a 5', () => {
  for (const n of [2, 3, 4, 5]) for (const correr of [false, true]) {
    const c = nuevo(bloque(n));
    for (let i = 0; i < 180; i++) { c.avanzar({ ...adelante, correr }, 0); assert.ok(c.enSuelo && c.pos.y < 1e-3, `${n} cubos`); }
  }
});

test('doble toque: solo cuentan dos seguidos', () => {
  const d = new DobleToque(0.4);
  assert.deepEqual([1000, 1300, 2000, 2399].map((t) => d.toque(t)), [false, true, false, true]);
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
    for (let i = 0; i < 20; i++) { c.avanzar(q, giro); assert.ok(c.cabe(c.pos.x, c.pos.y, c.pos.z), `dentro en ${n}`); }
  }
});

test('mapa: lo descubierto da la vuelta por los bordes y se guarda entero', () => {
  const d = new Descubierto();
  assert.ok(d.marcar(0, 0, 100) && !d.marcar(0, 0, 100));
  for (const i of [0, CELDAS - 1]) for (const k of [0, CELDAS - 1]) assert.ok(d.tiene(i, k));
  assert.ok(!d.tiene(CELDAS / 2, 0));
  const otro = new Descubierto(); otro.deTexto(d.aTexto());
  assert.equal(otro.aTexto(), d.aTexto());
  for (const malo of ['', '%%', 'AAAA']) { otro.deTexto(malo); assert.equal(otro.aTexto(), d.aTexto()); }
});

test('mapa: cada columna lleva su color, las cuestas se notan y el agua tapa el fondo', () => {
  const colores = { bloques: [0, 0x808080], agua: 0x0000c8 };
  const r = { alturas: new Int16Array([5, 5, 5, 9]), bloques: new Uint16Array(4).fill(1), agua: new Int16Array([0, 0, 8, 0]) };
  const p = pintarPieza(r, colores, 4), punto = (i: number) => [...p.subarray(i * 4, i * 4 + 4)];
  assert.deepEqual(punto(0), [128, 128, 128, 255]);
  assert.ok(punto(3)[0] < 128 && punto(2)[0] === 0 && punto(2)[2] > 100);
});

test('al bajar en una cueva baja los ojos no se meten en el techo', () => {
  const cueva: EstadoEn = (_x, y) => (y < 0 || y >= 7 ? Estado.solido : Estado.aire);
  const ojos = 7 * CUBO - FICHA_CAMARA.ojos.valor;
  assert.equal(new Camara(cueva).huecoArriba(0.1, ojos, 0.1, 0.25), 0);
  assert.equal(new Camara(suelo).huecoArriba(0.1, ojos, 0.1, 0.25), 0.25);
});
