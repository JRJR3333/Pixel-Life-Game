// Materiales del terreno: una sola colección de texturas para todos los bloques.
import {
  Color, DataArrayTexture, ShaderChunk, LinearMipmapLinearFilter, MeshDepthMaterial, MeshLambertMaterial, NearestFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace,
} from 'three';

const PUNTOS = 32;

/** El sol y el cielo no llegan igual bajo tierra; lo que alumbra allí, sí. */
const SOL = 'getDirectionalLightInfo( directionalLight, directLight );';
const LUCES_CERCA = ShaderChunk.lights_fragment_begin.replace(SOL, `${SOL}\ndirectLight.color *= LUZ[int(vDato.y + 0.5)];`);
if (LUCES_CERCA === ShaderChunk.lights_fragment_begin) throw new Error('Three.js ha cambiado cómo calcula la luz del sol');

export function crearTextura(pintadas: Uint8Array, capas: number): DataArrayTexture {
  if (pintadas.length !== PUNTOS * PUNTOS * 4 * capas) throw new Error('Las texturas no miden lo que dicen sus capas');
  const t = new DataArrayTexture(pintadas as Uint8Array<ArrayBuffer>, PUNTOS, PUNTOS, capas);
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
export function crearMaterial(textura: DataArrayTexture, agua: boolean): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ transparent: agua, depthWrite: !agua });
  m.customProgramCacheKey = () => (agua ? 'terreno-agua' : 'terreno');
  m.onBeforeCompile = (s) => {
    s.uniforms.capas = { value: textura };
    s.uniforms.nieblaBaja = nieblaBaja;
    s.uniforms.nieblaAlta = nieblaAlta;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
${VERTICE}
varying vec2 vTex;
flat varying vec3 vDato;
varying vec3 vHaciaCubo;
const vec3 NORMALES[6] = vec3[6](vec3(1,0,0), vec3(-1,0,0), vec3(0,1,0), vec3(0,-1,0), vec3(0,0,1), vec3(0,0,-1));`)
      .replace('#include <beginnormal_vertex>', 'int cara = int(dato.z >> 10) & 7;\nvec3 objectNormal = NORMALES[cara];')
      .replace('#include <begin_vertex>', `vec3 transformed = cuboDe();
vTex = (cara < 2 ? transformed.zy : cara < 4 ? transformed.xz : transformed.xy) / 4.0;
vDato = vec3(dato.z & 1023u, dato.z >> 13, float(dato.w) / 255.0);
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
uniform vec3 nieblaBaja, nieblaAlta;
const float LUZ[5] = float[5](0.12, 0.28, 0.6, 1.0, 1.0);`)
      .replace('#include <map_fragment>', `diffuseColor.rgb *= texture(capas, vec3(vTex, vDato.x)).rgb;
${agua ? 'diffuseColor.a = vDato.z;' : ''}`)
      // El mismo degradado a franjas que el cielo de Arte.
      .replace('#include <fog_fragment>', `float subeNiebla = floor(smoothstep(0.03, 0.75, normalize(vHaciaCubo).y) * 14.0) / 14.0;
gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(mix(nieblaBaja, nieblaAlta, subeNiebla), 1.0)).rgb, smoothstep(fogNear, fogFar, vFogDepth));`)
      .replace('#include <lights_fragment_begin>', `${LUCES_CERCA}\nirradiance *= LUZ[int(vDato.y + 0.5)];`)
      .replace('#include <emissivemap_fragment>', 'if (vDato.y > 3.5) totalEmissiveRadiance += diffuseColor.rgb;');
  };
  return m;
}
