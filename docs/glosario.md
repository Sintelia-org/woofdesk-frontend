---
fuentes:
  - src/features/shared/format.ts
  - src/features/appointments/schemas.ts
  - src/features/pets/schemas.ts
  - src/features/employees/schemas.ts
  - src/features/users/schemas.ts
  - src/features/session/session.common.ts
  - src/features/onboarding/schemas.ts
verificado: 2026-12-01
---

# Glosario

| Término en la UI | En el código | Nota |
| --- | --- | --- |
| Turno | `appointment` | Solo tiene hora de inicio: sin duración ni peluquero asignado. |
| Agendado / Completado | `state`: `SCHEDULED` / `COMPLETED` | No existe "cancelado": se elimina. |
| Volver a agendar | acción `reopen` | Pasa un completado a agendado. Solo ADMIN. |
| Mantenimiento | `maintenance` | Marca informativa del turno; no cambia ninguna regla. |
| Precio bruto | `grossPrice` | Se carga a mano: los servicios no tienen precio. |
| Total / precio neto | `netPrice` | Bruto − descuentos + recargos. Lo calcula el backend. |
| Descuento / Recargo | `discounts` / `surcharges` (ajustes, `{concept, amount}`) | Montos fijos en pesos, no porcentajes. |
| Forma de pago | `paymentMethod` | `CASH` Efectivo, `TRANSFER` Transferencia, `DEBIT_CARD` Tarjeta de débito, `CREDIT_CARD` Tarjeta de crédito, `MERCADO_PAGO` Mercado Pago, `OTHER` Otro. Etiquetas en `paymentLabels`. |
| Cliente (o "responsable") | `client` | Dueño de una o más mascotas. |
| Mascota | `pet` | Especie: `DOG` Perro, `CAT` Gato, `OTHER` Otro. |
| Tamaño | `size` | `SMALL` Pequeño, `MEDIUM` Mediano, `LARGE` Grande, `GIANT` Gigante. |
| Pelaje | `fur` | `SHORT` Corto, `MEDIUM` Medio, `LONG` Largo, `CURLY` Rizado, `DOUBLE_COAT` Doble manto. |
| Sexo | `gender` | `MALE` Macho, `FEMALE` Hembra. |
| Alergias | `allergy` | Booleano. |
| Raza | `breed` | Catálogo global; cada raza tiene especie. "Mestizo / Sin informar" = `null`. |
| Servicio | `service` (`grooming` en el backend) | Solo nombre y descripción. |
| Personal / empleado | `employee` | Quien trabaja en la peluquería. No es una cuenta. |
| Usuario | `user` | Cuenta para entrar al sistema. |
| Cuenta vinculada | `employee.userId` / `userEmail` | Usuario asociado a un empleado. Opcional. |
| Administrador / Recepcionista / Peluquero | `role`: `ADMIN` / `RECEPTIONIST` / `GROOMER` | Etiquetas y descripciones en `roleLabels` y `roleDescriptions`. |
| Organización / peluquería | `orgId`, `orgName`; `[org]` en la URL | La organización sale del token, nunca del cliente. |
| Configuración inicial / onboarding | `onboarding` en `/me` (`organizationCreated`, `steps`) | Solo ADMIN. Paso 1 obligatorio (crear la peluquería) y pasos opcionales: `services`, `team`, `clients`, `first_appointment`. Completar y omitir es lo mismo. |
| Crear la peluquería | `POST /api/organization` | Nombre y zona horaria. Hasta hacerlo, el backend responde 403 `ORGANIZATION_REQUIRED`. Antes, quien se registra tiene una organización provisoria ("Mi peluquería"). |
| Activo / desactivar | `active`, `/activate`, `/deactivate` | Desactivar no borra ni pierde historial. |
| Agenda | vista `agenda` de `AppointmentsPage` | Tarjetas por día. |
| Turnos | vista `table` de `AppointmentsPage` | Calendario o tarjetas (la opción interna sigue llamándose `table`). |
| Resumen | `dashboard` | Algunas métricas son de ejemplo (ver `docs/dominios/resumen.md`). |
