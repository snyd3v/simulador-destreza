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
- Si una bolita se sale del camino se cuenta un error y el ejercicio continúa.
- La que llega primero se detiene en la meta y espera a la otra.
- Si la ventana pierde el foco o cambias de pestaña, el ejercicio se pausa. Se
  reanuda con un clic o con la barra espaciadora, tras una cuenta corta.
- Al terminar verás el tiempo, los errores y el porcentaje de tiempo dentro del
  camino de cada mano, junto con la **semilla**. Con la misma semilla se repiten los
  mismos recorridos, útil para comparar tiempos entre personas.

## Stack

Vite + TypeScript (estricto) + Canvas 2D + CSS. Sin frameworks y sin dependencias de
ejecución. La lógica (`rng`, `path`, `simulation`) no toca el DOM ni el canvas.

## Desarrollo

```bash
pnpm install
pnpm dev       # servidor de desarrollo
pnpm test      # tests de la lógica (Vitest)
pnpm build     # comprueba tipos y genera dist/
pnpm preview   # sirve dist/ localmente
```

Con `pnpm dev` está también `/keyboard-test.html`, una página para comprobar qué
combinaciones de teclas detecta tu teclado (algunos limitan las pulsaciones
simultáneas). No se incluye en el build.

## Publicación

`pnpm build` genera `dist/`, con rutas relativas: sirve en cualquier hosting estático.

El repositorio incluye un workflow de GitHub Actions
([.github/workflows/deploy.yml](.github/workflows/deploy.yml)) que ejecuta los tests,
construye y publica en GitHub Pages en cada push a `main`. Para activarlo, una sola vez:
**Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Documentación

- Especificación y decisiones de diseño: [docs/plan-simulador-destreza.md](docs/plan-simulador-destreza.md)

## Próximas versiones

Niveles de dificultad y duración de la práctica elegibles, velocidad y ancho
configurables, y registro de mejores tiempos.
