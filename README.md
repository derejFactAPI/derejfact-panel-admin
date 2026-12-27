# Panel de administración de DerejFact

Reescritura en React del panel HTML (`derejPanAdmin`). El original no se toca: este proyecto es independiente.

## Abrirlo

Necesita Node 22.22 o superior.

```bash
npm install
npm run demo   # datos inventados, sin API: http://127.0.0.1:5500
npm run dev    # contra la API real
```

`npm run dev` usa `http://127.0.0.1:8000/api/v1`. Para otra dirección, copia `.env.example` como `.env.local` y cambia `VITE_API_URL`. La API debe admitir el origen del panel en CORS.

| Comando | Para qué |
| --- | --- |
| `npm run build` | Revisa los tipos y genera `dist/` |
| `npm run lint` | Reglas de código |
| `npm test` | Pruebas de sesión, formatos y cifras del panel general |

## Cómo está organizado

- `src/api`: cliente HTTP, tipos y valores que acepta la API. Es la única parte que habla con ella.
- `src/app`: sesión, rutas, menú y tema.
- `src/components`: tabla, formulario, ventanas y avisos que usan todas las pantallas.
- `src/components/ui`: piezas de shadcn/ui (Radix) con los colores del panel. Son código propio: se pueden cambiar. Las pantallas usan casi siempre las de `src/components`.
- `src/features`: una carpeta por pantalla.
- `src/demo`: API simulada; solo se carga con `npm run demo`.
- `src/index.css`: todos los colores.

La referencia de la API es `docs/integracion.md` del repositorio DerejFactAPI.

## Quién puede entrar

- `SUPERADMIN`: todas las pantallas.
- `ADMIN_EMPRESA`: su empresa (certificado, plan y saldo), usuarios, compradores, secuenciales (registrar, cambiar vencimiento y bloquear), logs DGII, catálogos, paquetes, planes y comprobantes. La API le entrega solo lo de su empresa.
- `USUARIO_EMPRESA`: compradores (ver, crear y editar; no borrar), logs DGII, catálogos y su perfil.

Los roles y sus pantallas están en `src/app/permisos.ts`. El usuario administrador lo crea el superadministrador desde la ficha de la empresa.

En la demostración, entra con `admin1@example.com` y cualquier contraseña para ver el panel de una empresa.

## Lo que falta en la API

- `GET /comprobantes/` solo admite API Key: la pantalla de comprobantes lo avisa hasta que se abra al superadministrador.
- `GET /clientes/` (pantalla Compradores) devuelve la lista vacía al superadministrador, y tampoco puede crear compradores: por eso no hay botón para añadirlos.
- El certificado digital no se carga desde este panel. Hoy la API solo lo acepta de un superadministrador o del administrador de la empresa, no de la API Key del punto de venta.
- Solo se emiten los tipos 31, 32 y 34. Los demás llevan un aviso; cuando la API los admita, añádelos a `TIPOS_ADMITIDOS` en `src/api/constantes.ts`.
- `GET /empresas/{id}/` no devuelve `direccion` ni `correo`, así que al editar no se pueden mostrar.
- Los permisos `webhooks:*` necesitan la versión de la API que los incluye; con una anterior, crear una clave con ellos da error.

## Correo de recuperación

El enlace del correo usa `FRONTEND_URL`, una variable de la API que por defecto es `http://localhost:3000`. Ponle la dirección de este panel (en local, `http://127.0.0.1:5500`).

## Publicar en Vercel

`vercel.json` ya redirige las direcciones antiguas (`/pages/*.html`). Define `VITE_API_URL` en el proyecto de Vercel antes de publicar.
