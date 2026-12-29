---
fuentes:
  - src/features/employees/schemas.ts
  - src/features/employees/requests.ts
  - src/features/users/schemas.ts
  - src/components/modals/employees.tsx
  - src/components/modals/users.tsx
  - src/app/[org]/(general)/configuracion/personal/page.tsx
  - src/app/[org]/(general)/configuracion/usuarios/page.tsx
  - backend:src/main/java/com/peluqueria/turnos/employee/EmployeeService.java
  - backend:src/main/java/com/peluqueria/turnos/user/UserService.java
backend_ref: 0f52ed1
verificado: 2026-12-28
---

# Equipo: personal y usuarios

## Son dos cosas distintas

- **Personal** (`employee`): las personas que trabajan en la peluquería. No necesitan entrar al sistema.
- **Usuario** (`user`): una cuenta para entrar a WoofDesk, con mail y contraseña.
- Un empleado puede tener vinculado un usuario (`userId`). Es opcional, y un usuario solo puede estar vinculado a un empleado (409 `USER_ALREADY_LINKED`).
- El rol del empleado y el del usuario son **campos independientes**. No se sincronizan.
- Activar o desactivar uno no afecta al otro.
- En un PUT de personal, omitir `userId` desvincula el usuario.
- Un turno puede tener cero, uno o varios empleados asignados (ver `docs/dominios/turnos/horarios-y-capacidad.md`). Desactivar a alguien no lo saca de los turnos que ya tenía.
- `/api/employees` es solo ADMIN. Para elegir quién atiende, todos los roles usan `GET /api/employees/options`: activos, sin teléfono ni usuario.

## Usuarios

- Todo el módulo es solo para ADMIN.
- El mail es único **entre todas las organizaciones** (409 `DUPLICATE_EMAIL`).
- La contraseña se define al crear (8 a 72 caracteres). Después se cambia aparte, con `POST /api/users/{id}/password`. El PUT de perfil no la lleva.
- Tiene que quedar al menos un ADMIN activo: no se puede desactivar ni cambiar de rol al último (409 `LAST_ADMIN`).
- Nadie puede desactivar su propio usuario (422). La UI oculta ese botón en la fila propia.
- Cambiar el rol, desactivar o asignar contraseña **cierra todas las sesiones** de ese usuario.

## Problemas conocidos

- El vínculo único entre empleado y usuario se controla solo en el servicio del backend. Que la base lo impida está **(sin confirmar)**.
- Se puede vincular un empleado a un usuario inactivo, y con otro rol.
- Las contraseñas que asigna un admin no obligan a cambiarlas en el primer ingreso.
