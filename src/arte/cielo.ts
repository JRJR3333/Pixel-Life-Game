// Cielo, luz de cada hora, estrellas y nubes. Para cambiar un color basta con tocar MOMENTOS.
import { BackSide, BoxGeometry, Color, Mesh, type Object3D, ShaderMaterial, Vector3 } from 'three';
import type { Punto } from '../comun/puerta.ts';
import { escala } from './figuras.ts';

export interface Luz {
  /** Luz de hemisferio: color de arriba, de abajo y fuerza. */
  cielo: number; suelo: number; ambiente: number;
  /** Sol o luna: color, fuerza y hacia dónde está, con medida 1. */
  luz: number; fuerza: number; hacia: Punto;
  /** Color del horizonte y de la niebla. */
  fondo: number;
  /** Color en lo más alto. */
  cenit: number;
  /** 0 de día, 1 en noche cerrada. */
  noche: number;
}
type Momento = Pick<Luz, 'cielo' | 'suelo' | 'ambiente' | 'luz' | 'fuerza' | 'fondo' | 'cenit'>;

/** De noche se ve por dónde se anda, también en la pantalla de un móvil. */
const MOMENTOS: Record<'noche' | 'amanecer' | 'dia' | 'atardecer', Momento> = {
  noche: { cielo: 0x8296dc, suelo: 0x45456a, ambiente: 1.15, luz: 0xa9bcff, fuerza: 0.6, fondo: 0x222c55, cenit: 0x0e1436 },
  amanecer: { cielo: 0xf6d2c4, suelo: 0x8d7a86, ambiente: 1.5, luz: 0xffbd8c, fuerza: 1.1, fondo: 0xf4bfa3, cenit: 0x8197cc },
  dia: { cielo: 0xe4f2ff, suelo: 0x9a8f7c, ambiente: 1.4, luz: 0xffecca, fuerza: 2.7, fondo: 0xb2d5ec, cenit: 0x5594d2 },
  atardecer: { cielo: 0xf0b9b0, suelo: 0x80687e, ambiente: 1.45, luz: 0xff9c68, fuerza: 1.1, fondo: 0xec9a78, cenit: 0x6462a4 },
};
const GRIS: Momento = { cielo: 0xccd3de, suelo: 0x85838a, ambiente: 1.35, luz: 0xdfe4ec, fuerza: 0.5, fondo: 0x9aa6b6, cenit: 0x7b8799 };
/** El color del fondo bajo tierra, el mismo que usa Motor (0x07080b), en luz lineal. */
const HONDO = 'vec3(0.00212, 0.00243, 0.00335)';

const suave = (a: number, b: number, v: number) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
const COLORES = ['cielo', 'suelo', 'luz', 'fondo', 'cenit'] as const, FUERZAS = ['ambiente', 'fuerza'] as const;
function mezclar(a: Momento, b: Momento, t: number): Momento {
  const m = { ...a };
  for (const c of COLORES) m[c] = escala([a[c], b[c]], t);
  for (const c of FUERZAS) m[c] = a[c] + (b[c] - a[c]) * t;
  return m;
}

/** hora: 0 medianoche, 0,25 amanece, 0,5 mediodía, 0,75 anochece. nubes: de 0 a 1. */
export function luzDe(hora: number, nubes: number): Luz {
  const vuelta = (hora - 0.25) * Math.PI * 2, altura = Math.sin(vuelta);
  const borde = Math.cos(vuelta) > 0 ? MOMENTOS.amanecer : MOMENTOS.atardecer;
  let m = altura > 0 ? mezclar(borde, MOMENTOS.dia, suave(0.02, 0.38, altura)) : mezclar(borde, MOMENTOS.noche, suave(0.02, 0.3, -altura));
  const noche = suave(-0.05, 0.3, -altura);
  // Nublado: gris, y de noche solo un poco más oscuro.
  m = mezclar(m, mezclar(GRIS, { ...MOMENTOS.noche, ambiente: 1, fuerza: 0.25, fondo: 0x1c2342 }, noche), nubes * 0.85);
  // Al pasar del sol a la luna la fuerza baja a cero, para que las sombras no salten de lado.
  const fuerza = m.fuerza * suave(0, 0.09, Math.abs(altura)), signo = altura >= 0 ? 1 : -1;
  const x = Math.cos(vuelta) * signo, y = Math.max(altura * signo, 0.28), z = 0.38, largo = Math.hypot(x, y, z);
  return { ...m, fuerza, noche, hacia: { x: x / largo, y: y / largo, z: z / largo } };
}

export interface Cielo {
  readonly objeto: Object3D;
  /** Una vez por imagen. hondura: 0 al aire libre, 1 bajo tierra. */
  actualizar(camara: Punto, hora: number, nubes: number, hondura: number, segundos: number): void;
}

const FRAGMENTO = `
uniform vec3 fondo, cenit, solHacia, solColor;
uniform float noche, nubes, hondura, tiempo, alba;
varying vec3 vHacia;
float azar(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y);
}
// Distancia al centro de un astro, contada en puntos cuadrados.
float astro(vec3 d, vec3 hacia, out vec2 punto) {
  vec3 lado = normalize(cross(hacia, vec3(0.0, 0.0, 1.0))), alto = cross(lado, hacia);
  punto = floor(vec2(dot(d, lado), dot(d, alto)) * 110.0) + 0.5;
  return dot(d, hacia) > 0.0 ? length(punto) : 1e3;
}
void main() {
  vec3 d = normalize(vHacia);
  // En franjas, como si estuviera pintado con pocos colores.
  float sube = floor(smoothstep(0.03, 0.75, d.y) * 14.0) / 14.0;
  vec3 color = mix(fondo, cenit, sube);
  color += solColor * alba * 0.35 * pow(max(dot(d, solHacia), 0.0), 6.0) * smoothstep(-0.05, 0.12, d.y);
  // Estrellas: una por casilla de la caja del cielo, y no todas.
  vec3 a = abs(d);
  vec2 cara = a.y > a.x && a.y > a.z ? d.xz / a.y : a.x > a.z ? d.yz / a.x + 7.0 : d.xy / a.z + 13.0;
  vec2 casilla = floor(cara * 150.0);
  float e = azar(casilla);
  if (e > 0.9965) color += noche * (1.0 - nubes) * smoothstep(0.0, 0.25, d.y) * (0.45 + 0.55 * azar(casilla + floor(tiempo * 1.5))) * mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.85, 1.0), azar(casilla + 3.0));
  float seVe = (1.0 - nubes * 0.9) * smoothstep(-0.06, 0.02, d.y);
  vec2 p;
  float r = astro(d, solHacia, p);
  if (r < 7.2) color = mix(color, r < 5.2 ? vec3(1.0, 0.96, 0.78) : solColor, seVe);
  else if (r < 11.0 && mod(floor(atan(p.y, p.x) * 2.5465 + 0.5), 2.0) < 0.5 && r > 8.4) color = mix(color, solColor, 0.55 * seVe * (1.0 - noche));
  r = astro(d, -solHacia, p);
  if (r < 6.2) color = mix(color, length(p - vec2(2.5, 1.5)) < 5.0 ? mix(color, vec3(0.5, 0.55, 0.75), 0.35) : vec3(0.93, 0.94, 0.86), seVe * smoothstep(0.15, 0.6, noche));
  // Nubes planas a cuadros, que se mueven con el viento.
  if (d.y > 0.04) {
    vec2 q = floor((d.xz / (d.y + 0.12)) * 26.0 + vec2(tiempo * 0.12, 0.0));
    float n = ruido(q * 0.09) * 0.6 + ruido(q * 0.23 + 9.0) * 0.4;
    float corte = mix(0.66, 0.2, nubes), hay = step(corte, n) * smoothstep(0.04, 0.3, d.y);
    vec3 blanca = mix(fondo, vec3(1.0), mix(0.62, 0.14, nubes) * mix(1.0, 0.07, noche));
    color = mix(color, n > corte + 0.07 ? blanca : mix(blanca, cenit, 0.22), hay * 0.88);
  }
  gl_FragColor = vec4(mix(color, ${HONDO}, hondura), 1.0);
  #include <colorspace_fragment>
}`;

export function crearCielo(): Cielo {
  const uniforms = {
    fondo: { value: new Color() }, cenit: { value: new Color() }, solColor: { value: new Color() }, solHacia: { value: new Vector3() },
    noche: { value: 0 }, nubes: { value: 0 }, hondura: { value: 0 }, tiempo: { value: 0 }, alba: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms, side: BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: `varying vec3 vHacia;
void main() { vHacia = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: FRAGMENTO,
  });
  const objeto = new Mesh(new BoxGeometry(20, 20, 20), material);
  objeto.frustumCulled = false;
  objeto.renderOrder = -1000;
  return {
    objeto,
    actualizar(camara, hora, nubes, hondura, segundos) {
      const l = luzDe(hora, nubes), vuelta = (hora - 0.25) * Math.PI * 2;
      objeto.position.set(camara.x, camara.y, camara.z);
      uniforms.fondo.value.setHex(l.fondo);
      uniforms.cenit.value.setHex(l.cenit);
      uniforms.solColor.value.setHex(l.noche > 0.5 ? MOMENTOS.atardecer.luz : l.luz);
      uniforms.solHacia.value.set(Math.cos(vuelta), Math.sin(vuelta), 0.38).normalize();
      uniforms.noche.value = l.noche;
      uniforms.nubes.value = nubes;
      uniforms.hondura.value = hondura;
      uniforms.tiempo.value = segundos % 36000;
      uniforms.alba.value = (1 - suave(0.1, 0.5, Math.abs(Math.sin(vuelta)))) * (1 - nubes);
    },
  };
}
