// Materiales del terreno: una sola colección de texturas para todos los bloques.
import {
  Color, DataArrayTexture, DataTexture, LinearFilter, ShaderChunk, LinearMipmapLinearFilter, MeshDepthMaterial, MeshLambertMaterial, NearestFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace,
} from 'three';
import type { Arte } from '../comun/puerta.ts';

/** El sol y el cielo no llegan igual bajo tierra; lo que alumbra allí, sí. */
const SOL = 'getDirectionalLightInfo( directionalLight, directLight );';
const LUCES_CERCA = ShaderChunk.lights_fragment_begin.replace(SOL, `${SOL}\ndirectLight.color *= LUZ[int(vDato.y + 0.5)];`);
if (LUCES_CERCA === ShaderChunk.lights_fragment_begin) throw new Error('Three.js ha cambiado cómo calcula la luz del sol');

export function crearTextura(pintadas: Uint8Array, capas: number): DataArrayTexture {
  const puntos = Math.sqrt(pintadas.length / 4 / capas);
  if (!Number.isInteger(Math.log2(puntos))) throw new Error('Las texturas no miden lo que dicen sus capas');
  const t = new DataArrayTexture(pintadas as Uint8Array<ArrayBuffer>, puntos, puntos, capas);
  t.format = RGBAFormat;
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = NearestFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Azar suave para las manchas grandes del terreno. Un punto son 32 u 8 cubos, así que casa con la vuelta del mundo. */
const MANCHAS = (() => {
  let s = 7;
  const azar = () => (s = (s * 48271) % 2147483647, (s >>> 8) & 255);
  const t = new DataTexture(Uint8Array.from({ length: 64 * 64 * 4 }, azar), 64, 64);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
})();
/** Para escribir un número en el programa de la gráfica. */
const decimal = (n: number): string => n.toFixed(2);

/** Color de la niebla en el horizonte y en lo más alto. Lo tapado tiene que verse igual que el cielo de detrás, también en una montaña. */
export const nieblaBaja = { value: new Color() }, nieblaAlta = { value: new Color() };

/** Saca de cada vértice lo que metió Malla (mallar.ts). */
const VERTICE = `attribute uvec4 dato;
vec3 cuboDe() { return vec3(dato.x & 63u, dato.y, dato.x >> 6); }`;

/** Para el mapa de sombras: solo hace falta el sitio. */
export function crearMaterialSombra(): MeshDepthMaterial {
  const m = new MeshDepthMaterial();
  m.customProgramCacheKey = () => 'terreno-sombra';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERTICE}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = cuboDe();');
  };
  return m;
}

/** Vértices sin normal ni uv: salen de la cara y de la posición, así que casan entre zonas. */
export function crearMaterial(textura: DataArrayTexture, agua: boolean, flores: Arte['FLORES']): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ transparent: agua, depthWrite: !agua });
  m.customProgramCacheKey = () => (agua ? 'terreno-agua' : 'terreno');
  m.onBeforeCompile = (s) => {
    s.uniforms.capas = { value: textura };
    s.uniforms.manchas = { value: MANCHAS };
    s.uniforms.nieblaBaja = nieblaBaja;
    s.uniforms.nieblaAlta = nieblaAlta;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
${VERTICE}
varying vec2 vTex;
flat varying vec3 vDato;
varying vec3 vHaciaCubo;
varying vec2 vEsquina;
varying vec3 vSitio;
flat varying vec4 vRincon;
const vec3 NORMALES[6] = vec3[6](vec3(1,0,0), vec3(-1,0,0), vec3(0,1,0), vec3(0,-1,0), vec3(0,0,1), vec3(0,0,-1));`)
      .replace('#include <beginnormal_vertex>', 'int cara = int(dato.z >> 10) & 7;\nvec3 objectNormal = NORMALES[cara];')
      .replace('#include <begin_vertex>', `vec3 transformed = cuboDe();
vTex = (cara < 2 ? transformed.zy : cara < 4 ? transformed.xz : transformed.xy) / 4.0;
vDato = vec3(dato.z & 1023u, dato.z >> 13, float(dato.w) / 255.0);
int orden = gl_VertexID & 3;
if ((cara & 1) == 1) orden = 3 - orden;
vEsquina = vec2(orden == 1 || orden == 2, orden >= 2);
vRincon = vec4(dato.w & 3u, (dato.w >> 2) & 3u, (dato.w >> 4) & 3u, (dato.w >> 6) & 3u) / 3.0;
vSitio = transformed + modelMatrix[3].xyz * 4.0 - objectNormal * 0.5;
${agua ? 'if (cara == 2) transformed.y -= 0.2;' : ''}`);
    // Niebla en cilindro alrededor de la cámara: con la de serie, lo de los lados de la pantalla se corta sin haberse tapado.
    s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', `vec3 hastaCamara = (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition;
vFogDepth = max(length(hastaCamara.xz), abs(hastaCamara.y));
vHaciaCubo = hastaCamara;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform highp sampler2DArray capas;
varying vec2 vTex;
flat varying vec3 vDato;
varying vec3 vHaciaCubo;
varying vec2 vEsquina;
varying vec3 vSitio;
flat varying vec4 vRincon;
uniform vec3 nieblaBaja, nieblaAlta;
float azar3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
uniform sampler2D manchas;
const float LUZ[5] = float[5](0.12, 0.28, 0.6, 1.0, 1.0);`)
      .replace('#include <map_fragment>', `float capa = vDato.x;
${agua ? '' : `
vec4 grandes = texture(manchas, vSitio.xz / 2048.0);
float cubo = azar3(mod(floor(vSitio + 0.001), 8192.0)) - 0.5;
// Algunos cubos de hierba tienen flores, y salen a corros.
if (abs(capa - ${decimal(flores.capa)}) < 0.5 && cubo > 0.5 - 0.16 * smoothstep(0.45, 0.85, grandes.y)) {
  capa = ${decimal(flores.desde)} + floor(grandes.z * ${decimal(flores.cuantas - 0.01)});
}`}
vec4 pintura = texture(capas, vec3(vTex, capa));
diffuseColor.rgb *= pintura.rgb;
${agua ? `diffuseColor.a = vDato.z;` : `
// Cuánto cambia de un cubo a otro y de un sitio a otro lo dice Arte en la cuarta cifra de cada punto.
float cambia = pintura.a, lejos = length(vHaciaCubo);
diffuseColor.rgb *= 1.0 + cubo * 0.3 * cambia * (1.0 - smoothstep(25.0, 70.0, lejos));
float zona = grandes.x * 0.65 + texture(manchas, vSitio.zx / 512.0).w * 0.35;
diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.66, 0.84, 0.74), vec3(1.42, 1.1, 0.9), smoothstep(0.2, 0.8, zona)), cambia);
float rincon = mix(mix(vRincon.x, vRincon.y, vEsquina.x), mix(vRincon.w, vRincon.z, vEsquina.x), vEsquina.y);
diffuseColor.rgb *= mix(0.42, 1.0, rincon);`}`)
      .replace('#include <opaque_fragment>', `${agua ? `
// El agua refleja el cielo cuanto más de lado se mira.
float deLado = pow(1.0 - abs(normalize(vHaciaCubo).y), 4.0);
outgoingLight = mix(outgoingLight, mix(nieblaBaja, nieblaAlta, 0.35), deLado * 0.75);
diffuseColor.a = mix(diffuseColor.a, 1.0, deLado);` : ''}
#include <opaque_fragment>`)
      // El mismo degradado a franjas que el cielo de Arte.
      .replace('#include <fog_fragment>', `float subeNiebla = floor(smoothstep(0.03, 0.75, normalize(vHaciaCubo).y) * 14.0) / 14.0;
gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(mix(nieblaBaja, nieblaAlta, subeNiebla), 1.0)).rgb, smoothstep(fogNear, fogFar, vFogDepth));`)
      .replace('#include <lights_fragment_begin>', `${LUCES_CERCA}\nirradiance *= LUZ[int(vDato.y + 0.5)];`)
      .replace('#include <emissivemap_fragment>', 'if (vDato.y > 3.5) totalEmissiveRadiance += diffuseColor.rgb;');
  };
  return m;
}
