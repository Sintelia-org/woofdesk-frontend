---
fuentes:
  - src/features/clients/schemas.ts
  - src/features/pets/schemas.ts
  - src/features/shared/schemas.ts
  - src/components/modals/clients.tsx
  - src/components/modals/pets.tsx
  - src/features/clients/requests.ts
  - src/features/pets/requests.ts
  - src/features/clients/components/clients-summary.tsx
  - src/features/pets/components/pets-summary.tsx
  - backend:src/main/java/com/peluqueria/turnos/client/ClientService.java
  - backend:src/main/java/com/peluqueria/turnos/common/util/PhoneNormalizer.java
  - backend:src/main/java/com/peluqueria/turnos/pet/PetRequest.java
  - backend:src/main/java/com/peluqueria/turnos/pet/PetService.java
  - backend:src/main/java/com/peluqueria/turnos/breed/Breed.java
backend_ref: 0f52ed1
verificado: 2026-12-21
---

# Clientes y mascotas

## Se desactivan, no se borran

- Clientes y mascotas se activan y desactivan (`POST /{id}/activate|deactivate`). Nunca se eliminan y conservan su historial.
- Desactivar un cliente **no** desactiva sus mascotas.
- No se puede crear una mascota para un cliente inactivo, ni pasarla a uno (422). Sí se puede editar una que ya está con un cliente inactivo.
- No se puede agendar un turno para una mascota o un cliente inactivos (422).
- Los selectores de los formularios cargan solo registros activos.

## Teléfono del cliente

- El backend lo normaliza: deja solo los dígitos y conserva un `+` inicial. Exige al menos 6 dígitos. El frontend valida lo mismo, pero manda el texto tal como se escribió.
- **Teléfono repetido:** si coincide con otro cliente de la organización (activo o no), el backend responde 409 `DUPLICATE_PHONE` con `existingClients`.
  - El modal muestra una casilla de confirmación. Al marcarla, reenvía con `?confirmDuplicate=true`.
  - Cambiar el teléfono reinicia la confirmación.
- La búsqueda de clientes encuentra por nombre, o por teléfono si el texto tiene al menos 3 dígitos.

## Mascota

- Especie: `DOG` (por defecto), `CAT`, `OTHER`.
- Tamaño, pelaje, sexo y raza son opcionales.
- **La raza tiene especie y tiene que coincidir con la de la mascota** (si no, 422). Por eso cambiar la especie limpia la raza y la lista se filtra.
- "Mestizo / Sin informar" es raza `null`.
- Las razas son un catálogo global de solo lectura.
- Peso en kg: de 0,01 a 999,99, o vacío. Fecha de nacimiento: hoy o antes, o vacía.
- En un PUT, lo omitido se borra, salvo `allergy`, que conserva su valor. Mandá el objeto completo.

## Totales arriba de las tablas

- **Clientes** muestra el total, los activos y los inactivos. Salen de dos `GET /api/clients?size=1` (`active=true` y `active=false`), leyendo `totalElements`. El total es la suma.
- **Mascotas** muestra las activas, el total registrado y una barra con las activas por tamaño, incluido "Sin informar" (el tamaño es opcional).
- Los totales no siguen la búsqueda ni el filtro de estado de la tabla: son siempre de toda la organización.
- Sus claves (`["clients", orgId, "counts"]` y `["pets", orgId, "summary"]`) cuelgan de las que ya invalidan los modales, así que se refrescan al crear, editar, activar o desactivar.
- **El backend no cuenta mascotas por tamaño.** `/api/pets` no filtra por tamaño y devuelve hasta 100 por página, así que el frontend recorre todas las páginas de activas y cuenta. Se eligió esto para no tocar el backend. Si los planteles llegan a miles de mascotas, reemplazarlo por un endpoint de totales.

## Problemas conocidos

- Activar una mascota no controla que su cliente esté activo: puede quedar una mascota activa de un cliente inactivo.
- El normalizador del backend descarta letras sin avisar ("abc123456" queda "123456").
- Un teléfono opcional con solo espacios falla la validación en vez de tomarse como vacío.
- La lista `existingClients` del 409 no se muestra en la UI.
