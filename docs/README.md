# Base de conocimiento de WoofDesk

Lo que el código no muestra solo: reglas de negocio, trampas, decisiones tomadas y el contrato con el backend. **El código manda:** si un doc lo contradice, se corrige el doc.

| Si vas a…                                                                         | Leé                                                                                |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Ubicar una pantalla que nombra un pedido o un ticket                              | [mapa-de-vistas.md](mapa-de-vistas.md)                                             |
| Entender un término de negocio o su nombre en el código                           | [glosario.md](glosario.md)                                                         |
| Consumir un endpoint, manejar un error o tocar cookies/CSRF                       | [backend/contrato.md](backend/contrato.md)                                         |
| Tocar precios, descuentos o recargos de un turno                                  | [dominios/turnos/precios-y-ajustes.md](dominios/turnos/precios-y-ajustes.md)       |
| Completar, cancelar, volver a agendar, eliminar, editar o arrastrar turnos        | [dominios/turnos/estados-y-acciones.md](dominios/turnos/estados-y-acciones.md)     |
| Trabajar con fechas, zonas horarias, las tarjetas o el calendario de Turnos       | [dominios/turnos/fechas-y-calendario.md](dominios/turnos/fechas-y-calendario.md)   |
| Tocar horarios de atención, capacidad, duración, personal o cancelación de turnos | [dominios/turnos/horarios-y-capacidad.md](dominios/turnos/horarios-y-capacidad.md) |
| Cambiar el login, la sesión, la navegación o los permisos                         | [dominios/acceso/sesion-y-permisos.md](dominios/acceso/sesion-y-permisos.md)       |
| Tocar el registro o la configuración inicial (onboarding)                         | [dominios/onboarding.md](dominios/onboarding.md)                                   |
| Tocar clientes, mascotas, teléfonos o razas                                       | [dominios/clientes-y-mascotas.md](dominios/clientes-y-mascotas.md)                 |
| Tocar personal o usuarios                                                         | [dominios/equipo.md](dominios/equipo.md)                                           |
| Cambiar métricas o datos del Resumen                                              | [dominios/resumen.md](dominios/resumen.md)                                         |
| Tocar las ventas del petshop                                                      | [dominios/ventas.md](dominios/ventas.md)                                           |

## Formato

- Cada doc (salvo este) empieza con un front matter:
  ```yaml
  ---
  fuentes:
    - src/ruta/al/archivo.tsx # de este repo
    - backend:src/main/java/com/peluqueria/turnos/Foo.java # de ../woofdesk-backend
  backend_ref: 0f52ed1 # commit de origin/main contra el que se verificó
  verificado: AAAA-MM-DD
  ---
  ```
- En el mapa, cada ruta va entre backticks (`` `/[org]/turnos` ``).
- Español, frases cortas. Solo lo que evita errores. Lo no confirmado se marca **(sin confirmar)**.
- Los bugs relevados van en "Problemas conocidos", sin corregir.

## Chequeo

```bash
node .claude/skills/docs-sync/check-docs.mjs                 # reporte completo
node .claude/skills/docs-sync/check-docs.mjs --working-tree  # solo cambios sin commitear
node .claude/skills/docs-sync/check-docs.mjs --fetch         # actualiza el backend antes
```

Marca los docs cuyas fuentes cambiaron después del último commit del doc, las fuentes que ya no existen, las fuentes del backend que cambiaron desde `backend_ref` y las rutas de `src/app` que faltan en el mapa. Para actualizar, usá la skill `docs-sync`.
