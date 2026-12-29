---
fuentes:
  - src/features/sales/schemas.ts
  - src/features/sales/requests.ts
  - src/components/modals/sales.tsx
  - src/features/dashboard/dashboard-page.tsx
verificado: 2026-12-28
---

# Ventas del petshop

Registro simple de lo que se vende en el mostrador: descripción, monto, forma de pago y fecha. **No hay productos, stock ni caja**, y no hay que inventarlos.

Probado contra el backend de la rama `feature/agenda-y-ventas` (2026-12-28). Hasta que se una, `origin/main` no tiene estos endpoints.

## Dónde está

- Se entra desde la tarjeta "Ganancia por ventas" del Resumen. No tiene ruta ni ítem en el menú, a propósito.
- El "+" de la tarjeta abre "Registrar venta". "Ver N ventas del petshop" abre la lista del mes elegido en el Resumen.

- La lista muestra cada venta con su fecha en una hoja de almanaque, la hora, quién la registró y la forma de pago. Un mes vacío muestra el perro dormido.

## Quién puede qué

| Acción    | Roles               |
| --------- | ------------------- |
| Ver       | Todos               |
| Registrar | ADMIN, RECEPTIONIST |
| Eliminar  | ADMIN               |

Una venta no se edita: si está mal, se elimina (con confirmación, es permanente) y se vuelve a cargar.

## Reglas

- Descripción obligatoria, de 1 a 150 caracteres. Monto de 0,01 a 9.999.999.999,99.
- Forma de pago opcional, con los mismos valores que en los turnos.
- Si no se toca la fecha, no se manda `soldAt` y el servidor usa la hora actual. Se puede cargar una venta de otro día; si es de otro mes, no aparece en la lista abierta.
- El backend interpreta `from` y `to` en la zona de la organización (máximo 62 días). `getMonthSales` pide el mes con 2 días de margen y filtra por fecha del dispositivo, igual que los turnos.
- La clave es `["sales", orgId, "AAAA-MM"]`: el Resumen y la lista comparten el pedido. Registrar o eliminar invalida `["sales", orgId]`.
