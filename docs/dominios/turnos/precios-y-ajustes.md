---
fuentes:
  - src/features/appointments/schemas.ts
  - src/components/modals/appointments.tsx
  - src/components/money-input.tsx
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentRequest.java
  - backend:src/main/java/com/peluqueria/turnos/appointment/AdjustmentRequest.java
  - backend:src/main/java/com/peluqueria/turnos/appointment/Appointment.java
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentService.java
backend_ref: 0f52ed1
verificado: 2026-12-28
---

# Precios y ajustes de un turno

## Reglas

- El catálogo de servicios **no tiene precio**. El precio bruto se carga a mano en cada turno. No inventes precios por servicio ni por tamaño.
- Precio bruto: ≥ 0 (0 es válido y es el valor inicial), hasta 9.999.999.999,99, con 2 decimales.
- Descuentos y recargos son **montos fijos en pesos**, no porcentajes. Cada uno lleva concepto obligatorio (1 a 100 caracteres) y monto de 0,01 a 9.999.999.999,99.
- Neto = bruto − descuentos + recargos. **Lo calcula el backend**, redondeado a 2 decimales. Si queda negativo responde 422 "Los descuentos superan el precio del turno".
- El frontend valida lo mismo antes de enviar (en centavos enteros). El error se muestra en el campo "Precio bruto", no en la fila del ajuste.
- Debajo de "Precio bruto", el modal muestra cuánto se cobró (el neto, con descuentos y recargos) en el último turno completado de la mascota (ver `fechas-y-calendario.md`, rangos). Es solo una referencia: no completa el campo ni sugiere precios por servicio.
- El "Total estimado" del modal es solo una vista previa con aritmética de punto flotante. La validación que vale es la del schema y la del backend.

## Cómo se envían los ajustes al editar

- Se mandan **las listas completas** de descuentos y recargos en cada PUT:
  - con `id`: el backend actualiza ese ajuste;
  - sin `id`: lo agrega;
  - los que faltan en la lista: los borra.
- Un `id` que no pertenece a ese turno da 404.
- `useFieldArray` usa `keyName: "formKey"` para no pisar el `id` del ajuste. No lo cambies.
- Si un PUT omite una lista, el backend conserva la anterior. El frontend siempre las manda.

## Campos de dinero en pantalla

- Se escriben con `FormMoneyInput` (`src/components/money-input.tsx`): formato es-AR ("1.234,50"), siempre positivo, hasta 2 decimales.
- El valor del formulario es un número. Vacío equivale a `NaN`, que Zod rechaza con "Ingresá el precio" o "Ingresá un monto".
- Un "." recién tecleado se toma como coma decimal solo si todavía no hay coma (teclados numéricos de celular). Cualquier otro punto se trata como separador de miles.

## Problemas conocidos

- Pegar "12.50" (formato de EE. UU.) en un campo vacío se lee como miles y queda 1.250.
- Más de 10 dígitos enteros se cortan sin avisar.
