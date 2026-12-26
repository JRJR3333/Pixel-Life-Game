// Muñeco provisional para ver el movimiento en tercera persona. El aspecto definitivo es del área 6.
import { BoxGeometry, Group, Mesh, MeshLambertMaterial } from 'three';

const PIEL = 0xc98f6b, ROPA = 0x4f7a5b, PANTALON = 0x4a5568;
const ALTO = 1.75;

export class Figura {
  readonly grupo = new Group();
  private readonly geometria = new BoxGeometry(1, 1, 1);
  private readonly materiales: MeshLambertMaterial[] = [];
  private readonly cabeza: Group;
  private readonly brazos: Group[];
  private readonly piernas: Group[];
  private balanceo = 0;

  constructor() {
    const piel = this.material(PIEL), ropa = this.material(ROPA), pantalon = this.material(PANTALON);
    this.pieza(ropa, 0, 1.35, 0.44, 0.6, 0.24);
    this.cabeza = this.pieza(piel, 0, 1.35, 0.36, -0.4, 0.36);
    this.brazos = [-0.28, 0.28].map((x) => this.pieza(piel, x, 1.33, 0.12, 0.62, 0.16));
    this.piernas = [-0.11, 0.11].map((x) => this.pieza(pantalon, x, 0.75, 0.2, 0.75, 0.22));
  }

  private material(color: number): MeshLambertMaterial {
    const m = new MeshLambertMaterial({ color });
    this.materiales.push(m);
    return m;
  }

  /** Caja que cuelga de su articulación (y); con largo negativo, sube desde ella. */
  private pieza(material: MeshLambertMaterial, x: number, y: number, ancho: number, largo: number, fondo: number): Group {
    const articulacion = new Group();
    articulacion.position.set(x, y, 0);
    const caja = new Mesh(this.geometria, material);
    caja.scale.set(ancho, Math.abs(largo), fondo);
    caja.position.y = -largo / 2;
    caja.castShadow = true;
    articulacion.add(caja);
    this.grupo.add(articulacion);
    return articulacion;
  }

  colocar(x: number, y: number, z: number, giro: number, mirada: number, alto: number, recorrido: number, rapidez: number, enSuelo: boolean, dt: number): void {
    const g = this.grupo;
    g.position.set(x, y, z);
    g.rotation.y = giro;
    g.scale.y = alto / ALTO;
    const quiere = enSuelo ? Math.min(rapidez / 6, 1) * 0.8 : 0.35;
    this.balanceo += (quiere - this.balanceo) * (1 - Math.exp(-12 * dt));
    const a = Math.sin(recorrido * 3.2) * this.balanceo;
    this.piernas[0].rotation.x = this.brazos[1].rotation.x = a;
    this.piernas[1].rotation.x = this.brazos[0].rotation.x = -a;
    this.cabeza.rotation.x = mirada * 0.8;
  }

  destruir(): void {
    this.grupo.removeFromParent();
    this.geometria.dispose();
    for (const m of this.materiales) m.dispose();
  }
}
