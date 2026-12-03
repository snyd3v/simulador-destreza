# Simulador de destreza motriz

Aplicación web para practicar coordinación bilateral: una persona controla dos
bolitas a la vez y las mantiene dentro de un camino vertical generado
aleatoriamente hasta llegar a la meta.

Herramienta de práctica. No reproduce ni sustituye ninguna
prueba oficial.

## Cómo se juega

| Mano | Teclas |
| --- | --- |
| Izquierda | `A` · `D` |
| Derecha | `←` · `→` |

- Las bolitas avanzan solas hacia arriba; tú solo corriges la posición horizontal.
- Si una bolita se sale del camino se cuenta un error, suena un pitido y el
  ejercicio continúa.
- Si la ventana pierde el foco o cambias de pestaña, el ejercicio se pausa. Se
  reanuda con un clic o con la barra espaciadora, tras una cuenta corta.

### Antes de empezar

En el menú eliges:

- **Duración:** de 1:00 a 5:00 minutos, en pasos de 15 s. El recorrido se ajusta para
  que la meta llegue justo cuando se acaba el tiempo.
- **Nivel de dificultad:** Fácil, Normal o Difícil. Cambian el ancho del camino, la
  velocidad de avance y lo marcadas que son las curvas; los controles responden igual
  en los tres.
- **Sonido de error:** un pitido por cada salida del camino, más grave y por la
  izquierda para la mano izquierda, más agudo y por la derecha para la derecha. Se
  puede silenciar y hay un botón para probarlo.
- **Semilla** (opcional): con la misma semilla, nivel y duración se repiten los mismos
  recorridos, útil para comparar entre personas.

Lo último que elegiste se recuerda en este navegador.

### Primera vez

- **Hacer el tutorial:** un recorrido corto por las teclas, el uso de las dos manos a
  la vez y un calentamiento de 20 s en nivel Fácil. No cuenta como ejercicio.
- **Probar teclas:** comprueba que tu teclado detecta una tecla de cada mano a la vez
  (algunos limitan las pulsaciones simultáneas).

### Resultados

Al terminar verás el nivel y la duración, los errores y los errores por minuto, y por
cada mano los errores, el porcentaje de tiempo dentro del camino y el tiempo fuera,
junto con la semilla. Los errores por minuto permiten comparar ejercicios de distinta
duración.

## Stack

Vite + TypeScript (estricto) + Canvas 2D + CSS. Sin frameworks y sin dependencias de
ejecución. La lógica (`rng`, `path`, `simulation`, `difficulty`, `keytest`) no toca el
DOM ni el canvas. El sonido se sintetiza con Web Audio, sin archivos de audio.

## Desarrollo

```bash
pnpm install
pnpm dev       # servidor de desarrollo
pnpm test      # tests de la lógica (Vitest)
pnpm build     # comprueba tipos y genera dist/
pnpm preview   # sirve dist/ localmente
```

## Publicación

`pnpm build` genera `dist/`, con rutas relativas: sirve en cualquier hosting estático.

El repositorio incluye un workflow de GitHub Actions
([.github/workflows/deploy.yml](.github/workflows/deploy.yml)) que ejecuta los tests,
construye y publica en GitHub Pages en cada push a `main`. Para activarlo, una sola vez:
**Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Documentación

- Especificación y decisiones de diseño: [docs/plan-simulador-destreza.md](docs/plan-simulador-destreza.md)

## Próximas versiones

Nombre opcional, mejores resultados e historial en el navegador (0.3). Más adelante,
un modo avanzado con control de velocidad (`W`/`S` y `↑`/`↓`), que exige repensar la
duración, hoy fija porque la velocidad de avance es constante.
