import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUBO, Estado, type Bloque, type Cubos, type EstadoEn } from '../comun/puerta.ts';
import { Camara } from './camara.ts';
import { Cuerpo, PASO, type Intencion } from './cuerpo.ts';
import { CELDAS, Descubierto, pintarPieza } from './mapa.ts';
import { apuntar, Linea } from './apuntar.ts';
import { Manos, toca, type Accion } from './manos.ts';
import { Mochila } from './mochila.ts';
import { Constantes } from './constantes.ts';
import { Suelo } from './suelo.ts';
import { DobleToque } from './mandos.ts';
import { FICHA_CAMARA, FICHA_CONTROLES, FICHA_JUGADOR, FICHA_MANOS, FICHA_MAPA, FICHA_MOCHILA, FICHA_NADAR, FICHA_SUELO, FICHA_VIDA, FICHA_VOLAR, leerFicha, TECLAS } from './fichas.ts';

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
  leerFicha('jugador', FICHA_JUGADOR); leerFicha('camara', FICHA_CAMARA); leerFicha('controles', FICHA_CONTROLES); leerFicha('mapa', FICHA_MAPA); leerFicha('manos', FICHA_MANOS); leerFicha('mochila', FICHA_MOCHILA); leerFicha('nadar', FICHA_NADAR); leerFicha('volar', FICHA_VOLAR); leerFicha('vida', FICHA_VIDA); leerFicha('suelo', FICHA_SUELO);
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

test('la mira da el cubo y la cara que se ven, en cualquier dirección, y respeta el alcance', () => {
  const uno = (x: number, y: number, z: number): EstadoEn => (a, b, c) => (a === x && b === y && c === z ? Estado.solido : Estado.aire);
  const o = { x: 0.1, y: 0.1, z: 0.1 };
  for (const [eje, s] of [['x', 1], ['x', -1], ['y', 1], ['y', -1], ['z', 1], ['z', -1]] as const) {
    const c = { x: 0, y: 0, z: 0, [eje]: 5 * s }, d = { x: 0, y: 0, z: 0, [eje]: s };
    const m = uno(c.x, c.y, c.z);
    const a = apuntar(m, o, d, 4);
    assert.deepEqual([a?.cubo, a?.hueco], [c, { ...c, [eje]: 4 * s }]);
    assert.ok(Math.abs(a!.lejos - (s > 0 ? 1.15 : 1.1)) < 1e-9);
    assert.equal(apuntar(m, o, d, 0.9), null);
  }
  const r = Math.SQRT1_2;
  assert.equal(apuntar(suelo, { x: 0.1, y: 1, z: 0.1 }, { x: r, y: -r, z: 0 }, 4)?.cubo.y, -1);
  assert.equal(apuntar(() => Estado.liquido, o, { x: 1, y: 0, z: 0 }, 4), null);
  assert.equal(apuntar(() => Estado.sinCargar, o, { x: 1, y: 0, z: 0 }, 4), null);
});

test('sin soltar se pone una línea recta aunque la mira se tuerza', () => {
  const l = new Linea();
  l.anotar(l.siguiente({ x: 0, y: 0, z: 0 })!);
  assert.equal(l.siguiente({ x: 0, y: 0, z: 0 }), null);
  for (let x = 1; x < 4; x++) {
    const c = l.siguiente({ x: 3, y: 0, z: x > 1 ? 9 : 1 })!;
    assert.deepEqual(c, { x, y: 0, z: 0 });
    l.anotar(c);
  }
  assert.equal(l.siguiente({ x: 3, y: 0, z: 9 }), null);
});

/** Suelo de tierra (2 golpes) con el jugador de pie encima, mirando abajo y adelante. */
function taller(golpes: number | null = 2) {
  const cambios = new Map<string, number>();
  const bloques: Bloque[] = [
    { id: 'aire', estado: Estado.aire, aspecto: '' },
    { id: 'tierra', estado: Estado.solido, aspecto: 'tierra', golpes },
    { id: 'hierba', estado: Estado.solido, aspecto: 'hierba', suelta: 'tierra' },
  ];
  const bloqueEn = (x: number, y: number, z: number) => cambios.get(`${x},${y},${z}`) ?? (y < 0 ? 1 : 0);
  const cubos: Cubos = { bloqueEn, poner: (x, y, z, b) => { cambios.set(`${x},${y},${z}`, b); return true; } };
  const mochila = new Mochila(), pies = { x: 0.1, y: 0, z: 0.1 };
  const manos = new Manos(cubos, (x, y, z) => bloques[bloqueEn(x, y, z)].estado, bloques, mochila, (c) => toca(c, pies, 0.46, 1.75));
  const romper: Accion = { sigue: false, toque: false }, poner: Accion = { sigue: false, toque: false };
  const mirar = (z: number, s: number) => {
    const l = Math.hypot(1.6, z);
    for (let i = 0; i < Math.round(s * 60); i++) manos.avanzar(1 / 60, { x: 0.1, y: 1.6, z: 0.1 }, { x: 0, y: -1.6 / l, z: z / l }, romper, poner);
  };
  return { cuantos: () => cambios.size, mochila, manos, romper, poner, mirar };
}

test('romper: hacen falta los golpes de la ficha, da el bloque y sigue solo con el siguiente', () => {
  const t = taller();
  t.romper.toque = true; t.mirar(-1.5, 0.3);
  assert.ok(t.cuantos() === 0 && t.manos.roto === 0.5 && !t.romper.toque);
  t.romper.toque = true; t.mirar(-1.5, 0.3);
  assert.ok(t.cuantos() === 1 && t.mochila.enMano?.id === 'tierra' && t.mochila.enMano.cantidad === 1);
  t.romper.sigue = true; t.mirar(-1.5, 2);
  assert.ok(t.mochila.enMano!.cantidad >= 4);
  const roca = taller(null);
  roca.romper.sigue = true; roca.mirar(-1.5, 2);
  assert.equal(roca.cuantos(), 0);
});

test('poner: un toque, un cubo; gasta la mochila y no se pone encima del jugador', () => {
  const t = taller();
  for (let i = 0; i < 3; i++) t.mochila.guardar('tierra');
  t.poner.sigue = t.poner.toque = true; t.mirar(-1.5, 2);
  assert.ok(t.cuantos() === 1 && t.mochila.enMano!.cantidad === 2);
  t.mirar(-2.2, 2); // arrastrando la mira sale una fila, hasta gastar
  assert.ok(t.cuantos() === 3 && t.mochila.enMano === null);
  t.mochila.guardar('tierra');
  t.poner.sigue = false; t.mirar(0, 0.1);
  t.poner.toque = true; t.mirar(0, 0.5);
  assert.equal(t.cuantos(), 3);
});

test('la mochila junta los iguales, abre otro hueco al llenarse y avisa si no cabe', () => {
  const m = new Mochila(), total = m.ficha.huecos * m.ficha.porHueco;
  for (let i = 0; i < total; i++) assert.ok(m.guardar('tierra'));
  assert.ok(!m.guardar('tierra') && m.huecos.every((h) => h?.cantidad === m.ficha.porHueco));
  m.elegir(-1); assert.equal(m.elegido, m.ficha.rapidos - 1);
  m.elegir(m.elegido + 1); assert.equal(m.elegido, 0);
});

test('la mochila se guarda y se recupera; lo que no vale queda vacío', () => {
  const m = new Mochila(), existe = (id: string) => id !== 'viejo';
  for (const id of ['tierra', 'tierra', 'viejo', 'arena']) m.guardar(id);
  m.elegir(2);
  const n = new Mochila(); n.deTexto(m.aTexto(), existe);
  assert.deepEqual(n.huecos.slice(0, 4), [{ id: 'tierra', cantidad: 2 }, null, { id: 'arena', cantidad: 1 }, null]);
  assert.equal(n.elegido, 2);
  for (const malo of ['', 'null', '{}', '{"huecos":3}']) { n.deTexto(malo, existe); assert.equal(n.huecos[0]?.cantidad, 2); }
  n.deTexto('{"huecos":[{"id":"tierra","cantidad":-4},{"id":"tierra","cantidad":9999},5]}', existe);
  assert.deepEqual(n.huecos.slice(0, 3), [null, { id: 'tierra', cantidad: n.ficha.porHueco }, null]);
});

// --- Versión 0.1 ---

const lleno = (nivel: number, orilla = Infinity): EstadoEn => (x, y, z) =>
  y < 0 || (z < -8 && y < orilla) ? Estado.solido : y < nivel ? Estado.liquido : Estado.aire;

test('en el agua flota con la cabeza fuera, bucea y sube, y no se hace daño al caer', () => {
  const c = new Cuerpo(lleno(20), { x: 0.1, y: 12, z: 0.1 });
  let golpe = 0;
  for (let i = 0; i < 600; i++) { c.avanzar(nada, 0); golpe = Math.max(golpe, c.golpe); }
  assert.ok(c.nadando && c.pos.y < 5 && c.pos.y + c.alto > 5, `flota en ${c.pos.y}`);
  assert.equal(golpe, 0);
  const antes = c.pos.y; andar(c, { ...nada, agachar: true }, 1);
  assert.ok(c.pos.y < antes - 1);
  andar(c, { ...nada, saltar: true }, 4);
  assert.ok(c.nadando && c.pos.y + c.alto > 5 && c.pos.y < 5, 'Saltar no lo saca volando');
});

test('sale del agua con Saltar por una orilla de hasta 3 cubos, y solo si se pulsa', () => {
  for (const alto of [0, 1, 3]) {
    const c = new Cuerpo(lleno(20, 20 + alto), { x: 0.1, y: 3.6, z: 0.1 });
    andar(c, adelante, 3);
    assert.ok(c.pos.z > -2.1, 'sin saltar se queda en el agua');
    andar(c, { ...adelante, saltar: true }, 3);
    assert.ok(c.pos.z < -3 && c.pos.y >= (20 + alto) * CUBO - 1e-6, `orilla de ${alto}: ${c.pos.y}, ${c.pos.z}`);
  }
  const c = new Cuerpo(lleno(20, 25), { x: 0.1, y: 3.6, z: 0.1 });
  andar(c, { ...adelante, saltar: true }, 4);
  assert.ok(c.pos.z > -2.1, 'una de 5 no se sube');
});

test('hambre y sed bajan a su ritmo, vacías quitan vida y saciado se cura', () => {
  const c = new Constantes(), min = (n: number, grados = 20) => { for (let i = 0; i < n * 60; i++) c.avanzar(1, grados, 0); };
  min(10);
  assert.ok(Math.abs(c.sed - 50) < 1 && Math.abs(c.hambre - 75) < 1 && c.vida === 100);
  c.herir(40, 'un lobo'); c.tomar({ sed: 60 }); min(3);
  assert.equal(c.vida, 100);
  min(60);
  assert.ok(c.muerto && c.causa.startsWith('el hambre') || c.causa === 'la sed');
  c.revivir();
  assert.ok(!c.muerto && c.sed === 100);
});

test('el frío y el calor hacen daño, y la ropa quita el frío', () => {
  const con = (grados: number, abrigo: number) => { const c = new Constantes(); for (let i = 0; i < 400; i++) c.avanzar(1, grados, abrigo); return c; };
  assert.equal(con(0, 0).malestar, 0);
  assert.equal(con(-15, 0).malestar, -1); assert.ok(con(-15, 0).vida < 60);
  assert.equal(con(-15, 15).malestar, 0);
  assert.equal(con(60, 0).malestar, 1);
});

test('saltar no hace daño, y caer de alto sí', () => {
  const c = new Constantes(), v = (m: number) => Math.sqrt(2 * 24 * m);
  assert.equal(c.caida(v(3), 24), 0);
  assert.ok(Math.abs(c.caida(v(7), 24) - 30) < 0.01);
});

test('lo que cae al suelo se junta, baja, se recoge lo que cabe y el bulto más viejo deja sitio', () => {
  const s = new Suelo(suelo), m = new Mochila(), lejos = { x: 50, y: 0, z: 50 }, guardar = (x: { id: string; cantidad: number }) => m.meter(x.id, x.cantidad);
  s.soltar({ id: 'tronco', cantidad: 150 }, { x: 1, y: 3, z: 1 }); s.soltar({ id: 'tronco', cantidad: 5 }, { x: 1.2, y: 3, z: 1 });
  assert.equal(s.cosas.length, 1);
  for (let i = 0; i < 60; i++) s.avanzar(1 / 30, lejos, guardar);
  assert.equal(s.cosas[0].en.y, 0);
  s.avanzar(0.1, { x: 1, y: 0, z: 1 }, guardar);
  assert.equal(m.cuantos('tronco'), 155); assert.equal(s.cosas.length, 0);
  for (let i = 0; i < 4; i++) s.dejarBulto([{ id: `b${i}`, cantidad: 1 }], lejos);
  assert.deepEqual(s.bultos.map((b) => b.lleva[0].id), ['b1', 'b2', 'b3']);
  const otro = new Suelo(suelo); otro.deDatos(JSON.parse(JSON.stringify(s.datos())), (id) => id !== 'b2');
  assert.equal(otro.bultos.length, 2);
  otro.deDatos([null, {}, { en: { x: 1 } }], () => true);
  assert.equal(otro.bultos.length, 2);
});

test('la mochila saca lo que se pide o nada, y los útiles se gastan con el uso', () => {
  const m = new Mochila();
  m.meter('palo', 300); assert.equal(m.cuantos('palo'), 300);
  assert.ok(!m.sacar('palo', 301)); assert.equal(m.cuantos('palo'), 300);
  assert.ok(m.sacar('palo', 299)); assert.equal(m.cuantos('palo'), 1);
  assert.ok(!m.desgastar(2)); 
  const otra = new Mochila(); otra.deTexto(m.aTexto(), () => true);
  assert.ok(otra.desgastar(2) && otra.enMano === null);
});

test('volar atraviesa cubos y, al dejarlo, no se queda dentro de nada', () => {
  const c = nuevo(suelo);
  c.vuela = true;
  andar(c, { ...nada, agachar: true }, 0.05); // baja y se mete en el suelo
  assert.ok(c.pos.y < 0.3 && !c.enSuelo);
  andar(c, { ...adelante, saltar: true }, 1);
  assert.ok(c.pos.y > 7 && c.pos.z < -7);
  c.vuela = false; c.pos.y = -2;
  assert.ok(c.desatascar());
  assert.equal(c.pos.y, 0);
});

test('al aparecer donde hay un árbol se pone al lado, y si la zona no ha llegado, espera', () => {
  const tronco: EstadoEn = (x, y, z) => (y < 0 || (Math.abs(x) < 3 && Math.abs(z) < 3 && y < 60) ? Estado.solido : Estado.aire);
  const c = new Cuerpo(tronco, { x: 0.1, y: 0, z: 0.1 });
  assert.ok(c.desatascar(() => 0));
  assert.equal(c.pos.y, 0); assert.ok(Math.hypot(c.pos.x, c.pos.z) > 0.7 && c.cabe(c.pos.x, 0, c.pos.z));
  assert.equal(new Cuerpo((x) => (x > 0 ? Estado.sinCargar : Estado.aire), { x: 0.1, y: 5, z: 0.1 }).desatascar(), false);
});

test('correr ×5 va cinco veces más rápido y sin daño no baja nada', () => {
  const c = nuevo(suelo); c.veloz = 5; andar(c, { ...adelante, correr: true }, 2);
  assert.ok(Math.abs(Math.hypot(c.vel.x, c.vel.z) - 30) < 0.1);
  const v = new Constantes(); v.intocable = true; v.herir(500, 'un lobo');
  for (let i = 0; i < 9000; i++) v.avanzar(1, -40, 0);
  assert.deepEqual([v.vida, v.hambre, v.sed], [100, 100, 100]);
});

test('la caída tras aparecer o dejar de volar no hace daño, y la siguiente sí', () => {
  const cae = (c: Cuerpo) => { let golpe = 0; for (let i = 0; i < 300; i++) { c.avanzar(nada, 0); golpe = Math.max(golpe, c.golpe); } return golpe; };
  const c = new Cuerpo(suelo, { x: 0.1, y: 20, z: 0.1 });
  assert.equal(cae(c), 0);
  c.pos.y = 20; c.enSuelo = false; assert.ok(cae(c) > 20);
  c.vuela = true; andar(c, { ...nada, saltar: true }, 2); c.vuela = false;
  assert.ok(c.pos.y > 10); assert.equal(cae(c), 0);
  c.pos.y = 20; c.enSuelo = false; assert.ok(cae(c) > 20);
});
