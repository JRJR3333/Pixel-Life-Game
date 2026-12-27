import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearSucesos, CUBO, DIA, MUNDO, type Entorno, type MapaSucesos } from '../comun/puerta.ts';
import { FUEGO, LIQUIDOS } from './ajustes.ts';
import { crearArbol, bloqueDeArbol } from './arboles.ts';
import { lluviaEn } from './clima.ts';
import { BLOQUES, numeroDeBloque as num } from './fichas.ts';
import { crearMateria } from './materia.ts';
import { azar } from './ruido.ts';

const S = 300; // suelo del mundo de prueba: piedra por debajo
const { lado: L, mar: MAR } = MUNDO;

function mundo(guardado: unknown = null, cambiados = new Map<string, number>(), suelo = S, dados = 5) {
  const sucesos = crearSucesos(), caidos: MapaSucesos['cae'][] = [];
  sucesos.escuchar('cae', (c) => caidos.push(c));
  const llave = (x: number, y: number, z: number) => `${x & (L - 1)},${y},${z & (L - 1)}`;
  const bloqueEn = (x: number, y: number, z: number) => cambiados.get(llave(x, y, z)) ?? (y < suelo ? num('piedra') : 0);
  let entregas = 0;
  const poner = (x: number, y: number, z: number, n: number) => {
    const antes = bloqueEn(x, y, z);
    if (antes === n) return false;
    cambiados.set(llave(x, y, z), n);
    sucesos.emitir('cubo', { x, y, z, antes, ahora: n });
    return true;
  };
  const reloj = { segundos: 0, dia: 0, hora: 0.5, luz: 1 }, jugador = { x: 25, y: suelo * CUBO, z: 25 };
  const entorno: Entorno = {
    semilla: 'prueba', reloj, sucesos, jugador, estadoEn: (x, y, z) => BLOQUES[bloqueEn(x, y, z)].estado, sueloEn: (x, z) => { let y = suelo; while (BLOQUES[bloqueEn(x, y, z)].estado === 1) y++; return y; },
    cubos: { bloqueEn, poner, ponerVarios: (c) => { entregas++; for (const { x, y, z, bloque } of c) poner(x, y, z, bloque); } },
    materia: null, vida: null, historia: null,
  };
  let tirada = 0;
  const materia = crearMateria(entorno, guardado, () => azar(tirada++, dados, 9) / 4294967296);
  return {
    materia, sucesos, reloj, jugador, caidos, cambiados,
    pon: (x: number, y: number, z: number, id: string) => poner(x, y, z, num(id)),
    es: (x: number, y: number, z: number) => BLOQUES[bloqueEn(x, y, z)].id,
    pasar: (segundos: number) => { for (let i = 0; i < segundos * 10; i++) materia.avanzar(0.1001); },
    cuenta: (id: RegExp) => [...cambiados.values()].filter((n) => id.test(BLOQUES[n].id)).length,
    get entregas() { return entregas; },
  };
}

test('la arena cae hasta el suelo, con toda la columna; la piedra no', () => {
  const m = mundo();
  m.pon(5, S + 9, 5, 'piedra');
  for (let y = 10; y < 14; y++) m.pon(5, S + y, 5, 'arena');
  m.pasar(1);
  assert.equal(m.es(5, S + 10, 5), 'arena');
  m.pon(5, S + 9, 5, 'aire');
  m.pasar(3);
  for (let y = 0; y < 4; y++) assert.equal(m.es(5, S + y, 5), 'arena');
  assert.equal(m.cuenta(/arena/), 4);
  m.pon(9, S + 5, 9, 'piedra');
  m.pasar(1);
  assert.equal(m.es(9, S + 5, 9), 'piedra');
});

test('la tierra aguanta cuatro cubos hacia fuera y el quinto cae', () => {
  const m = mundo();
  for (let y = 0; y < 4; y++) m.pon(0, S + y, 0, 'piedra');
  for (let x = 1; x <= 5; x++) m.pon(x, S + 3, 0, 'tierra');
  m.pasar(2);
  for (let x = 1; x <= 4; x++) assert.equal(m.es(x, S + 3, 0), 'tierra', `cubo ${x}`);
  assert.equal(m.es(5, S + 3, 0), 'aire');
  assert.equal(m.es(5, S, 0), 'tierra');
});

test('el agua avanza once cubos, cae sin perder fuerza y se seca al tapar la fuente', () => {
  const m = mundo();
  m.pon(0, S, 0, 'agua');
  m.pasar(10);
  assert.equal(m.es(11, S, 0), 'agua_1');
  assert.equal(m.es(12, S, 0), 'aire');
  assert.equal(m.cuenta(/^agua/), 12 * 12 + 11 * 11);
  m.pon(0, S, 0, 'piedra');
  m.pasar(30);
  assert.equal(m.cuenta(/^agua/), 0);

  const alto = mundo();
  alto.pon(0, S + 20, 0, 'agua');
  alto.pasar(20);
  assert.equal(alto.es(0, S, 0), 'agua_11');
  assert.equal(alto.es(1, S + 10, 0), 'aire');
  assert.equal(alto.es(10, S, 0), 'agua_1');

  const puente = mundo();
  for (let x = 0; x < 6; x++) puente.pon(x, S + 5, 0, 'piedra');
  puente.pon(0, S + 6, 0, 'agua');
  puente.pasar(10);
  assert.match(puente.es(4, S + 6, 0), /^agua/);
  puente.pon(3, S + 5, 0, 'aire');
  puente.pasar(20);
  assert.equal(puente.es(4, S + 6, 0), 'aire', 'sin suelo debajo, el agua cae y no pasa de largo');
});

test('el agua quieta no se agota: un hueco entre dos fuentes se vuelve a llenar', () => {
  const m = mundo();
  for (let x = 0; x < 3; x++) m.pon(x, S - 1, 0, 'agua');
  m.pasar(1);
  m.pon(1, S - 1, 0, 'aire');
  m.pasar(1);
  assert.equal(m.es(1, S - 1, 0), 'agua');
});

test('la lava avanza cinco cubos y se vuelve piedra al tocar el agua', () => {
  const m = mundo();
  m.pon(0, S, 0, 'lava');
  m.pasar(15);
  assert.equal(m.es(5, S, 0), 'lava_1');
  assert.equal(m.es(6, S, 0), 'aire');
  m.pon(8, S, 0, 'agua');
  m.pasar(15);
  assert.ok(m.cuenta(/piedra_oscura/) > 0);
  for (let x = -12; x < 20; x++) for (let z = -12; z < 12; z++) if (/^lava/.test(m.es(x, S, z)))
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) assert.doesNotMatch(m.es(x + a, S, z + b), /^agua/);
});

test('60 incendios en un prado se apagan solos, sin pasar del tope, y dejan tierra', () => {
  let peor = 0, suma = 0;
  for (let n = 0; n < 60; n++) {
    const m = mundo(null, new Map(), S, n);
    m.jugador.x = 1000; // lejos, para que no rebrote mientras se mira
    for (let x = -26; x <= 26; x++) for (let z = -26; z <= 26; z++) m.cambiados.set(`${x & (L - 1)},${S - 1},${z & (L - 1)}`, num('hierba'));
    assert.ok(m.materia.encender(0, S, 0));
    let t = 0;
    while (m.cuenta(/fuego/)) { m.pasar(5); assert.ok((t += 5) < 200, 'no se apaga'); }
    const quemados = m.cuenta(/^tierra$/);
    peor = Math.max(peor, quemados); suma += quemados;
    assert.ok(quemados <= FUEGO.maximo);
  }
  assert.ok(suma / 60 > 5 && suma / 60 < 200, `media ${suma / 60}, peor ${peor}`);
  console.log('incendios', suma / 60, peor);
});

test('el agua apaga el fuego y las brasas; las brasas no contagian ni se apagan solas', () => {
  const m = mundo();
  m.pon(0, S, 0, 'brasas');
  m.pon(1, S, 0, 'paja');
  m.pasar(30);
  assert.equal(m.es(0, S, 0), 'brasas');
  assert.equal(m.es(1, S, 0), 'paja');
  assert.equal(m.materia.encender(9, S, 9), false);
  m.pon(0, S, 2, 'agua');
  m.pasar(3);
  assert.equal(m.es(0, S, 0), 'ceniza');
  assert.equal(m.materia.encender(1, S, 0), false);
});

const plantar = (m: ReturnType<typeof mundo>, x0: number, z0: number, r: number) => {
  const a = crearArbol(x0, S, z0, false, r);
  for (let y = 0; y < a.cima - S; y++) for (let z = -a.radio; z <= a.radio; z++) for (let x = -a.radio; x <= a.radio; x++) {
    const b = bloqueDeArbol(a, x, y, z), k = `${(x0 + x) & (L - 1)},${S + y},${(z0 + z) & (L - 1)}`;
    if (b && !m.cambiados.has(k)) m.cambiados.set(k, b);
  }
  return a;
};

test('al cortar la base, el árbol cae entero, suelta su madera y no se lleva al de al lado', () => {
  const m = mundo();
  plantar(m, 0, 0, 12345);
  const solo = m.cuenta(/^hojas/);
  plantar(m, 14, 0, 999);
  const maderaDos = m.cuenta(/^tronco/);
  for (const [x, z] of [[0, 0], [1, 0], [0, 1]]) m.pon(x, S + 1, z, 'aire');
  m.pasar(3);
  assert.equal(m.cuenta(/^tronco/), maderaDos - 3, 'con un cubo de tronco, aguanta');
  m.pon(1, S + 1, 1, 'aire');
  m.pasar(5);
  assert.equal(m.es(0, S + 5, 0), 'aire');
  const suelta = m.caidos.reduce((s, c) => s + c.cantidad, 0), quedan = m.cuenta(/^tronco/);
  // El tocón de abajo, de 2 × 2, sigue en el suelo.
  assert.equal(m.es(0, S, 0), 'tronco');
  assert.equal(suelta, maderaDos - 4 - quedan);
  assert.ok(m.cuenta(/^hojas/) > solo * 0.5, 'el vecino conserva sus hojas');
  assert.equal(m.es(14, S + 1, 0), 'tronco');
});

/** Hojas que no llegan a ninguna madera pasando de hoja en hoja, también en diagonal. */
function sueltas(m: ReturnType<typeof mundo>): number {
  const hojas = new Set<string>(), pila: string[] = [];
  for (const [k, n] of m.cambiados) {
    if (/^hojas/.test(BLOQUES[n].id)) hojas.add(k);
    else if (/^tronco/.test(BLOQUES[n].id)) pila.push(k);
  }
  for (let k = pila.pop(); k; k = pila.pop()) {
    const [x, y, z] = k.split(',').map(Number);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const v = `${(x + a) & (L - 1)},${y + b},${(z + c) & (L - 1)}`;
      if (hojas.delete(v)) pila.push(v);
    }
  }
  return hojas.size;
}
/** Quita toda la madera de esas alturas, en los árboles plantados en esos sitios. */
const cortar = (m: ReturnType<typeof mundo>, capas: number[], en: [number, number][]) => {
  for (const c of capas) for (const [x, z] of en) for (let a = -4; a < 6; a++) for (let b = -4; b < 6; b++)
    if (/^tronco/.test(m.es(x + a, S + c, z + b))) m.pon(x + a, S + c, z + b, 'aire');
};

test('al talar no queda ninguna hoja en el aire: árboles sueltos de muchas formas', () => {
  for (let r = 1; r <= 25; r++) {
    const m = mundo();
    plantar(m, 0, 0, azar(r, 1, 2));
    cortar(m, [3, 4], [[0, 0]]);
    m.pasar(20);
    assert.equal(m.cuenta(/^hojas/), 0, `árbol ${r}`);
  }
});

test('al talar varios árboles con las copas unidas no quedan hojas sin madera, en cualquier orden', () => {
  for (let r = 1; r <= 12; r++) {
    const m = mundo(), sitios: [number, number][] = [[0, 0], [11, 3], [4, 12], [22, 5]];
    sitios.forEach(([x, z], i) => plantar(m, x, z, azar(r, i, 3)));
    // El último se queda en pie.
    const caen = sitios.slice(0, 3);
    if (r % 2) cortar(m, [3, 4], caen);
    else for (const s of caen) { cortar(m, [2], [s]); m.pasar(0.3 * (r % 5)); }
    m.pasar(40);
    // Alguna forma de árbol nace con una masa de hojas aparte: esa no cuenta mientras el árbol siga en pie.
    const enPie = mundo();
    plantar(enPie, 22, 5, azar(r, 3, 3));
    assert.ok(sueltas(m) <= sueltas(enPie), `bosque ${r}: ${sueltas(m)} hojas sueltas`);
    assert.ok(m.cuenta(/^hojas/) > 200, 'el que sigue en pie conserva su copa');
  }
});

test('el lago de montaña se hiela y el del valle no; junto al calor no hiela', () => {
  for (const [alto, hiela] of [[MAR + 250, true], [MAR + 10, false]] as const) {
    const m = mundo(null, new Map(), alto);
    for (let x = 90; x < 110; x++) for (let z = 90; z < 110; z++) m.cambiados.set(`${x},${alto - 1},${z}`, num('agua'));
    m.pasar(400);
    assert.equal(m.cuenta(/^hielo$/) > 200, hiela, `a ${alto}: ${m.cuenta(/^hielo$/)}`);
  }
  const m = mundo();
  const frio = m.materia.clima.temperaturaEn({ x: 0, y: (S + 1) * CUBO, z: 0 });
  m.pon(0, S, 0, 'brasas');
  assert.ok(m.materia.clima.temperaturaEn({ x: 0, y: (S + 1) * CUBO, z: 0 }) > frio + 20);
});

test('la hierba rebrota junto a otra hierba', () => {
  const m = mundo();
  for (let x = 90; x < 110; x++) for (let z = 90; z < 110; z++) m.cambiados.set(`${x},${S - 1},${z}`, num(x < 100 ? 'hierba' : 'tierra'));
  m.pasar(DIA);
  assert.ok(m.cuenta(/^hierba$/) > 260, `${m.cuenta(/^hierba$/)}`);
});

test('se guarda a medias y sigue igual; un guardado viejo o vacío no falla', () => {
  const a = mundo();
  a.pon(0, S + 20, 0, 'agua');
  for (let x = 20; x < 30; x++) a.pon(x, S, 20, 'paja');
  a.materia.encender(20, S, 20);
  a.pasar(1);
  const b = mundo(JSON.parse(JSON.stringify(a.materia.guardar!())), new Map(a.cambiados));
  b.pasar(40);
  assert.equal(b.cuenta(/fuego/), 0);
  assert.equal(b.es(10, S, 0), 'agua_1');
  mundo({}).pasar(1);
  mundo({ llamas: [[5, 1, 0, 'ya_no_existe']], corrientes: [['nada', [1]]] }).pasar(2);
});

test('cada paso entrega sus cambios de una vez y respeta el tope', () => {
  const m = mundo();
  for (let x = 0; x < 40; x += 3) m.pon(x, S + 5, 0, 'agua');
  const antes = m.entregas, cambios = m.cambiados.size;
  m.pasar(0.2);
  assert.ok(m.entregas - antes <= 2);
  assert.ok(m.cambiados.size - cambios <= LIQUIDOS.porPaso);
});

test('llueve a ratos, igual para la misma semilla y nunca al empezar', () => {
  let lluvia = 0;
  for (let t = 0; t < DIA * 50; t += 50) { const v = lluviaEn(t, 'juan'); assert.ok(v >= 0 && v <= 1); lluvia += v / (DIA * 50 / 50); }
  assert.ok(lluvia > 0.1 && lluvia < 0.45, `${lluvia}`);
  for (let t = 0; t < 300; t += 10) assert.equal(lluviaEn(t, 'juan'), 0);
});

const usar = (m: ReturnType<typeof mundo>, id: string, opcion?: string) => m.materia.trucos!().find((t) => t.id === id)!.usar(opcion);

test('trucos del clima: mandan sobre lo automático, hielan, funden y no se guardan', () => {
  const m = mundo(), aqui = { x: 25, y: (S + 1) * CUBO, z: 25 }, { clima } = m.materia, normal = clima.temperaturaEn(aqui);
  usar(m, 'clima', 'tormenta');
  assert.equal(clima.lluvia, 1);
  usar(m, 'clima', 'no_existe');
  assert.equal(m.materia.trucos!()[0].elegida!(), 'tormenta');
  usar(m, 'clima', 'automatico');
  assert.equal(clima.lluvia, 0);
  usar(m, 'temperatura', 'helada');
  assert.ok(clima.temperaturaEn(aqui) <= 0);
  for (let x = 90; x < 110; x++) for (let z = 90; z < 110; z++) m.cambiados.set(`${x},${S - 1},${z}`, num('agua'));
  m.pasar(400);
  assert.ok(m.cuenta(/^hielo$/) > 200);
  usar(m, 'temperatura', 'calor');
  assert.ok(clima.temperaturaEn(aqui) >= 40);
  m.pasar(1000);
  assert.ok(m.cuenta(/^hielo$/) < 20);
  usar(m, 'temperatura', 'normal');
  assert.equal(clima.temperaturaEn(aqui), normal);
  assert.doesNotMatch(JSON.stringify(m.materia.guardar!()), /helada|tormenta|automatico/);
});

test('trucos del mundo: ponen cada cosa delante, y se puede apagar y secar', () => {
  const m = mundo();
  usar(m, 'poner_delante', 'arena');
  assert.equal(m.es(100, S + 8, 84), 'arena');
  m.pasar(3);
  assert.equal(m.es(100, S, 84), 'arena');
  // Andar hacia +x cambia lo que es «delante».
  for (let i = 0; i < 10; i++) { m.jugador.x += 0.2; m.pasar(0.1); }
  usar(m, 'poner_delante', 'agua');
  assert.equal(m.es(Math.floor(m.jugador.x / CUBO) + 16, S, 100), 'agua');
  m.pasar(5);
  assert.ok(m.cuenta(/^agua/) > 100);
  usar(m, 'quitar_fuentes');
  m.pasar(30);
  assert.equal(m.cuenta(/^agua/), 0);
  usar(m, 'poner_delante', 'fuego');
  assert.ok(m.cuenta(/^fuego$/) > 0);
  usar(m, 'apagar_fuegos');
  assert.equal(m.cuenta(/^fuego$/), 0);
  m.pasar(5);
  assert.equal(m.cuenta(/^fuego$/), 0);
});

test('truco «Ir a»: pide llevar al jugador, en metros', () => {
  const m = mundo(), viajes: MapaSucesos['llevar'][] = [];
  m.sucesos.escuchar('llevar', (v) => viajes.push(v));
  assert.equal(usar(m, 'ir_a', 'rio'), undefined);
  assert.equal(viajes.length, 1);
  assert.ok(viajes[0].en.x < L * CUBO && viajes[0].en.y >= MAR * CUBO && viajes[0].en.y < (MAR + 10) * CUBO);
});

test('con el día muy deprisa o veinte días de golpe, las reglas no se disparan', () => {
  const m = mundo();
  for (let x = 90; x < 110; x++) for (let z = 90; z < 110; z++) m.cambiados.set(`${x},${S - 1},${z}`, num('agua'));
  const antes = m.entregas;
  for (let i = 0; i < 100; i++) {
    m.reloj.segundos += 6; m.reloj.luz = i % 20 < 10 ? 1 : 0;
    m.materia.avanzar(0.1001);
    assert.ok(m.materia.clima.lluvia >= 0 && m.materia.clima.lluvia <= 1);
  }
  m.reloj.segundos += DIA * 20;
  m.materia.avanzar(0.1001);
  assert.ok(m.entregas - antes <= 101);
});
