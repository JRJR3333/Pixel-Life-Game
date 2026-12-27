import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aspectoDe } from '../arte/puerta.ts';
import { Estado, MUNDO } from '../comun/puerta.ts';
import { LAGOS, POBLADOS } from './ajustes.ts';
import { componer } from './fichas.ts';
import { GeneradorTerreno } from './generador.ts';
import { SITIOS } from './sitios.ts';
import { BLOQUES, crearGenerador, llanosDe } from './puerta.ts';

const { lado: LADO, alto: ALTO, mar: MAR } = MUNDO;
const L = 34;
const dado = (g: ReturnType<typeof crearGenerador>, x: number, y: number, z: number, lado = L) => {
  const s = new Uint16Array(lado ** 3);
  g.rellenar(x, y, z, lado, s);
  return s;
};
const vista = (g: ReturnType<typeof crearGenerador>, x: number, z: number, paso: number, lado: number, arboles: boolean) => {
  const v = { alturas: new Int16Array(lado * lado), bloques: new Uint16Array(lado * lado), agua: new Int16Array(lado * lado) };
  g.relieve(x, z, paso, lado, arboles, v.alturas, v.bloques, v.agua);
  return v;
};
const estado = (b: number) => BLOQUES[b].estado;

test('fichas: heredan y los errores dicen dónde están', () => {
  assert.deepEqual(componer({ a: { estado: 'solido', aspecto: 'raro', golpes: 3 }, arcilla: { hereda: 'a' } })[1],
    { id: 'arcilla', estado: Estado.solido, aspecto: 'arcilla', golpes: 3, suelta: 'arcilla', luz: 0, etiquetas: [] });
  assert.throws(() => componer({ a: { hereda: 'b' } }), /a\.hereda.*«b»/);
  assert.throws(() => componer({ a: { hereda: 'b' }, b: { hereda: 'a' } }), /círculo/);
  assert.throws(() => componer({ a: {} }), /a\.estado/);
  assert.throws(() => componer({ a: { estado: 'solido' } }), /a\.golpes/);
  assert.throws(() => componer({ a: { estado: 'solido', golpes: 201 } }), /a\.golpes/);
  assert.throws(() => componer({ a: { estado: 'solido', golpes: 1, suelta: 'b' } }), /a\.suelta.*«b»/);
  assert.equal(BLOQUES[0].estado, Estado.aire);
});

test('se rompen los sólidos menos el fondo, y lo que sueltan se puede poner y romper', () => {
  for (const b of BLOQUES) {
    assert.equal(b.golpes !== null, b.estado === Estado.solido && b.id !== 'roca_fondo', b.id);
    if (b.golpes === null) assert.equal(b.suelta, null, b.id);
    else if (b.suelta) assert.ok(BLOQUES.find((s) => s.id === b.suelta)!.golpes, b.id);
  }
});

test('Arte sabe dibujar todos los bloques: si falta uno, el juego no arranca', () => {
  for (const b of BLOQUES) if (b.estado !== Estado.aire) assert.doesNotThrow(() => aspectoDe(b.aspecto), b.id);
});

test('la misma semilla da el mismo mundo en cualquier orden, y otra semilla da otro', () => {
  const a = crearGenerador('juan'), b = crearGenerador('juan'), sitios = [[0, 190, 0], [4000, 210, 900], [5000, 40, 7000]];
  const uno = sitios.map(([x, y, z]) => dado(a, x, y, z));
  const dos = [...sitios].reverse().map(([x, y, z]) => dado(b, x, y, z)).reverse();
  assert.deepEqual(uno, dos);
  assert.notDeepEqual(vista(a, 0, 0, 64, 64, false).alturas, vista(crearGenerador('otra'), 0, 0, 64, 64, false).alturas);
});

test('los bordes del mundo encajan', () => {
  const g = crearGenerador('bordes');
  assert.deepEqual(dado(g, -17, 190, -17), dado(crearGenerador('bordes'), LADO - 17, 190, LADO - 17));
  // El escalón al cruzar el borde no es mayor que en cualquier otra línea.
  const salto = (x: number) => {
    let suma = 0;
    for (let z = 0; z < LADO; z += 8) { const [a, b] = vista(g, x - 1, z, 1, 2, false).alturas; suma += Math.abs(b - a); }
    return suma;
  };
  const otros = [1000, 2500, 3333, 6100].map(salto);
  assert.ok(salto(0) <= Math.max(...otros) * 1.5, `borde ${salto(0)}, otros ${otros}`);
});

test('dados que se pisan y el relieve dan los mismos cubos', () => {
  for (const semilla of ['a', 'b', 'c']) {
    const g = new GeneradorTerreno(semilla);
    for (let n = 0; n < 12; n++) {
      const x = n * 677 + 5, z = n * 1211 + 3, v = vista(g, x, z, 1, L, true);
      const min = Math.min(...v.alturas), max = Math.max(...v.alturas, ...v.agua);
      const y0 = min - 3, alto = max - y0 + 2, cubos = dado(g, x, y0, z, Math.max(alto, L)), l = Math.max(alto, L);
      for (let k = 0; k < L; k++) for (let i = 0; i < L; i++) {
        const p = i + L * k, h = v.alturas[p], en = (y: number) => cubos[i + l * (k + l * (y - y0))];
        assert.equal(en(h - 1), v.bloques[p], `${semilla} ${x + i},${h - 1},${z + k}`);
        for (let y = h; y <= max; y++) assert.equal(estado(en(y)), y < v.agua[p] ? Estado.liquido : Estado.aire);
      }
      const otro = dado(g, x + 7, y0 + 5, z + 9, 8);
      for (let y = 0; y < 8; y++) for (let k = 0; k < 8; k++) for (let i = 0; i < 8; i++)
        assert.equal(otro[i + 8 * (k + 8 * y)], cubos[i + 7 + l * (k + 9 + l * (y + 5))]);
      // Con más separación, las mismas columnas.
      const lejos = vista(g, x, z, 4, 8, true);
      for (let k = 0; k < 8; k++) for (let i = 0; i < 8; i++) {
        assert.equal(lejos.alturas[i + 8 * k], v.alturas[i * 4 + L * k * 4]);
        assert.equal(lejos.bloques[i + 8 * k], v.bloques[i * 4 + L * k * 4]);
      }
    }
  }
});

test('por debajo todo es sólido y por encima aire', () => {
  const g = crearGenerador('limites');
  const s = dado(g, 100, -20, 100);
  for (let y = 0; y <= 20; y++) for (let i = 0; i < L * L; i++) assert.equal(estado(s[i + L * L * y]), Estado.solido);
  assert.ok(dado(g, 100, ALTO, 100).every((b) => b === 0));
});

test('el agua nunca queda al aire por un lado', () => {
  for (const semilla of ['a', 'b', 'c', 'd']) {
    const g = new GeneradorTerreno(semilla), n = 512;
    for (const [x, z] of [[0, 0], [2048, 4096], [5000, 1000], [3000, 6500]]) {
      const v = vista(g, x, z, 1, n, false);
      for (let k = 1; k < n - 1; k++) for (let i = 1; i < n - 1; i++) {
        const p = i + n * k, a = v.agua[p];
        if (a) for (const q of [p - 1, p + 1, p - n, p + n])
          assert.ok(Math.max(v.alturas[q], v.agua[q]) >= a, `${semilla}: agua abierta en ${x + i},${z + k}`);
      }
    }
  }
});

test('en 100 semillas hay dos llanos separados y secos, sitio donde nacer, montañas y lagos altos', () => {
  let conLagos = 0;
  for (let s = 0; s < 100; s++) {
    const g = new GeneradorTerreno(`mundo ${s}`), [a, b] = g.llanos;
    assert.equal(g.llanos.length, POBLADOS.cuantos);
    const d = (u: number, v: number) => Math.min(Math.abs(u - v), LADO - Math.abs(u - v));
    assert.ok(Math.hypot(d(a.x, b.x), d(a.z, b.z)) >= POBLADOS.separacion);
    for (const l of g.llanos) {
      const v = vista(g, l.x - 200, l.z - 200, 25, 17, false);
      assert.ok(v.agua.every((h) => h === 0), `mundo ${s}: agua en el centro del llano`);
      assert.ok(Math.max(...v.alturas) - Math.min(...v.alturas) < 40, `mundo ${s}: llano con cuestas`);
    }
    assert.deepEqual(llanosDe(`mundo ${s}`).map(({ x, z }) => [x, z]), g.llanos.map(({ x, z }) => [x, z]));
    const p = g.nacimiento(), cubos = dado(g, p.x - 3, p.y - 1, p.z - 3, 9);
    assert.equal(estado(cubos[3 + 9 * 3]), Estado.solido);
    for (let y = 1; y < 9; y++) assert.equal(cubos[3 + 9 * (3 + 9 * y)], 0);
    const todo = vista(g, 0, 0, 32, LADO / 32, false);
    const max = Math.max(...todo.alturas) - MAR, seco = todo.agua.filter((h) => h === 0).length / todo.agua.length;
    assert.ok(max > 200 && max <= 400, `mundo ${s}: cumbre a ${max}`);
    assert.ok(seco > 0.7 && seco < 0.97, `mundo ${s}: ${seco} seco`);
    if (todo.agua.some((h) => h > MAR + LAGOS.alturaMinima - 40)) conLagos++;
  }
  assert.ok(conLagos > 80, `solo ${conLagos} mundos con lagos de montaña`);
});

test('sitios para visitar: están todos, secos y con sitio para estar de pie', () => {
  for (const semilla of ['pixel-life', 'juan', 'a']) {
    const g = new GeneradorTerreno(semilla), casa = g.nacimiento();
    for (const [id, { buscar }] of Object.entries(SITIOS)) {
      const p = buscar(g, casa.x, casa.z);
      assert.ok(p, `${semilla}: no hay ${id}`);
      const c = dado(g, p.x, p.y - 1, p.z, 8);
      assert.equal(estado(c[0]), Estado.solido, `${semilla} ${id}`);
      for (let y = 1; y < 8; y++) assert.equal(c[64 * y], 0, `${semilla} ${id}`);
    }
  }
});
