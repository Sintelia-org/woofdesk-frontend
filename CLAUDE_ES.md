# CLAUDE_ES.md

## Alcance

Estas instrucciones aplican a todo el repositorio frontend de WoofDesk. Los archivos `CLAUDE.md` más específicos reemplazan este archivo dentro de sus directorios.

Usá este repositorio como fuente de verdad. Antes de crear una solución nueva, revisá la ruta más cercana y una o dos implementaciones similares. Reutilizá componentes, schemas, funciones de requests, query keys, providers, stores, utilidades y convenciones existentes cuando sean apropiados. No conviertas un patrón local ambiguo en una convención para todo el repositorio.

## Herramientas y versiones

- Usá pnpm, Next.js App Router, React 19 y TypeScript estricto.
- Usá las versiones declaradas en `package.json`: Node `>=24.10.0`, pnpm package manager `10.6.1` y pnpm engine `>=9.15.4`.
- Los comandos principales son `pnpm dev`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm start`, `pnpm format` y `pnpm format:check`.
- Usá el alias configurado `@/...` para imports entre carpetas. Los imports relativos son aceptables para módulos cercanos dentro de la misma feature.
- No reemplaces pnpm por npm, Yarn u otro package manager.

## Estructura y arquitectura

- `src/app/`: páginas, layouts, metadata, límites de loading/error y route groups de App Router.
  - `(auth)`: rutas de autenticación que no deben renderizar la estructura de la aplicación autenticada.
  - `[org]/(general)`: rutas autenticadas de la organización. La navegación compartida pertenece al layout de este route group.
- `src/components/`: componentes compartidos y de dominio.
- `src/components/layout/`: componentes reutilizables de layout y estructura de la aplicación.
- `src/components/shadcn/`: wrappers locales de shadcn/Radix adaptados a DaisyUI.
- `src/features/`: schemas, tipos, lógica de requests/queries y UI de cada dominio.
- `src/lib/`: helpers genéricos, cliente Axios, utilidades de queries/errores y tipos compartidos de infraestructura.
- `src/providers/`: providers globales de la aplicación.
- `src/stores/`: estado Zustand compartido entre Client Components.
- `src/env/`: schemas de variables de entorno respaldados por Zod y accessors validados.
- `src/utils/`: exports de compatibilidad y utilidades genéricas que no pertenecen a un dominio.
- `public/`: archivos estáticos.

Conservá la estructura de App Router y sus route groups. Mantené layouts y páginas como Server Components por defecto. Agregá `"use client"` únicamente en el límite de entrada más pequeño que necesite estado, effects, event handlers, APIs del navegador, Zustand, hooks de React Query o hooks de navegación como `usePathname`.

Preferí extender un componente, schema, función de request, provider, store o utilidad existente antes que crear una implementación paralela. No introduzcas una nueva capa arquitectónica sin un requisito concreto.

## React y Next.js

- Derivá valores durante el render o desde el estado de queries/forms en lugar de duplicarlos en estado local.
- No uses `useEffect` para sincronizar valores que se pueden derivar directamente.
- Mantené cohesivo el estado relacionado lógicamente. Evitá muchos `useState` independientes para una misma transición o flujo, sin sobrearquitectar estados simples.
- Mantené el estado del servidor/API en TanStack React Query. No copies resultados de queries a estado local salvo que el usuario esté editando un borrador local deliberado.
- Reutilizá query keys, funciones de request, estados de loading/error y rutas de invalidación existentes.
- Cuando cambies una query key, revisá todos los lectores, actualizaciones de caché, eliminaciones e invalidaciones que dependan de ella.
- Usá React Hook Form con `zodResolver` para formularios cuando la feature cercana siga ese patrón.
- Preferí composición y variantes explícitas antes que componentes con muchas props booleanas.
- Evitá `useMemo`, `useCallback`, `memo`, hooks personalizados, compound components y abstracciones genéricas prematuras. Agregalos solo por una necesidad demostrada de rendimiento, identidad, reutilización o claridad.
- Mové configuraciones y JSX estático fuera de los componentes cuando mejore la claridad y evite asignaciones repetidas.
- No definas componentes dentro de otros componentes.
- Usá `next/link` para navegación interna y las primitivas de imágenes de Next.js cuando corresponda optimización.
- No dividas ni refactorices componentes de forma amplia salvo que la tarea lo requiera.

## Navegación y estructura de la aplicación

- Todas las rutas dentro de `src/app/[org]/(general)/` heredan la estructura compartida desde el layout de ese route group.
- Mantené la configuración de navegación en una sola fuente de verdad; las variantes desktop y mobile deben usar los mismos datos.
- Usá landmarks semánticos: `<aside>`, `<nav>`, `<main>` y `<header>` cuando corresponda.
- Usá links reales para navegar y botones reales para acciones. No uses `div` clickeables.
- Identificá la ruta activa con estilos visibles y `aria-current="page"`.
- El matching activo debe soportar rutas de detalle anidadas sin activar rutas no relacionadas.
- La navegación desktop debe funcionar en viewports de poca altura. La navegación mobile debe usar un drawer/sheet accesible, cerrarse después de navegar y evitar scroll horizontal.
- Los datos hardcodeados de organización o usuario deben estar aislados para poder reemplazarlos por sesión/API sin reescribir la presentación.

## TypeScript y Zod

- Conservá `strict: true` y corregí la causa de los errores de tipos.
- No uses `any`, `@ts-ignore` ni assertions inseguras solo para silenciar TypeScript.
- Inferí tipos de dominio desde schemas Zod existentes mediante `z.infer` cuando estén disponibles.
- Reutilizá tipos de dominio existentes en lugar de crear shapes duplicados.
- Tratá respuestas de API, parámetros de ruta, query params, valores de formularios, almacenamiento y otras entradas externas como datos no confiables.
- Parseá respuestas de API con Zod cuando la feature cercana establezca ese patrón.
- Conservá los nombres de campos del backend en el límite de la API. Mapealos explícitamente a nombres amigables para la UI cuando sea necesario, sin cambiar silenciosamente el contrato.
- Mantené schemas y tipos de dominio junto a la feature que los consume.

## Comentarios

- Escribí los comentarios en inglés.
- Agregá un comentario breve solo cuando la lógica, restricciones, invariantes, razonamiento de seguridad o tradeoffs no sean evidentes a primera vista.
- Explicá por qué existe la implementación; no narres código obvio línea por línea.
- No dejes implementaciones comentadas, código temporal de debugging ni TODOs obsoletos sin un seguimiento concreto.

## API y acceso a datos

- Este frontend no tiene base de datos, ORM ni repository layer. No lo describas ni diseñes como si los tuviera.
- Usá el cliente Axios compartido de `src/lib/http/client.ts` para nuevo trabajo de API en lugar de crear clientes ad hoc.
- Construí las URLs de API desde los accessors validados de `src/env/`.
- Las solicitudes autenticadas del navegador deben conservar el comportamiento establecido de credenciales/cookies.
- Mantené funciones de lectura/queries, schemas y query keys junto a la feature correspondiente.
- Mantené las mutaciones de escritura junto a la feature o página correspondiente salvo que una necesidad concreta de reutilización justifique extraerlas.
- Usá TanStack React Query para el estado de requests e invalidá todas las keys existentes afectadas después de escrituras exitosas.
- No inventes una fábrica global de query keys, envelope de API o service layer como parte de un cambio no relacionado.
- La validación del cliente no es autorización. Toda operación sensible también debe ser autorizada por el backend.

## Autenticación, autorización y seguridad

- Reutilizá los helpers de sesión client, server y common existentes y conservá sus límites.
- Autenticación y autorización son conceptos separados. Ocultar un control en la UI no es autorización suficiente.
- Conservá las verificaciones de cookies, sesión, permisos y alcance de organización. Nunca confíes en una identidad, organization ID, rol o permiso enviado por el cliente sin validación del backend.
- Si la autorización cercana está incompleta o es contradictoria, informalo en lugar de elegir silenciosamente el comportamiento menos restrictivo.
- Nunca expongas variables de entorno server-only, API keys, credenciales, cookies, access tokens ni secretos en Client Components, logs, archivos públicos o variables `NEXT_PUBLIC_*`.
- Una variable `NEXT_PUBLIC_*` es información pública del navegador.
- No importes módulos que dependen de secretos desde un límite cliente.
- Validá uploads por tamaño, MIME type y extensión cuando se incorporen.
- Validá destinos de redirección, segmentos de URL, query params, route params y valores de requests no confiables cuando sean posibles inyecciones u open redirects.
- Evitá `dangerouslySetInnerHTML`. Usalo únicamente ante un requisito revisado y con sanitización explícita.
- No copies una implementación insegura únicamente porque exista código similar.

## Variables de entorno

- Usá `src/env/client.mjs`, `src/env/server.mjs` y `src/env/schema.mjs`; no leas `process.env` de forma ad hoc cuando exista un accessor validado.
- Agregá nuevas variables al schema Zod y al mapeo de entorno correspondientes.
- Nunca conviertas una variable server-only en `NEXT_PUBLIC_*` por comodidad.
- No asumas que una variable es opcional únicamente porque no aparezca en `.env.example`.
- No imprimas valores de entorno durante debugging o validación.

## Estados de error y carga

- Reutilizá `ServerError`, `getErrorMessage`, `ErrorAlert`, Sonner y los componentes de loading existentes cuando corresponda.
- Seguí el comportamiento de error inline o toast de la feature cercana en lugar de agregar otro sistema de notificaciones.
- Toda acción asíncrona iniciada por el usuario debe mostrar un estado pendiente, impedir envíos duplicados accidentales cuando corresponda y mostrar un error útil.
- No ignores errores silenciosamente. Conservá mensajes útiles del backend sin revelar secretos, stack traces ni detalles internos sensibles.
- Las formas de error de API pueden variar por endpoint; no impongas un nuevo envelope global durante una tarea no relacionada.
- No incorpores servicios de monitoreo únicamente para satisfacer este documento.

## Tailwind, DaisyUI y UI

- Usá Tailwind CSS v4, clases semánticas del tema DaisyUI v5 y los wrappers locales de shadcn/Radix ya configurados.
- Reutilizá componentes, helpers de formularios, primitivas, clases del tema y patrones de UI cercanos antes de crear reemplazos con HTML crudo.
- Usá colores semánticos como `primary`, `secondary`, `accent`, `neutral`, `base-*` y colores de estado. No hardcodees colores hexadecimales dentro de componentes.
- Usá los tokens estándar de spacing, sizing, radius y tipografía de Tailwind. No uses valores arbitrarios en las clases (`text-[13px]`, `left-[3px]`, `grid-cols-[2.75rem_1fr]`) ni `style` en línea para el layout:
  - Las escalas de Tailwind v4 ya cubren casi todo: el spacing acepta cualquier múltiplo de 0.25 (`w-4.5`, `left-0.75`) y los bordes aceptan números (`border-l-3`). Usá flex en lugar de una grilla con columnas irregulares.
  - Si el diseño necesita un valor que las escalas no tienen, agregá un token en `@theme` de `src/app/globals.css` y usá su utilidad.
  - Solo se permiten los valores atados a una variable CSS de una librería o al viewport (por ejemplo `w-[var(--radix-popover-trigger-width)]` o `max-h-[calc(100dvh-2rem)]`).
  - Reemplazá los valores arbitrarios que queden en el código que toques.
- Mantené tokens de diseño y overrides globales de componentes en `src/app/globals.css`; mantené el layout específico de una feature en las clases de su componente.
- Preferí utilities dentro de componentes antes que nuevos selectores globales.
- Los botones siguen una sola convención. Renderizá las acciones con `Button` de `src/components/shadcn/button.tsx` (DaisyUI `btn`) en una de dos alturas: `md` (40px) para formularios, modales y acciones sueltas, `sm` (32px) para encabezados de página, barras de herramientas y filas de tablas o paneles; los botones de solo ícono usan `icon` o `icon-sm`. Variantes: `default` (primaria, una acción principal por zona), `neutral`, `secondary`, `outline`, `ghost`, `danger`; elegí la que corresponde a lo que hace la acción en vez de teñir un botón a mano. No armes a mano altura, padding, radio ni transformaciones de hover: el movimiento al pasar el mouse (inclinación con resorte y huellitas, diseño "Botones C") sale de `.btn` en `globals.css`, y las huellitas toman el color de la variante (`--paw-color`). Chips, controles segmentados, pestañas, ítems de menú y links de texto no son botones en este sentido.
- Usá Lucide para iconografía y `cn` desde `@/lib/cn` para componer clases condicionales.
- Usá `SelectInput` para selectores controlados, `FormSelect` con React Hook Form y `RecordSelect` para relaciones buscables de la API. Su diseño vive en los estilos compartidos de pickers: un disparador blanco redondeado con un aro coral mientras está abierto, una lista redondeada y despegada, y la opción elegida teñida con un tilde. No agregues menús nativos ni variantes por pantalla. Los filtros sin etiqueta visible pasan `label` (se muestra dentro del disparador) además de `aria-label`, miden 44px de alto en un `SearchToolbar` y le dan `count` a las opciones solo cuando la API ya lo devuelve; el buscador aparece solo en las listas largas.
- Limitá las vistas de grillas al viewport de la aplicación con contenedores flex `min-h-0`. El scroll debe estar en el cuerpo de la tabla, con cabeceras fijas y paginación visible, sin scroll del documento en esas vistas.
- Usá `NavigationLink` para enlaces internos de la aplicación y conservá los límites de carga compartidos para que la vista anterior no siga visible durante un cambio de ruta pendiente.
- Respetá el orden de clases Tailwind configurado por Prettier.
- Conservá un foco de teclado visible. Si reemplazás el tratamiento de foco de una librería, proporcioná una alternativa accesible y clara.
- Asociá labels con controles, exponé el estado de validación de forma accesible y usá ARIA solo cuando la semántica nativa no sea suficiente.
- Conservá contraste legible, jerarquía responsive, targets táctiles y evitá scroll horizontal no intencional.
- Respetá el diseño establecido en Pen cuando sea la fuente solicitada, conservando accesibilidad y comportamiento responsive.

## Zustand y estado de cliente

- Usá Zustand únicamente para estado cliente compartido entre componentes.
- Conservá el estado efímero de interacción dentro del componente que lo posee.
- Suscribite al fragmento más pequeño del store que necesite cada componente.
- No guardes datos de servidor de React Query dentro de Zustand.
- Las acciones del store deben expresar transiciones de estado significativas y ser independientes de detalles de presentación.

## Simplicidad y control de alcance

- Preferí el cambio mantenible más pequeño que resuelva completamente la solicitud; seguí YAGNI.
- No agregues utilidades, hooks, servicios, componentes ni abstracciones para usos futuros hipotéticos.
- Evitá indirection excesiva y refactors de todo el repositorio salvo pedido explícito.
- No modifiques archivos no relacionados ni arregles warnings preexistentes durante una tarea enfocada.
- No hagas formateo o limpieza de todo el repositorio durante una tarea enfocada.
- Conservá identificadores públicos, nombres de rutas y nombres de archivos salvo que la tarea incluya un rename coordinado y se actualicen todos los consumidores.
- Las solicitudes de investigación, diagnóstico, explicación y revisión son de solo lectura salvo que el usuario pida cambios explícitamente.

## Archivos generados y documentación

- Nunca edites directamente `.next/`, outputs generados, archivos de dependencias dentro de `node_modules/` ni otros artefactos generados.
- Editá archivos fuente o inputs del generador.
- Mantené `CLAUDE.md` y `CLAUDE_ES.md` sincronizados semánticamente al cambiar instrucciones del repositorio.
- Tratá README y documentación como contexto complementario; verificá el comportamiento real desde el código y la configuración.

## Skills locales

- `frontend-design`: guía de diseño de Anthropic; usala al diseñar o rediseñar vistas, modales y otra UI visual.
- `security-review`: usala para autenticación, autorización, inputs, uploads, secretos, endpoints o datos sensibles.
- `settings-catalog-crud`: usala para catálogos administrativos; adaptá su contrato al dominio de gestión de peluquerías y nunca inventes endpoints.
- `vercel-composition-patterns`: usala al diseñar APIs de componentes reutilizables o refactorizar composición.
- `vercel-react-best-practices`: usala siempre que escribas o revises código React/Next.js.
- `docs-sync`: usala antes del cierre de cualquier cambio que toque comportamiento, reglas de negocio, vistas/rutas, payloads o el contrato con el backend, y para auditar `docs/`.

Las skills están en `.claude/skills/`. Invocá la skill seleccionada con la herramienta Skill (o leé su `SKILL.md` completo) antes de modificar la tarea y seguí sus referencias cuando corresponda.

## Base de conocimiento del proyecto (`docs/`)

`docs/` guarda el conocimiento del dominio que el código no muestra solo: el glosario, el mapa de nombres de la UI o de tickets a rutas y archivos, las reglas de negocio por dominio y el contrato con `woofdesk-backend`. Empezá por `docs/README.md`.

- Antes de trabajar en un dominio, leé su doc. Los pedidos y tickets usan nombres de la UI; resolvelos con `docs/mapa-de-vistas.md`.
- Los docs describen el código; no lo reemplazan. Si un doc contradice el código, confiá en el código y corregí el doc.
- Todo cambio que agregue, renombre o elimine una vista, o que cambie una regla de negocio, un payload, un endpoint o el contrato con el backend, tiene que actualizar los docs afectados en el mismo cambio. Usá la skill `docs-sync` antes del cierre.

## Antes de implementar

Para trabajo no trivial:

1. Revisá los archivos relevantes y buscá una o dos implementaciones cercanas del mismo patrón.
2. Reutilizá componentes, schemas, funciones de request, query keys, stores, patrones de error y convenciones existentes cuando corresponda.
3. Si un patrón similar no es apropiado, identificá el motivo concreto para usar otra alternativa.
4. Revisá límites client/server, comportamiento responsive, propiedad del estado, validación, autenticación, autorización, accesibilidad e implicaciones de seguridad.
5. Implementá el cambio más pequeño que satisfaga completamente la solicitud.

## Validación

Ejecutá las verificaciones desde la raíz del repositorio usando las versiones declaradas de Node y pnpm. Para cambios de código, ejecutá el subconjunto relevante y normalmente terminá con:

```text
pnpm exec prettier --check <archivos-modificados>
git diff --check
pnpm typecheck
pnpm lint
pnpm build
```

Ejecutá `pnpm build` cuando un cambio afecte comportamiento en runtime, routing, bundling, variables de entorno o compilación de producción.

Actualmente no hay una suite automatizada de tests. Indicá qué requiere verificación manual. El repositorio puede contener warnings preexistentes; no los arregles incidentalmente. Compará los resultados con el baseline, distinguí fallas nuevas de las existentes y nunca afirmes que un comando pasó si falló o no se ejecutó.

## Respuesta final

Después de implementar, informá brevemente:

- qué cambió y cualquier decisión importante;
- cualquier desviación intencional de un patrón cercano y por qué fue necesaria;
- archivos modificados;
- comandos de validación ejecutados y sus resultados reales;
- problemas pendientes o verificaciones manuales necesarias;
- docs actualizados en `docs/`, o por qué no hizo falta.

Mantené el cierre conciso y omití explicaciones no relacionadas.

## Vistas de entidades y contratos del backend

- Seguí la estructura de clientes de Gargano: búsqueda, paginación, query tipada de TanStack, columnas explícitas y modales condicionales propios de la vista. Se pueden compartir primitivas visuales; no reemplaces las vistas por un motor de ABM basado en metadatos.
- Ubicá formularios y mutaciones de cada entidad en `src/components/modals/{entidad}.tsx`. Usá valores iniciales respaldados por schemas, acciones pendientes/deshabilitadas, errores inline e invalidá todas las claves de la organización afectadas después de guardar.
- Las vistas autenticadas viven en `src/app/[org]/(general)/`. Incluí el ID de la organización autenticada en las query keys y limpiá la caché cuando cambie la autenticación.
- Verificá métodos de controllers, records de request/response y reglas de servicios antes de agregar una operación. Los catálogos de consulta deben conservarse así; activar no es eliminar. No inventes endpoints, estadísticas ni campos.
- Leé `docs/backend/contrato.md` para cookies, CSRF, errores, paginación y convenciones de fechas, y los docs de `docs/dominios/` para las reglas y permisos de cada dominio.
- Cada vista de entidad necesita título/icono, buscador y acción de alta cuando la API y el rol permitan crear. Usá TableWorking por defecto; se pueden usar cards para catálogos o agenda. Conservá los indicadores de carga funcionales.
- Las vistas se animan elemento por elemento con las primitivas de `src/components/appear.tsx`: `AppearGroup` como raíz de la vista, `GeneralHeader` y `SearchToolbar` como elementos ya integrados, `AppearItem` para bloques de contenido, y `AppearList` con `AppearArticle` para tarjetas que se montan después de cargar sus datos. Mantené las animaciones por debajo de unos 300 ms; `MotionConfig reducedMotion="user"` en `NavigationViewport` respeta el movimiento reducido. Formularios, menús, modales, paneles y el interior de las tablas siguen siendo inmediatos.
- Mientras una vista carga, mostrá su skeleton en lugar de un loader genérico. `RouteSkeleton` en `src/components/skeletons.tsx` sirve tanto para el overlay de navegación pendiente como para `loading.tsx`; cuando cambie el layout de una vista, actualizá su entrada ahí. Los estados de carga dentro de la vista usan las piezas de skeleton equivalentes (`TableLoading`, `CardsSkeleton`, `ChartSkeleton`).
- Usá Recharts para los gráficos. Tomá los colores de los tokens del tema (`--color-chart-*`, `base-*`, `neutral`), nunca valores hex en los componentes, y ofrecé una tabla de datos accesible cuando el gráfico esté oculto para tecnologías de asistencia.
- Los detalles de peluquería se reutilizan, no se reinventan: la utilidad `awning` (diálogos, superficies tipo vidriera; se tiñe con `--awning-color`), un único `ViewBackdrop` de `src/components/backdrop.tsx` detrás de cada vista y del onboarding (la utilidad `view-backdrop`: un gradiente lento coral, arena y salvia sobre crema con huellas que se desvanecen; lo dibuja el layout, y las vistas y los esqueletos quedan transparentes, sin fondo propio), las piezas de `src/components/grooming-marks.tsx` para los textos de apoyo (`RestingState` para áreas vacías, `Unset` para valores sin cargar, `CalendarLeaf` para fechas en listas, `PawCount` para totales chicos), `HangingSign` para errores y búsquedas sin resultados, y el menú oscuro liso "Café liso" (sin cajas, bordes ni títulos de grupo; una huella chica marca el ítem activo). Mantenelos decorativos (`aria-hidden`, sin eventos de puntero), detrás del contenido y fuera de tablas y formularios.
