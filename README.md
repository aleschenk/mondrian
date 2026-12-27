# Mondrian

Un clon de Notion. **v1 es frontend-only y local-first**: las páginas y su contenido se guardan en el navegador (IndexedDB), pero el modelo de documento ya es un CRDT (Yjs), de modo que sumar **colaboración en tiempo real** y un **backend en Go** más adelante es aditivo — sin reescribir la UI ni el editor.

> Nombre provisorio (por el pintor Piet Mondrian).

## Stack

- **Vite + React 19 + TypeScript** (SPA, sin servidor Node).
- **TanStack Router** (routing type-safe; camino aditivo hacia TanStack Start).
- **BlockNote** — editor de bloques estilo Notion (sobre ProseMirror), en modo `collaboration`.
- **Yjs + y-indexeddb** — documento por página como CRDT, persistido localmente.
- **Zustand** (estado de UI), **Tailwind CSS v4** + primitivos **Radix** (estilo shadcn), **cmdk** (command palette).

## Cómo correrlo

Requiere Node 22.22+, 24.15+ o 26+ (ver `.nvmrc`) y **pnpm** (versión fijada en `packageManager`).

```bash
pnpm install
pnpm dev        # servidor de desarrollo (Vite)
pnpm build      # type-check + build de producción
pnpm test       # tests de dominio, persistencia y UI (Vitest)
pnpm lint       # ESLint
pnpm typecheck  # tsc -b
```

## Docker

Compila la app y la sirve con nginx en el puerto 8095 (se cambia con `MONDRIAN_PORT`):

```bash
docker compose up -d --build
```

Necesita la red de Docker `services`, que comparte con el proxy. Si no existe: `docker network create services`.

En la Raspberry Pi vive en `~/proyectos/mondrian` y se abre en https://mondrian.schenk.com.ar, solo desde la red de casa. Para actualizarla con lo último de `main`:

```bash
ssh pi 'cd ~/proyectos/mondrian && git pull --ff-only && docker compose up -d --build'
```

> El contenedor solo sirve la app: **las páginas se guardan en cada navegador**, no en el servidor. No se comparten entre dispositivos, y cada dirección (`localhost:5173`, la IP de la Pi, un dominio) tiene sus propios datos.

## Qué incluye (MVP)

- Editor de bloques (slash menu, headings, listas, to-dos, código, imágenes, anidado, drag handles).
- Páginas anidadas en el sidebar: crear, navegar, **renombrar**, **eliminar** (en cascada, con confirmación).
- **Drag & drop** para reordenar y reparentar páginas (con indentación según la profundidad).
- **Iconos/emoji** por página (emoji picker), reflejados en el sidebar y el título.
- **Bases de datos** full-page con vistas **Tabla**, **Tablero** (kanban) y **Calendario**, con drag & drop de tarjetas: columnas Texto / Número / Selección / Fecha / Casilla, filas editables, alta/baja de filas y columnas, opciones de selección con color.
- Persistencia local: el árbol y el contenido sobreviven al reload (IndexedDB).
- Command palette (**Cmd/Ctrl + K**) para buscar en títulos y contenido (sin distinguir acentos), y crear páginas.
- Tema claro/oscuro.
- Carga diferida: el editor, las bases de datos y el selector de emojis se descargan al usarlos.

## Arquitectura

Tres capas, con dependencias apuntando hacia el dominio:

```
src/
  domain/           # PURO: Value Objects, lógica de árbol (funciones puras), puertos (interfaces)
  infrastructure/   # adaptadores Yjs/IndexedDB que implementan los puertos + composition root
  features/         # UI React (depende de domain/ports, nunca de infrastructure)
  app/              # layout, router y composition (PersistenceProvider)
  components/ui/    # primitivos estilo shadcn
```

- El **dominio** no conoce React, Yjs ni IndexedDB. Las primitivas se modelan como Value Objects (`PageId`, `PageTitle`, `FractionalOrder`) con branded types.
- La **persistencia** vive detrás de los puertos `WorkspaceStore` y `DocProvider`. La implementación local (`createLocalPersistence`) se cambia por una remota (Go + y-websocket) en un solo lugar: [`src/infrastructure/composition.ts`](src/infrastructure/composition.ts).
- La **búsqueda** lee el texto de cada página directo de IndexedDB, sin abrirla ni escribir en ella (`DocProvider.readText`).
- La **vista** de cada base de datos (tabla, tablero o calendario) se guarda en su documento.
- El **orden de páginas** usa fractional indexing, para reordenar sin conflictos bajo colaboración. Si al combinar cambios quedan ciclos o páginas huérfanas, se muestran en la raíz: ninguna página se pierde de vista.

## Preparado para el futuro (no implementado aún)

- **Tiempo real:** cada página ya es un `Y.Doc` con una `Awareness` local. Agregar un `WebsocketProvider` en [`YjsDocProvider`](src/infrastructure/yjs/YjsDocProvider.ts) habilita cursores en vivo — el editor no cambia.
- **Backend Go:** implementar los puertos contra el API (REST/WS). La UI no se toca.
- **Pendientes de UI:** compartir/permisos, reordenar tarjetas dentro de una columna del tablero, filtros y orden en las bases de datos.
