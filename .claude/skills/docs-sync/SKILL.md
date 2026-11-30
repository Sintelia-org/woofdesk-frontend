---
name: docs-sync
description: Keep the project knowledge base in docs/ in sync with the code. Use at the end of any task that changes behavior, business rules, views/routes, API payloads or the backend contract (before the final report), when asked to update, audit or verify the docs, or when docs/ seem to contradict the code. Includes a script that detects stale docs from their declared sources.
---

# Mantener `docs/` actualizado

`docs/` es la base de conocimiento del proyecto. Solo sirve si refleja el código actual. Si un doc contradice el código, **el código manda** y el doc se corrige.

## Cuándo usarla

- **Al cerrar una tarea que cambió código**, antes del reporte final. Es obligatorio según `CLAUDE.md`.
- **Para auditar**: cuando se pide revisar los docs, o antes de un cambio grande en un área documentada.

## Paso 1: detectar qué está desactualizado

```bash
node .claude/skills/docs-sync/check-docs.mjs                 # reporte completo
node .claude/skills/docs-sync/check-docs.mjs --working-tree  # solo cambios sin commitear
node .claude/skills/docs-sync/check-docs.mjs --fetch         # actualiza ../woofdesk-backend antes
```

El script avisa cuando una fuente cambió después del último commit del doc, cuando está modificada sin commitear y el doc no, cuando una fuente del backend cambió desde `backend_ref`, cuando una fuente ya no existe, y cuando una ruta de `src/app` no figura en `docs/mapa-de-vistas.md`.

El script es una red de seguridad, no reemplaza el criterio: revisá también a mano qué docs toca tu cambio.

## Paso 2: actualizar

1. Releé las fuentes y corregí lo que cambió. No reescribas lo que sigue vigente.
2. Agregá las reglas, trampas o decisiones nuevas que no se deducen del código, incluido lo que se decidió **no** hacer.
3. Si el doc pasó a depender de un archivo nuevo, sumalo a `fuentes`.
4. Actualizá `verificado` a la fecha de hoy. Si revisaste el backend, actualizá `backend_ref` al commit actual: `git -C ../woofdesk-backend rev-parse --short origin/main`. El backend se lee solo con `git show` / `git grep` contra `origin/main`, sin checkout.

Aunque el contenido no cambie, si confirmaste que sigue vigente, actualizá `verificado`, así el script deja de marcarlo.

| Cambio | Doc a tocar |
| --- | --- |
| Vista, pestaña o ruta nueva, renombrada, eliminada o convertida en redirección | `docs/mapa-de-vistas.md` |
| Término nuevo o etiqueta de UI renombrada | `docs/glosario.md` |
| Precios, descuentos/recargos, estados o fechas de turnos | `docs/dominios/turnos/*.md` |
| Sesión, login, roles o permisos | `docs/dominios/acceso/sesion-y-permisos.md` |
| Clientes, mascotas, personal o usuarios | `docs/dominios/clientes-y-mascotas.md` o `docs/dominios/equipo.md` |
| Métricas del Resumen o datos de ejemplo | `docs/dominios/resumen.md` |
| Payload, endpoint, error o cookie del backend | `docs/backend/contrato.md` y el doc del dominio |
| Área nueva sin doc | Crear el doc con front matter y sumarlo a `docs/README.md` |

## Formato

Front matter con `fuentes` (las del backend con el prefijo `backend:`), `backend_ref` y `verificado`. Las rutas del mapa van entre backticks. Español, frases cortas. Solo lo que evita errores. Lo no confirmado se marca **(sin confirmar)**.

## Cierre

En el reporte final, una línea **Docs:** que diga qué se actualizó, o por qué no hizo falta.
