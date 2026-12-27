// Puerta del área 6: es lo único que las demás áreas usan de esta carpeta.
import type { Arte } from '../comun/puerta.ts';
import { aspectoDe, CAPAS, pintarCapas } from './aspectos.ts';

export { aspectoDe, CAPAS, pintarCapas };
export { crearFiguras, type Figuras } from './dibujo-figuras.ts';
export { GENES, medidas } from './figuras.ts';
export { icono } from './icono.ts';
export { crearCielo, luzDe, type Cielo, type Luz } from './cielo.ts';
export { crearParticulas, type Particula, type Particulas } from './particulas.ts';
export { crearSonido, type EstadoSonido, type Sonido } from './sonido.ts';

({ aspectoDe, CAPAS, pintarCapas }) satisfies Arte;
