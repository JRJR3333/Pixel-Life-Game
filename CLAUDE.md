# Normas para cambiar el código

El código, los comentarios y los textos van en español. `npm run todo` tiene que pasar antes de subir.

## Un cambio, un área

| Área | Carpetas |
| --- | --- |
| 1 Motor | `src/motor`, `src/comun` y todo lo que está fuera de `src` |
| 2 Mundo | `src/mundo` |
| 3 Jugador | `src/jugador` |
| 4 Poblados | `src/poblados` |
| 5 Historia | `src/historia` |
| 6 Arte | `src/arte` |

- Cambia solo la carpeta de tu área. De las demás usa solo su `puerta.ts`. Si te falta algo, pídeselo a su área.
- Todo entra por una propuesta de cambio (pull request) a `master`.
- Di el área en la rama (`area-3/salto`) o en el título (`area-3: salto`). Nunca uses el número de otra.
- `herramientas/areas.json` dice la fase actual y qué áreas trabajan en ella. Solo pasa de fase cuando Juan aprueba la anterior.
- Nadie cambia las reglas de GitHub ni estas comprobaciones sin que Juan lo pida.

Al unir un cambio a `master` se publica el juego.
