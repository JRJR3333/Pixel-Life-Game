// Cielo, niebla, luz y sombra. Lo que se ve dentro lo pone cada parte.
import { Color, DirectionalLight, Fog, HemisphereLight, Scene, Vector3 } from 'three';
import type { Punto } from '../comun/puerta.ts';
import type { Ajustes } from './ajustes.ts';
import { nieblaAlta, nieblaBaja } from './material.ts';

const HONDO = new Color(0x07080b);
/** Niebla bajo tierra, en metros: tapa lo que allí no se carga. */
const NIEBLA_HONDA = [5, 23];
/** Metros que la niebla tapa antes de donde se acaba el terreno. */
const MARGEN = 4;
/** Metros alrededor del jugador con sombras. */
const RADIO_SOMBRA = 18;
/** Metros del jugador al sol. */
const LEJOS_SOL = 43.5;

/** Cómo está el cielo. Los colores, en sRGB. */
export interface Luz {
  /** Lo que llega de arriba y de abajo, y su fuerza. */
  cielo: number; suelo: number; ambiente: number;
  /** El sol o la luna: color, fuerza y dirección hacia ellos. */
  luz: number; fuerza: number; hacia: Punto;
  /** Del horizonte y de la niebla, y de lo más alto del cielo. Sin `cenit`, todo del primero. */
  fondo: number; cenit?: number;
}
export const MEDIODIA: Luz = { cielo: 0xe4f2ff, suelo: 0x9a8f7c, ambiente: 1.7, luz: 0xfff1d6, fuerza: 2.2, hacia: { x: 14, y: 36, z: 20 }, fondo: 0xa9d3ee };
/** El sol se mueve a saltos de esto (seno del ángulo): si cambiara en cada imagen, el borde de las sombras temblaría. */
const SALTO_SOL = 0.01;

export interface Escena {
  escena: Scene;
  /** Coloca la luz alrededor del jugador. hondura: 0 al aire libre, 1 bien metido bajo tierra. despejado: metros cargados sin huecos. */
  seguir(p: Punto, hondura: number, despejado: number, luz?: Luz): void;
}

export function crearEscena(ajustes: Ajustes): Escena {
  const escena = new Scene();
  const fondo = new Color(MEDIODIA.fondo), cielo = new Color(), niebla = new Fog(0, ...ajustes.niebla);
  escena.background = fondo;
  escena.fog = niebla;

  const ambiente = new HemisphereLight(), sol = new DirectionalLight();
  if (ajustes.sombras) {
    sol.castShadow = true;
    sol.shadow.mapSize.setScalar(ajustes.sombras);
    const c = sol.shadow.camera;
    c.left = c.bottom = -RADIO_SOMBRA;
    c.right = c.top = RADIO_SOMBRA;
    c.near = 1;
    c.far = 90;
    sol.shadow.normalBias = 0.03;
  }
  escena.add(ambiente, sol, sol.target);

  // La sombra se mueve por puntos enteros de su mapa: así el borde no tiembla al andar.
  const punto = ajustes.sombras ? (2 * RADIO_SOMBRA) / ajustes.sombras : 1;
  const delante = new Vector3(), derecha = new Vector3(), arriba = new Vector3(), hacia = new Vector3();
  const centro = new Vector3();

  return {
    escena,
    seguir(p, hondura, despejado, luz = MEDIODIA) {
      ambiente.color.setHex(luz.cielo);
      ambiente.groundColor.setHex(luz.suelo);
      ambiente.intensity = luz.ambiente;
      sol.color.setHex(luz.luz);
      sol.intensity = luz.fuerza;
      hacia.set(luz.hacia.x, luz.hacia.y, luz.hacia.z).normalize();
      if (delante.distanceTo(hacia) > SALTO_SOL) {
        delante.copy(hacia);
        // La cámara de la sombra usa la misma vertical; con el sol justo encima no hay una sola respuesta.
        derecha.set(0, 1, 0).cross(delante);
        if (derecha.lengthSq() < 1e-6) derecha.set(1, 0, 0); else derecha.normalize();
        arriba.crossVectors(delante, derecha);
      }
      fondo.lerpColors(cielo.setHex(luz.fondo), HONDO, hondura);
      niebla.color.copy(fondo);
      nieblaBaja.value.copy(fondo);
      nieblaAlta.value.lerpColors(cielo.setHex(luz.cenit ?? luz.fondo), HONDO, hondura);
      // Si algo tarda en cargar, la niebla se acerca y lo tapa: nada aparece de golpe.
      const cerca = Math.min(1, Math.max(20, despejado - MARGEN) / ajustes.niebla[1]);
      niebla.near = ajustes.niebla[0] * cerca + (NIEBLA_HONDA[0] - ajustes.niebla[0] * cerca) * hondura;
      niebla.far = ajustes.niebla[1] * cerca + (NIEBLA_HONDA[1] - ajustes.niebla[1] * cerca) * hondura;
      centro.set(p.x, p.y, p.z);
      const d = centro.dot(derecha), a = centro.dot(arriba);
      centro.addScaledVector(derecha, Math.round(d / punto) * punto - d);
      centro.addScaledVector(arriba, Math.round(a / punto) * punto - a);
      sol.target.position.copy(centro);
      sol.position.copy(centro).addScaledVector(delante, LEJOS_SOL);
    },
  };
}
