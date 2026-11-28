# Simulador de destreza motriz

Aplicación web para practicar coordinación bilateral: una persona controla dos
bolitas a la vez (mano izquierda con `A`/`D`, mano derecha con `←`/`→`) y las
mantiene dentro de un camino vertical generado aleatoriamente.

Herramienta de práctica personal y familiar. No reproduce ni sustituye ninguna
prueba oficial de conducción.

Plan completo del MVP: [docs/plan-simulador-destreza.md](docs/plan-simulador-destreza.md).

## Stack

Vite + TypeScript (estricto) + Canvas 2D + CSS. Sin frameworks.

## Desarrollo

```bash
pnpm install
pnpm dev       # servidor de desarrollo
pnpm build     # comprueba tipos y genera dist/
pnpm preview   # sirve dist/ localmente
```
