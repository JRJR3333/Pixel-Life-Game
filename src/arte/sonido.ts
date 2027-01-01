// Hace sonar las fichas de sonidos.ts con Web Audio. El navegador no deja sonar nada hasta el primer toque.
import type { Punto } from '../comun/puerta.ts';
import { capasDe, componer, type Efecto, EFECTOS, type Familia, familiaDe, type Nota, seguirPeligro, type Voz, vozDe } from './sonidos.ts';

export interface EstadoSonido {
  /** 0 medianoche, 0,5 mediodía. */
  hora: number;
  /** De 0 a 1: bajo tierra, lluvia, altura de montaña, agua cerca y fuego cerca. */
  hondura: number; lluvia: number; altura: number; agua: number; fuego: number;
  /** De 0 a 100. */
  peligro: number;
}
export interface Sonido {
  /** Dentro de un toque o una tecla. Se puede llamar siempre: si ya suena, no hace nada. */
  activar(): void;
  /** Silencio inmediato y sin gastar batería hasta el siguiente `activar`, que empieza de cero. */
  callar(): void;
  oyente(p: Punto, giro: number): void;
  material(que: 'paso' | 'golpe' | 'romper' | 'poner', aspecto: string, p?: Punto): void;
  voz(figura: string, animo: 'tranquilo' | 'alerta' | 'herido', p: Punto, edad?: number): void;
  efecto(cual: string, p?: Punto): void;
  actualizar(estado: EstadoSonido, dt: number): void;
  volumen(de: 'musica' | 'efectos' | 'ambiente', valor: number): void;
}

/** Sonidos sueltos a la vez; los que pasan de ahí no suenan. */
const VOCES_A_LA_VEZ = 20;
/** Metros a los que ya no se oye nada. */
const LEJOS = 32;
const GOLPES = { paso: [0.22, 0.8, 0], golpe: [0.45, 1, 0], romper: [0.7, 0.85, 1], poner: [0.55, 0.7, 0] } as const;
/** Volumen de partida de cada canal, para que se oigan equilibrados. */
const MEZCLA = { musica: 0.5, efectos: 0.9, ambiente: 0.5 };
const MIN = 0.0001;

/** Lo que suena, con el audio ya abierto. Aparte, para poder probarlo sin altavoz. */
export function montar(ctx: BaseAudioContext) {
  const salida = ctx.createDynamicsCompressor();
  salida.threshold.value = -14;
  salida.connect(ctx.destination);
  const canal = (v: number, a: AudioNode = salida) => { const g = ctx.createGain(); g.gain.value = v; g.connect(a); return g; };
  const canales = { musica: canal(MEZCLA.musica), efectos: canal(MEZCLA.efectos), ambiente: canal(MEZCLA.ambiente) };
  const ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), datos = ruido.getChannelData(0);
  for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;

  let sonando = 0;
  const oye = { x: 0, y: 0, z: 0, giro: 0 };
  /** Salida para algo que suena en un sitio; null si no se va a oír. */
  const lugar = (p: Punto | undefined, destino: AudioNode): AudioNode | null => {
    if (sonando >= VOCES_A_LA_VEZ) return null;
    if (!p) return destino;
    const dx = p.x - oye.x, dy = p.y - oye.y, dz = p.z - oye.z, d = Math.hypot(dx, dy, dz);
    if (d > LEJOS) return null;
    const lado = ctx.createStereoPanner(), cerca = canal((1 - d / LEJOS) ** 2, destino);
    // Derecha del que mira: con giro 0 mira a -z y su derecha es +x.
    lado.pan.value = (0.8 * (dx * Math.cos(oye.giro) - dz * Math.sin(oye.giro))) / Math.max(d, 1.5);
    lado.connect(cerca);
    return lado;
  };
  /** Arranca una fuente y la cuenta mientras suena. */
  const lanzar = (f: AudioScheduledSourceNode, t: number, dura: number) => {
    f.start(t); f.stop(t + dura);
    sonando++;
    f.onended = () => { sonando--; };
  };
  /** Sube en `ataque` y se apaga en `dura`. */
  const forma = (g: AudioParam, t: number, fuerza: number, ataque: number, dura: number) => {
    g.setValueAtTime(MIN, t);
    g.linearRampToValueAtTime(fuerza, t + ataque);
    g.exponentialRampToValueAtTime(MIN, t + dura);
  };
  const soplo = (a: AudioNode, t: number, hz: number, q: number, fuerza: number, dura: number, tipo: BiquadFilterType = 'bandpass', ataque = 0.004) => {
    const f = ctx.createBufferSource(), filtro = ctx.createBiquadFilter(), g = ctx.createGain();
    f.buffer = ruido; f.loop = true; f.loopStart = Math.random();
    filtro.type = tipo; filtro.frequency.value = hz; filtro.Q.value = q;
    forma(g.gain, t, fuerza, ataque, dura);
    f.connect(filtro).connect(g).connect(a);
    lanzar(f, t, dura);
  };
  const tono = (a: AudioNode, t: number, onda: OscillatorType, hz: number, hasta: number, fuerza: number, dura: number, ataque = 0.004) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = onda;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(hasta, t + dura);
    forma(g.gain, t, fuerza, ataque, dura);
    o.connect(g).connect(a);
    lanzar(o, t, dura);
    return o;
  };

  const golpear = (f: Familia, que: keyof typeof GOLPES, p?: Punto) => {
    const a = lugar(p, canales.efectos);
    if (!a) return;
    const [fuerza, agudo, rompe] = GOLPES[que], v = 0.88 + Math.random() * 0.24, t = ctx.currentTime;
    soplo(a, t, f.ruido * agudo * v, f.estrecho, fuerza * 4.5, f.dura * (que === 'paso' ? 0.8 : 1.2));
    if (f.fuerza) tono(a, t, 'triangle', f.toque * agudo * v, f.toque * agudo * v * 0.6, fuerza * f.fuerza * 1.8, f.suena * 1.8);
    if (rompe) for (let i = 0; i < f.granos; i++) soplo(a, t + 0.03 + Math.random() * 0.17, f.ruido * (0.8 + Math.random() * 0.9), f.estrecho * 1.5, fuerza * (0.7 + Math.random() * 0.7), f.dura * 0.7);
  };

  const hablar = (v: Voz, a: AudioNode, agudo: number) => {
    let t = ctx.currentTime;
    for (let s = 0; s < v.silabas; s++) {
      const k = agudo * (0.92 + Math.random() * 0.16), dura = v.dura * (0.85 + Math.random() * 0.3);
      if (v.aire > 0) soplo(a, t, v.boca, 1, v.volumen * v.aire * 1.6, dura, 'bandpass', dura * 0.2);
      if (v.aire < 1) {
        const boca = ctx.createBiquadFilter();
        boca.type = 'lowpass'; boca.Q.value = 3; boca.frequency.value = v.boca * k;
        boca.connect(a);
        const o = tono(boca, t, v.onda, v.de * k, v.a * k, v.volumen * (1 - v.aire), dura, Math.min(0.06, dura * 0.25));
        if (v.tiembla[0]) {
          const temblor = ctx.createOscillator(), cuanto = ctx.createGain();
          temblor.frequency.value = v.tiembla[0]; cuanto.gain.value = v.de * k * v.tiembla[1];
          temblor.connect(cuanto).connect(o.frequency);
          temblor.start(t); temblor.stop(t + dura);
        }
      }
      t += dura + v.pausa;
    }
  };

  const hacer = (e: Efecto, a: AudioNode) => {
    const t = ctx.currentTime;
    for (const [hz, c, d] of e.notas ?? []) tono(a, t + c, e.onda ?? 'sine', hz, hz * 0.995, e.volumen, d, 0.01);
    for (const [hz, c, d] of e.ruidos ?? []) soplo(a, t + c, hz, 0.8, e.volumen * (d > 1 ? 5 : 1.8), d, d > 1 ? 'lowpass' : 'bandpass', d > 1 ? 0.08 : 0.004);
  };

  // --- Ambiente: ruidos que no paran y cantos sueltos ---
  const continuo = (hz: number, q: number, tipo: BiquadFilterType) => {
    const f = ctx.createBufferSource(), filtro = ctx.createBiquadFilter(), g = canal(0, canales.ambiente);
    f.buffer = ruido; f.loop = true;
    filtro.type = tipo; filtro.frequency.value = hz; filtro.Q.value = q;
    f.connect(filtro).connect(g);
    f.start();
    return { g: g.gain, hz: filtro.frequency };
  };
  const viento = continuo(320, 0.8, 'bandpass'), lluvia = continuo(2800, 0.35, 'bandpass'), agua = continuo(650, 0.7, 'bandpass'), fuego = continuo(260, 0.5, 'lowpass');
  /** Casualidades por segundo. */
  const pasa = (veces: number, dt: number) => Math.random() < veces * dt;
  let tiempo = 0;
  const ambiente = (e: EstadoSonido, dt: number) => {
    const t = ctx.currentTime, fuera = 1 - e.hondura, luz = Math.sin((e.hora - 0.25) * Math.PI * 2);
    const a = (g: AudioParam, v: number) => g.setTargetAtTime(v, t, 0.6);
    a(viento.g, fuera * (0.05 + 0.4 * e.altura + 0.15 * e.lluvia) * (0.75 + 0.25 * Math.sin(tiempo * 0.37)));
    a(viento.hz, 300 + 160 * Math.sin(tiempo * 0.23) + 200 * e.altura);
    a(lluvia.g, e.lluvia * (0.05 + 0.2 * fuera));
    a(agua.g, e.agua * 0.22 * (0.85 + 0.15 * Math.sin(tiempo * 1.7)));
    a(agua.hz, 620 + 120 * Math.sin(tiempo * 0.9));
    a(fuego.g, e.fuego * 0.35);
    if (sonando >= VOCES_A_LA_VEZ / 2) return;
    const lado = () => { const p = ctx.createStereoPanner(); p.pan.value = Math.random() * 1.6 - 0.8; p.connect(canal(0.25 + Math.random() * 0.35, canales.ambiente)); return p; };
    if (e.fuego > 0 && pasa(9 * e.fuego, dt)) soplo(lado(), t, 1500 + Math.random() * 2500, 2, 0.9 * e.fuego, 0.03);
    if (fuera > 0.6 && e.lluvia < 0.4) {
      if (luz > 0.1 && pasa(0.16, dt)) hablar({ ...vozDe('pajaro', 'tranquilo')!, silabas: 2 + Math.floor(Math.random() * 5), volumen: 0.35 }, lado(), 0.7 + Math.random() * 0.6);
      if (luz < -0.15 && pasa(0.7, dt)) { const s = lado(), hz = 3900 + Math.random() * 500; for (let i = 0; i < 3; i++) tono(s, t + i * 0.055, 'sine', hz, hz, 0.12, 0.045); }
    }
    if (e.hondura > 0.5 && pasa(0.3, dt)) { const s = lado(), hz = 900 + Math.random() * 900; for (let i = 0; i < 4; i++) tono(s, t + i * 0.21, 'sine', hz * 0.8, hz, 0.4 * 0.45 ** i, 0.09); }
  };

  // --- Música ---
  const calma = canal(1, canales.musica), grave = canal(0, canales.musica), tambor = canal(0, canales.musica);
  const filtroGrave = ctx.createBiquadFilter();
  filtroGrave.type = 'lowpass'; filtroGrave.frequency.value = 220;
  filtroGrave.connect(grave);
  // Dos notas casi iguales chocan despacio: eso es lo que inquieta.
  for (const [hz, v] of [[73.4, 0.3], [77.2, 0.16], [36.7, 0.35]]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = hz;
    o.connect(canal(v, filtroGrave));
    o.start();
  }
  const tocar = (n: Nota, t: number) => {
    if (n.quien === 'cuerda') { tono(calma, t, 'triangle', n.hz, n.hz, 0.16, n.dura); tono(calma, t, 'sine', n.hz * 2, n.hz * 2, 0.05, n.dura * 0.5); return; }
    const ataque = Math.min(0.12, n.dura * 0.3);
    tono(calma, t, 'sine', n.hz, n.hz * 0.998, 0.2, n.dura + 0.25, ataque);
    tono(calma, t, 'triangle', n.hz * 2, n.hz * 2, 0.025, n.dura, ataque);
    soplo(calma, t, n.hz * 2, 6, 0.05, n.dura, 'bandpass', ataque);
  };
  const parche = (t: number, hz: number, fuerza: number) => { tono(tambor, t, 'sine', hz * 1.6, hz, fuerza, 0.28); soplo(tambor, t, 500, 0.7, fuerza * 0.25, 0.05); };
  /** Golpes de tambor en medio compás de seis: tono y fuerza. */
  const RITMO: ([number, number] | null)[] = [[62, 1], null, [92, 0.45], [62, 0.8], [92, 0.4], [120, 0.35]];

  let oido = 0, pieza = componer(1), numero = 1, empieza = ctx.currentTime + 3, nota = 0, golpe = 0, cuandoGolpe = 0;
  const musica = (peligro: number, dt: number) => {
    const t = ctx.currentTime;
    oido = seguirPeligro(oido, peligro, dt);
    const c = capasDe(oido);
    calma.gain.setTargetAtTime(c.calma, t, 0.15);
    grave.gain.setTargetAtTime(c.grave * 0.55, t, 0.15);
    filtroGrave.frequency.setTargetAtTime(180 + 340 * c.tambor, t, 0.3);
    tambor.gain.setTargetAtTime(c.tambor * 0.9, t, 0.15);
    // Se apunta lo que toca en las próximas décimas: así una imagen lenta no descuadra el ritmo.
    const hasta = t + 0.3;
    if (c.calma === 0) {
      // Con peligro la pieza se deja; al pasar, silencio y otra nueva.
      if (nota || empieza < t + 12) { pieza = componer(++numero); nota = 0; }
      empieza = Math.max(empieza, t + 12);
    } else {
      while (nota < pieza.notas.length && empieza + pieza.notas[nota].cuando < hasta) {
        const n = pieza.notas[nota++], cuando = empieza + n.cuando;
        if (cuando > t - 0.1) tocar(n, Math.max(cuando, t));
      }
      if (t > empieza + pieza.dura) {
        // Suena a ratos: entre pieza y pieza se oye el mundo.
        pieza = componer(++numero); nota = 0; empieza = t + 50 + Math.random() * 60;
      }
    }
    if (c.tambor > 0) {
      const paso = 0.27 - 0.06 * c.tambor;
      if (cuandoGolpe < t) cuandoGolpe = t + 0.02;
      while (cuandoGolpe < hasta) { const g = RITMO[golpe++ % RITMO.length]; if (g) parche(cuandoGolpe, ...g); cuandoGolpe += paso; }
    }
  };

  return {
    canales, oye, lugar, golpear, hablar, hacer,
    actualizar(e: EstadoSonido, dt: number) { tiempo += dt; ambiente(e, dt); musica(e.peligro, dt); },
  };
}

export function crearSonido(): Sonido {
  let ctx: AudioContext | null = null, s: ReturnType<typeof montar> | null = null, fallo = false;
  const volumenes = { musica: 1, efectos: 1, ambiente: 1 };
  /** Pausado, el reloj del audio no corre: nada se acumula para luego. */
  const vivo = () => (s && ctx?.state === 'running' ? s : null);
  const poner = (de: keyof typeof volumenes) => { if (s && ctx) s.canales[de].gain.setTargetAtTime(MEZCLA[de] * volumenes[de], ctx.currentTime, 0.05); };
  let atento = false;
  /** Fuera de la página, silencio y sin gastar batería. Callado no hay nada que reanudar. */
  const alOcultar = () => { void (document.hidden ? ctx?.suspend() : ctx?.resume())?.catch(() => {}); };
  return {
    activar() {
      if (fallo) return;
      try {
        if (!ctx) {
          const nuevo = new AudioContext({ latencyHint: 'interactive' });
          ctx = nuevo;
          s = montar(nuevo);
          if (!atento) { atento = true; document.addEventListener('visibilitychange', alOcultar); }
          for (const de of ['musica', 'efectos', 'ambiente'] as const) poner(de);
        }
        if (ctx.state !== 'running') void ctx.resume().catch(() => {});
      } catch (error) {
        // Sin sonido se juega igual.
        console.error('Sin sonido:', error);
        fallo = true; s = null;
      }
    },
    callar() {
      // Se tira entero: así el siguiente mundo empieza sin restos de este.
      void ctx?.close().catch(() => {});
      ctx = s = null;
    },
    oyente(p, giro) { if (s) Object.assign(s.oye, { x: p.x, y: p.y, z: p.z, giro }); },
    material(que, aspecto, p) { vivo()?.golpear(familiaDe(aspecto), que, p); },
    voz(figura, animo, p, edad = 1) {
      const v = vozDe(figura, animo), v2 = vivo(), a = v && v2?.lugar(p, v2.canales.efectos);
      // Las crías, más agudas.
      if (v && v2 && a) v2.hablar(v, a, 1 + 0.7 * (1 - edad));
    },
    efecto(cual, p) {
      const e: Efecto | undefined = Object.hasOwn(EFECTOS, cual) ? EFECTOS[cual as keyof typeof EFECTOS] as Efecto : undefined, v = vivo(), a = e && v?.lugar(p, v.canales.efectos);
      if (e && v && a) v.hacer(e, a);
    },
    actualizar(estado, dt) { vivo()?.actualizar(estado, dt); },
    volumen(de, valor) { volumenes[de] = Math.min(Math.max(valor, 0), 1); poner(de); },
  };
}
