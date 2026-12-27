# Mondrian

Un clon de Notion, **local-first**: las páginas se guardan en el navegador y se sincronizan en tiempo real entre dispositivos a través de un servidor propio. Sin conexión se sigue usando igual.

> Nombre provisorio (por el pintor Piet Mondrian).

## Stack

- **Vite + React 19 + TypeScript** (SPA).
- **TanStack Router** (routing type-safe; camino aditivo hacia TanStack Start).
- **BlockNote** — editor de bloques estilo Notion (sobre ProseMirror), en modo `collaboration`.
- **Yjs + y-indexeddb** — documento por página como CRDT, persistido localmente.
- **Hocuspocus** (Node) — servidor que guarda y reparte los documentos.
- **Zustand** (estado de UI), **Tailwind CSS v4** + primitivos **Radix** (estilo shadcn), **cmdk** (command palette).

## Cómo correrlo

Requiere Node 22.22+, 24.15+ o 26+ (ver `.nvmrc`) y **pnpm** (versión fijada en `packageManager`).

```bash
pnpm install
pnpm dev        # servidor de desarrollo (Vite)
pnpm dev:server # sincronización, en otra terminal (opcional; datos en ./data)
pnpm build      # type-check + build de producción
pnpm test       # tests de dominio, persistencia, sincronización y UI (Vitest)
pnpm lint       # ESLint
pnpm typecheck  # tsc -b
```

## Docker

Dos contenedores: `mondrian` (nginx, con la app, en el puerto 8095; se cambia con `MONDRIAN_PORT`) y `mondrian-sync` (guarda y reparte las páginas; se entra por `/sync`, a través de nginx):

```bash
cp .env.example .env  # y completarlo: ver "Inicio de sesión"
docker compose up -d --build
```

Necesita la red de Docker `services`, que comparte con el proxy. Si no existe: `docker network create services`.

En la Raspberry Pi vive en `~/proyectos/mondrian` y se abre en https://mondrian.schenk.com.ar, solo desde la red de casa. Para actualizarla con lo último de `main`:

```bash
ssh pi 'cd ~/proyectos/mondrian && git pull --ff-only && docker compose up -d --build'
```

### Dónde están los datos

- **En el servidor**, en el volumen `mondrian_data`: un archivo por página más el árbol. `docker compose down` los conserva; `docker compose down -v` **los borra**.
- **En cada navegador**, una copia de todas las páginas. Por eso anda sin conexión: al volver, los cambios se combinan.
- Una página eliminada desaparece de todos los dispositivos, pero su archivo queda en el volumen: todavía no hay limpieza ni papelera.

### Inicio de sesión

Se entra con una cuenta de Google, y solo las de `MONDRIAN_USERS`. Todas comparten las mismas páginas. Es gratis y no usa ningún secreto: el botón de Google entrega un token firmado y el servidor verifica la firma.

En [Google Auth Platform](https://console.cloud.google.com/auth/clients), un cliente OAuth de tipo «aplicación web» con estos **orígenes de JavaScript autorizados** (sin URI de redireccionamiento): la dirección de la app y, para desarrollo, `http://localhost` y `http://localhost:5173`. Google no acepta direcciones IP. En modo de prueba, cada cuenta va además en «Audience → Test users».

- **Dar o quitar acceso**: editar `MONDRIAN_USERS` en `.env` y `docker compose up -d`. Al quitar una cuenta, sus sesiones dejan de valer.
- Una sesión dura hasta 90 días sin uso. Internet hace falta solo para iniciarla.
- **Cerrar sesión** borra las páginas guardadas en ese navegador. El login protege el servidor, no los dispositivos: quien usa un navegador con la sesión iniciada ve todo.
- Sin iniciar sesión se pueden usar las páginas de ese navegador, sin sincronizar.
- En desarrollo no hay login, salvo que `.env` lo configure. Escuchando en la red, el servidor no arranca sin él.

Solo se aceptan conexiones desde las direcciones de `MONDRIAN_ORIGINS` (se puede cambiar en `.env`), para que otro sitio web no pueda leer las páginas.

## Qué incluye (MVP)

- Editor de bloques (slash menu, headings, listas, to-dos, código, imágenes, anidado, drag handles).
- Páginas anidadas en el sidebar: crear, navegar, **renombrar**, **eliminar** (en cascada, con confirmación).
- **Drag & drop** para reordenar y reparentar páginas (con indentación según la profundidad).
- **Iconos/emoji** por página (emoji picker), reflejados en el sidebar y el título.
- **Bases de datos** full-page con vistas **Tabla**, **Tablero** (kanban) y **Calendario**, con drag & drop de tarjetas: columnas Texto / Número / Selección / Fecha / Casilla, filas editables, alta/baja de filas y columnas, opciones de selección con color.
- **Sincronización** entre dispositivos en tiempo real, con cursores. Funciona sin conexión.
- **Respaldo**: exportar todo a un archivo e importarlo (menú «⋯» abajo en el sidebar). Importar agrega lo que falta: no borra ni vuelve atrás lo que ya está.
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
- La **persistencia** vive detrás de los puertos `WorkspaceStore`, `DocProvider` y `SyncStatusSource`, y se arma en [`src/infrastructure/composition.ts`](src/infrastructure/composition.ts).
- La **sincronización** usa Yjs con [Hocuspocus](https://github.com/ueberdosis/hocuspocus). El servidor está en [`server/`](server). En cada conexión se intercambian primero las páginas y después el árbol, así ningún dispositivo ve una página cuyo contenido todavía no llegó al servidor. Se sincronizan todas, no solo la abierta ([`syncWorkspace.ts`](src/infrastructure/sync/syncWorkspace.ts)).
- El **contenido inicial** de una página lo escribe una sola vez quien la crea. Si cada dispositivo completara por su cuenta una página vacía, al combinarlas quedarían dos raíces o columnas repetidas.
- La **búsqueda** lee el texto de cada página directo de IndexedDB, sin abrirla ni escribir en ella (`DocProvider.readText`).
- La **vista** de cada base de datos (tabla, tablero o calendario) se guarda en su documento.
- El **orden de páginas** usa fractional indexing, para reordenar sin conflictos bajo colaboración. Si al combinar cambios quedan ciclos o páginas huérfanas, se muestran en la raíz: ninguna página se pierde de vista.

## Pendiente

- Respaldo automático del volumen en otro equipo.
- Que la app cargue aunque el servidor no esté accesible (hoy sigue andando solo si ya estaba abierta).
- Cambios simultáneos y sin conexión sobre el título, el icono o la posición de una **misma** página: queda solo uno de ellos. En el contenido se combinan.
- Las imágenes se guardan dentro del documento: muchas en una página la hacen pesada.
- Reordenar tarjetas dentro de una columna del tablero, filtros y orden en las bases de datos.
