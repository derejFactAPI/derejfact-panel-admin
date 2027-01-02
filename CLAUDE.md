# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Panel de administración de DerejFact (facturación electrónica ante la DGII): React 19, TypeScript, Vite y Tailwind 4. El usuario escribe en español, y el código, los comentarios, la interfaz y los commits van en español.

## Comandos

Usa **pnpm**, no npm. Necesita Node 22.22 o superior.

```bash
pnpm install
pnpm demo     # API simulada en memoria, http://127.0.0.1:5500
pnpm dev      # contra la API real (VITE_API_URL; por defecto http://127.0.0.1:8000/api/v1)
pnpm build    # tsc --noEmit y vite build
pnpm lint
pnpm test
pnpm test src/lib/formato.test.ts    # un archivo
pnpm test -t "parte del nombre"      # una prueba por nombre
```

`node_modules` puede estar instalado desde Windows. Si los comandos fallan desde WSL por eso, no lo reinstales encima: trabaja en una copia del proyecto fuera del repositorio.

## Git

Cada cambio va en su propia rama, que sale de `development` y se une a ella con `--no-ff`. A `main` solo se pasa después de que el usuario haya probado.

## Arquitectura

**Datos.** Solo `src/api` habla con la API. `cliente.ts` pone el token, renueva la sesión ante un 401 (una sola renovación compartida), traduce los errores a `ApiError` y recorre la paginación con `api.todos`. `consultas.ts` envuelve cada lista en un hook de TanStack Query cuya clave empieza por la ruta de la API; `useCambio` invalida por esa ruta, así que una consulta nueva debe seguir la misma forma para refrescarse tras un cambio. La API limita las peticiones por hora: por eso `main.tsx` no vuelve a pedir al cambiar de ventana ni reintenta los errores 4xx.

**Roles.** `SUPERADMIN`, `ADMIN_EMPRESA` y `USUARIO_EMPRESA`. Una pantalla se declara en tres sitios: la ruta (`app/rutas.tsx`), el permiso (`app/permisos.ts`, con su prueba) y el menú (`app/Marco.tsx`, del que también salen la paleta y las migas). Ocultar es comodidad: quien niega el acceso es la API.

**Dos paneles de inicio.** El superadmin ve `features/dashboard/Inicio.tsx`; las cuentas de empresa, `features/miEmpresa/MiEmpresa.tsx`. Ambos usan `features/dashboard/piezas.tsx` (tarjeta con tendencia, conteo por estado y gráfica), así que un cambio ahí afecta a los dos. Los cálculos van en `dashboard/resumen.ts`, que tiene pruebas. Las cifras salen de datos reales de la API: si no hay historial para comparar, la tarjeta lo dice.

Las cuentas de empresa **no** tienen Planes, Usuarios ni Compradores (los compradores se gestionan en el punto de venta), aunque `docs/integracion.md` lo permita. Cuando se pidan cambios para las empresas, no toques lo del superadmin.

**Aislar fallos y cargas.** `components/Aislar` contiene el fallo de un bloque para que el resto de la pantalla siga viva; `components/Cargas` tiene los esqueletos y `Carga`.

**Demostración.** `demo/servidor.ts` sustituye `fetch` y filtra por empresa las listas que nombra, imitando a la API. Si una pantalla usa una ruta o un campo nuevos, añádelos ahí y en `demo/datos.ts`. La demo usa rutas con `#`; el resto, rutas normales.

**Componentes.** `components/ui` es shadcn/ui copiado a mano (no hay `components.json`) y se puede editar. Las pantallas usan sobre todo lo de `src/components` (`Tabla`, `Formulario`, `Dialogo`, `basicos`). La interfaz debe verse como shadcn, no imitar el panel HTML antiguo. Los colores están solo en `src/index.css`. Los gráficos (recharts) se cargan con `lazy`.

## La API

Su referencia es `docs/integracion.md`; el código está en el repositorio hermano `../derejfactAPI` (Django), que es solo de consulta.

- `GET /comprobantes/` solo admite API Key (menos `atascados/`, `{id}/xml/` y `{id}/reenviar/`, que aceptan al administrador de empresa). No pongas una en el navegador; el panel cuenta los comprobantes a partir de `/dgii/logs/`.
- `GET /clientes/` devuelve la lista vacía al superadmin.
- Solo se emiten los tipos 31, 32, 33, 34 y 41 (`TIPOS_ADMITIDOS` en `api/constantes.ts`).
- `ecf-recibidos/`, `aprobaciones-recibidas/` y `atascados/` responden 403 al superadmin.
- Si el titular del certificado no coincide, la API responde `titular_sin_confirmar`: `confirmar_titular` solo se envía tras un sí de la persona.
