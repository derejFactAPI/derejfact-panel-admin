# Integración con la API de DerejFact (web de administración, POS y ERP)

Actualizada el 2026-12-26 sobre `development` en `06d9193` (incluye hasta U14, PR #45).

Este documento sirve para dos cosas:

| Si vas a... | Usas | Lee |
|---|---|---|
| Crear la web para administrar la API | Login (JWT) | Secciones 0 a 5, 7 a 11 |
| Integrar un POS o un ERP | API Key | [Recorrido POS/ERP](#recorrido-para-un-pos-o-erp) y secciones 1, 5, 6, 9 y 10 |

### Apps de la API

| App | Qué maneja | Rutas | En la web | POS/ERP | Sección |
|---|---|---|---|---|---|
| `users` | Sesión y usuarios | `auth/`, `usuarios/` | ✅ | — | 3 |
| `empresas` | Empresas emisoras | `empresas/` | ✅ (faltan datos, ver 4.4) | — | 4.1 |
| `subscriptions` | Planes, suscripciones, paquetes | `planes/`, `suscripciones/`, `paquetes/` | ✅ | — | 4.1 |
| `api_keys` | Credenciales de POS/ERP | `api-keys/` | ✅ | — | 4.2 |
| `sequences` | Rangos e-NCF | `secuencias/`, `secuenciales/` | Ver y bloquear | Registrar y ver | 4.3 |
| `clientes` | Compradores | `clientes/` | ✅ | Solo ver (acordado) | 5 |
| `comprobantes` | Facturas y notas e-CF | `comprobantes/` | ❌ (ver 0.1) | ✅ | 6 |
| `pagos` | Cobro de la suscripción | `pagos/` | ✅ superadmin | — | 7 |
| `dgii` | Catálogos y logs de envío | `provincias/` y otras, `dgii/logs/` | ✅ | — | 8 |
| `webhooks` | Avisos al cliente | `webhooks/` | ❌ sin acceso | ✅ | 6.4 |
| `notificaciones` | Correos automáticos | Sin rutas | — | — | 10 |
| `audit` | Registro de actividad | Sin rutas (solo admin de Django) | — | — | — |
| `core` | Estado del servicio | `health/` | ✅ | ✅ | 8 |

## Reparto acordado de funciones

Acordado el 2026-12-25. **Es el diseño objetivo y no todo existe todavía:** la columna «Hoy» indica qué falta.

- **Superadmin:** nosotros, los desarrolladores de la API.
- **Cliente:** el dueño del POS/ERP que contrata la API (app `empresas`). «Web del cliente» es la de su administrador.
- **Comprador:** a quien el cliente le factura (app `clientes`).

| Función | POS/ERP (API Key) | Web del cliente | Superadmin | Hoy |
|---|---|---|---|---|
| Ver la lista de clientes | ❌ | ❌ | ✅ | Funciona |
| Crear o desactivar un cliente, cambiar RNC o estado | ❌ | ❌ | ✅ | Funciona |
| Ver los datos propios | ❌ | ✅ | ✅ | Funciona |
| Cargar el certificado | ❌ | ✅ el suyo | ✅ | Funciona |
| Dirección y correo | ❌ | ✅ los suyos | ✅ | Solo superadmin por API |
| Teléfono | ❌ | ✅ el suyo | ✅ | **Pendiente** |
| Sesión, perfil y contraseña | ❌ | ✅ | ✅ | Funciona |
| Crear usuarios | ❌ | ❌ | ✅ | Funciona |
| Ver y editar usuarios | ❌ | ✅ los suyos | ✅ | Funciona |
| API Keys | ❌ | ❌ | ✅ | Funciona |
| Crear, emitir y reintentar comprobantes | ✅ | ❌ | ❌ | Funciona |
| Ver comprobantes y su estado | ✅ | Solo ver | Solo ver | **Pendiente** en la web |
| Ver compradores | ✅ | ✅ | ✅ soporte | **Pendiente** para superadmin |
| Crear, editar y borrar compradores | ❌ | ✅ | ✅ soporte | **Pendiente:** el POS aún puede; superadmin no |
| Suministrar secuencias | ✅ | ❌ | ✅ soporte | **Pendiente:** la web aún puede |
| Ver y bloquear secuencias | Solo ver | ✅ | ✅ | Funciona |
| Webhooks | ✅ | ❌ | ❌ | Funciona |
| Crear y editar planes y suscripciones | ❌ | ❌ | ✅ | Funciona |
| Ver su suscripción | ❌ | ✅ | ✅ | Funciona |
| Ver saldo de comprobantes | ✅ | ✅ | ✅ | **Pendiente** en el POS |
| Ver pagos y recibos | ❌ | ✅ los suyos | ✅ | **Pendiente** para el cliente |
| Registrar y confirmar pagos | ❌ | ❌ | ✅ | Funciona |
| Ver catálogos | ✅ | ✅ | ✅ | **Pendiente** en el POS |
| Editar catálogos | ❌ | ❌ | ✅ | Funciona |
| Logs de la DGII | ❌ | ✅ los suyos | ✅ | Funciona |

El usuario común de una empresa hoy solo ve su perfil, los compradores, los catálogos y los logs.

Las secciones siguientes describen cómo se comporta la API **hoy**. Aunque hoy lo permita, el POS/ERP no debe crear compradores y la web no debe registrar secuencias.

## Recorrido para un POS o ERP

**Preparación (una vez, la hace el administrador):** empresa dada de alta con su dirección, suscripción, secuencias y certificado (sección 4), y una API Key con los scopes `comprobantes:crear`, `comprobantes:consultar`, `comprobantes:emitir`, `comprobantes:reintentar` y `comprobantes:consultar-dgii`. Guarda el token en el servidor del ERP o en la configuración protegida del POS. Si es un ERP con varias empresas, usa una key por empresa.

**Por cada venta:**

1. Genera un UUID para la venta y **guárdalo antes de enviar**.
2. `POST comprobantes/` con ese `Idempotency-Key`. Guarda `uuid` y `e_ncf`. Si responde 409 por la key repetida, usa el comprobante que devuelve.
3. `POST comprobantes/{uuid}/emitir/`, una sola vez.
4. `POST comprobantes/{uuid}/consultar-dgii/` y después `GET comprobantes/{uuid}/`, espaciando los intentos, hasta que `estado_dgii` sea `ACEPTADO`, `ACEPTADO_CONDICIONAL` o `RECHAZADO`.

**Si algo falla:**

| Situación | Qué hacer |
|---|---|
| Sin respuesta al crear | Repite con la **misma** `Idempotency-Key` |
| Sin respuesta al emitir | `GET comprobantes/{uuid}/` antes de hacer nada |
| 503 o `ERROR_RED` | `POST {uuid}/reintentar/` |
| 409 al emitir o reintentar | Hay un envío en curso: espera y consulta el detalle |
| `INCIERTO` | No reenviar; consultar |
| `RECHAZADO` | Revisar el motivo (6.3) y crear un comprobante nuevo; consume otra cuota |
| 403 `Cuota agotada.` | Avisar al administrador: hay que comprar paquete |
| 409 `certificado_no_utilizable` | No se creó ni se gastó número: el administrador debe cargar un certificado vigente con su PIN |
| 400 `datos_invalidos` | Corregir los datos; al crear no se gasta número ni cuota |
| 429 | Esperar y reducir la frecuencia |

---

Las rutas y respuestas se comprobaron en una copia local con `DGII_AMBIENTE=simulado`. No se ha probado contra la DGII real. Los cambios posteriores al 2026-12-25 se revisaron leyendo el código, no llamando a la API. Lo que no funciona todavía está en la [sección 10](#10-limitaciones-actuales).

## 0. Guía para construir el frontend

### 0.1 Antes de diseñar: qué se puede hacer desde el navegador

| Módulo | Login del panel (JWT) | Nota |
|---|---|---|
| Sesión, perfil, usuarios | ✅ | |
| Empresas, planes, suscripciones, paquetes | ✅ | Falta el teléfono (4.1) |
| API Keys, pagos | ✅ superadmin | |
| Clientes, secuencias | ✅ | |
| Catálogos, logs DGII | ✅ | |
| **Comprobantes** | ❌ 401 | Solo API Key |
| Webhooks | ❌ 401 | Solo API Key |

**Comprobantes:** la web solo los muestra; nunca los crea ni los emite. Hoy no puede ni verlos con el login: falta que el backend acepte JWT para leerlos, limitado a la empresa del usuario. No pongas una API Key en el código ni en el almacenamiento del navegador para saltarlo.

Mientras tanto, construye el resto del panel.

### 0.2 Sesión

1. `POST auth/login/` devuelve `access` (dura 1 día) y `refresh` (dura 7 días).
2. Envía `Authorization: Bearer <access>` en cada petición.
3. El token no trae el rol: llama a `GET usuarios/me/` y usa `rol` y `empresa`.
4. Ante un 401, llama una vez a `POST auth/token/refresh/` (devuelve solo `access`) y repite. Si falla, vuelve al login.
5. No hay ruta de logout: borra los tokens en el cliente.
6. El frontend debe tener la página `/reset-password?uid=...&token=...`, a la que apunta el correo de recuperación. Su dirección base se configura en el backend con `FRONTEND_URL` (por defecto `http://localhost:3000`).

### 0.3 CORS

- En desarrollo se acepta cualquier origen.
- En producción solo `https://derejfact.com`, `https://samboxderejfact.derejsoft.com`, `https://derejpanel.derejsoft.com` y `http://127.0.0.1:5500`. Otro dominio hay que añadirlo en `core/settings/production.py`.
- La cabecera `Idempotency-Key` **no está permitida** desde el navegador. Envía `"idempotency_key": "<uuid>"` dentro del cuerpo.

### 0.4 Pantallas por rol

| Pantalla | `SUPERADMIN` | `ADMIN_EMPRESA` | `USUARIO_EMPRESA` |
|---|---|---|---|
| Perfil y contraseña | ✅ | ✅ | ✅ |
| Empresas | Ver, crear, editar, desactivar | Ver la suya | — |
| Suscripción y saldo | Todo | Ver | — |
| Planes y paquetes | Todo | Ver | — |
| Usuarios | Todo | Ver y editar los de su empresa | — (la lista llega vacía) |
| Clientes | (sin empresa propia) | Todo | Todo |
| Secuencias | Todo | Ver y administrar | — |
| API Keys, pagos | Todo | — | — |
| Catálogos | Ver y editar | Ver | Ver |
| Logs DGII | Todos | Su empresa | Su empresa |

Oculta lo que el rol no puede usar; el servidor lo rechaza igualmente con 403.

### 0.5 Formato de los errores

El cuerpo cambia según la ruta. Contempla todos:

```json
{"detail": "..."}
{"campo": ["..."]}
{"non_field_errors": ["..."]}
{"error": "..."}
```

`{"error"}` aparece en pagos y recuperación de contraseña. Un 500 puede devolver HTML: no intentes leerlo como JSON.

### 0.6 Detalles que conviene saber

- `POST empresas/` **no devuelve el `id`**: vuelve a pedir la lista y búscala por `rnc`.
- Los PDF exigen la cabecera `Authorization`: descárgalos con `fetch` y muéstralos como `blob`, no con un enlace directo.
- El `token` de una API Key se muestra una sola vez: ofrece copiarlo en ese momento.
- El límite del panel es de 1000 peticiones por hora por usuario: evita refrescos automáticos frecuentes.
- Deshabilita el botón mientras se guarda o se emite, para no repetir la petición.

---

## 1. Conceptos básicos

- Base: `{baseUrl}/api/v1/`. En local: `http://127.0.0.1:8000/api/v1`.
- Todas las rutas terminan en `/`.
- Las listas se paginan de 50 en 50: `{"count", "next", "previous", "results"}`.
- Los montos se envían y reciben como texto decimal: `"1180.00"`.
- Las fechas y horas se devuelven en ISO 8601, en UTC.

### Autenticación

| Quién | Cabecera | Para qué |
|---|---|---|
| Panel (JWT) | `Authorization: Bearer <access>` | Administración |
| POS (API Key) | `Authorization: Api-Key <token>` | Comprobantes, clientes, secuencias, webhooks |

El token de la API Key tiene la forma `<rnc>_<aleatorio>` y solo se muestra al crearlo o rotarlo.

### Límites de peticiones

- 1000 por hora, compartidas por todas las API Keys de una empresa.
- 20 por hora por IP para peticiones sin autenticar (incluye el login).
- Cada API Key tiene además su propio límite, `rate_limit_cantidad` por `rate_limit_ventana` (**100 por hora** si no se cambia). Súbelo antes de usar la key en un POS con más volumen.
- Al superarlos se responde 429; el de la key incluye `Retry-After`.
- La IP del cliente es la última de `X-Forwarded-For`, la que añade Nginx. Vale solo si Nginx es el único proxy. La auditoría (`audit`) anota esa misma IP.

## 2. Qué puede hacer cada credencial

| Ruta (lectura) | Superadmin | Admin de empresa | API Key |
|---|---|---|---|
| `comprobantes/` | 401 | 401 | ✅ |
| `clientes/` | ✅ | ✅ | ✅ |
| `secuenciales/` | ✅ | ✅ | ✅ |
| `empresas/`, `planes/`, `suscripciones/`, `paquetes/` | ✅ | ✅ (lo suyo) | 403 |
| `usuarios/` | ✅ | ✅ (su empresa) | 403 |
| `api-keys/`, `pagos/` | ✅ | 403 | 403 |
| Catálogos, `dgii/logs/` | ✅ | ✅ | 403 |
| `webhooks/` | 401 | 401 | ✅ |

Crear o modificar empresas, usuarios, planes, suscripciones, paquetes, API Keys, pagos y catálogos es solo de superadmin.

### Scopes de la API Key

| Scope | Permite |
|---|---|
| `comprobantes:crear` | `POST comprobantes/` y `POST clientes/` |
| `comprobantes:consultar` | `GET` de comprobantes y clientes |
| `comprobantes:modificar` | `PUT`/`PATCH` de comprobantes y clientes |
| `comprobantes:eliminar` | `DELETE` de clientes (los comprobantes no se borran) |
| `comprobantes:emitir` | `POST comprobantes/{id}/emitir/` |
| `comprobantes:reintentar` | `POST comprobantes/{id}/reintentar/` |
| `comprobantes:consultar-dgii` | `POST comprobantes/{id}/consultar-dgii/` |
| `secuenciales:consultar` | `GET secuenciales/` |
| `empresa:onboarding` | `POST secuencias/` |
| `webhooks:consultar` | `GET webhooks/`, `{id}/` y `{id}/entregas/` |
| `webhooks:gestionar` | `POST webhooks/` y `PUT`/`PATCH`/`DELETE webhooks/{id}/` |

`comprobantes:anular` existe, pero no hay ninguna ruta de anulación.

## 3. Autenticación y usuarios

```http
POST /api/v1/auth/login/
{"email": "admin@empresa.com", "password": "<clave>"}
→ 200 {"access": "...", "refresh": "..."}
```

| Método y ruta | Cuerpo |
|---|---|
| `POST auth/token/refresh/` | `{"refresh": "..."}` |
| `POST auth/recover-password/` | `{"email": "..."}`. Responde 200 exista o no la cuenta |
| `POST auth/reset-password/` | `{"uid": "...", "token": "...", "new_password": "..."}`. `uid` y `token` llegan en el enlace del correo |
| `GET`/`PATCH usuarios/me/` | `nombre`, `apellido` |
| `POST usuarios/me/change-password/` | `{"password_actual": "...", "password_nueva": "..."}` |
| `POST usuarios/` | `email`, `nombre`, `apellido`, `rol`, `empresa`, `password`, `is_active` |
| `DELETE usuarios/{id}/` | Desactiva el usuario |

Un `SUPERADMIN` no lleva empresa; los demás roles sí.

## 4. Alta de una empresa

Orden: empresa → plan → suscripción → paquete o pago → usuario → API Key → secuencias → **pasos manuales**.

### 4.1 Empresa, plan, suscripción y paquete (superadmin)

```http
POST /api/v1/empresas/
{"rnc": "131793916", "razon_social": "Empresa Demo SRL", "nombre_comercial": "Demo",
 "estado": "ACTIVA", "activa": true}
```

`ambiente` es de solo lectura. Acepta `direccion` (hasta 100 caracteres) y `correo` (hasta 80); `telefono` **se ignora**. La dirección es obligatoria para crear comprobantes.

El certificado lo carga el superadmin o el administrador de la empresa (no la API Key), como `multipart/form-data`:

```http
POST /api/v1/empresas/{id}/certificado/
archivo=<.p12, máximo 512 KB>  pin=<PIN>  alias=<opcional>
→ {"id", "alias", "vigencia_desde", "vigencia_hasta", "activo", "certificado_hash", "certificado_vence_at", "estado"}
```

Un certificado vencido o un PIN incorrecto responden 400. Una empresa en `PENDIENTE_CERTIFICADO` pasa a `ACTIVA`.

```http
POST /api/v1/planes/
{"nombre": "Plan Inicial", "descripcion": "Prueba", "limite_comprobantes": 1000,
 "precio_mensual": "1500.00", "precio_anual": "15000.00", "ciclo_disponible": "AMBOS",
 "dias_gracia": 5, "tipos_ecf_permitidos": [31, 32, 33, 34, 41], "activo": true, "orden": 1}
```

```http
POST /api/v1/suscripciones/
{"empresa": "<empresa_id>", "plan": "<plan_id>", "ciclo": "MENSUAL", "estado": "ACTIVA",
 "fecha_inicio": "2026-12-25", "fecha_renovacion": "2027-01-24", "precio_pagado": "1500.00"}
```

`fecha_corte` es opcional.

```http
POST /api/v1/paquetes/
{"empresa": "<empresa_id>", "suscripcion": "<suscripcion_id>", "plan": "<plan_id>",
 "total_comprobantes": 1000, "origen": "SUSCRIPCION", "fecha_vencimiento": "2027-01-24T23:59:59Z"}
```

`estado` y `comprobantes_usados` los controla el sistema. Confirmar un pago también crea un paquete.

Consultas: `GET empresas/{id}/suscripcion/` y `GET empresas/{id}/comprobantes/` (saldo de paquetes activos).

### 4.2 API Key (superadmin)

```http
POST /api/v1/api-keys/
{"empresa": "<empresa_id>", "nombre": "POS Sucursal Norte",
 "scopes": ["comprobantes:crear", "comprobantes:consultar", "comprobantes:emitir",
            "comprobantes:reintentar", "comprobantes:consultar-dgii", "empresa:onboarding"],
 "allowed_ips": [], "expira_at": null, "activa": true}
→ 201 {..., "prefix": "131793916", "token": "131793916_..."}
```

| Método y ruta | Cuerpo |
|---|---|
| `POST api-keys/{id}/revocar/` | `{"motivo": "..."}` |
| `POST api-keys/{id}/rotar/` | `nombre` y `expira_at` opcionales. Responde 201 con el token nuevo |

### 4.3 Secuencias e-NCF (API Key con `empresa:onboarding`)

El tipo y el volumen se deducen de `desde` y `hasta`:

```http
POST /api/v1/secuencias/
{"secuencias": [
  {"desde": "E310000000001", "hasta": "E310000000500", "fecha_vencimiento_secuencia": "2027-12-31"},
  {"desde": "E320000000001", "hasta": "E320000000400"}
]}
→ 201 {"empresa": "...", "rnc": "...", "total_asignado": 900, "idempotente": false, "secuencias": [...]}
```

- `fecha_vencimiento_secuencia` (`AAAA-MM-DD`) es obligatoria en E31 y no puede estar vencida (400).
- Repetir la misma petición responde 200 con `"idempotente": true` y completa una fecha que estuviera vacía.
- 409: ya existe ese tipo con otro rango u otra fecha.
- 403: empresa no habilitada, sin suscripción vigente, volumen mayor que `limite_comprobantes` del plan u onboarding bloqueado.

Administración en `secuenciales/` (`empresa`, `tipo_ecf`, `minimo_asignado`, `maximo_asignado`): `GET {id}/preview/`, `POST {id}/bloquear/` (`{"motivo": "..."}`) y `POST {id}/desbloquear/`.

### 4.4 Preparación del servidor para emitir

No se hace por la API.

| Dato | Cómo se carga hoy |
|---|---|
| Carpeta de XML firmados (`/var/derejfact/xmls/`) con permiso de escritura | Servidor; con `testecf`, `certecf` o `ecf` la aplicación no arranca sin ella |
| Conexión del conciliador (`DGII_CONCILIADOR_DB_*`), para consultar estados | Servidor |

## 5. Compradores (app `clientes`)

Son las personas o empresas a quienes factura cada cliente. Los administra el cliente en su web.

`GET`/`POST clientes/` y `GET`/`PATCH`/`DELETE clientes/{rnc_cedula}/`.

```http
POST /api/v1/clientes/
{"rnc_cedula": "101000002", "razon_social": "Cliente SRL", "email": "c@cliente.com",
 "telefono": "8095551234", "direccion": "Calle 1"}
```

`rnc_cedula` son 9 u 11 dígitos, sin guiones, único por empresa. Un cliente repetido responde hoy 500: consulta antes de crear.

## 6. Comprobantes (solo API Key)

### 6.1 Crear

```http
POST /api/v1/comprobantes/
Idempotency-Key: <uuid>

{
  "tipo_ecf": 31,
  "rnc_comprador": "101000002",
  "razon_social_comprador": "Cliente SRL",
  "cliente": "<cliente_id>",
  "monto_gravado": "1000.00",
  "monto_itbis": "180.00",
  "monto_total": "1180.00",
  "detalles": [{
    "numero_linea": 1, "indicador_facturacion": 1, "nombre_item": "Servicio",
    "indicador_bien_servicio": 2, "cantidad": "1.00", "unidad_medida": 43,
    "precio_unitario_item": "1000.00", "monto_item": "1000.00"
  }]
}
→ 201 {"uuid": "...", "e_ncf": "E310000000001", "server_timestamp": "...",
       "codigo_seguridad": "", "valor_pagar": "1180.00", "sequence_status": "consumed"}
```

**Crear asigna el e-NCF y consume cuota, pero no envía a la DGII.** Después hay que llamar a `emitir/`.

- `emitir_inmediatamente` (por defecto `true`) deja el comprobante en `PENDIENTE`; **tampoco lo envía**. Envía `false` si quieres dejarlo en `BORRADOR` para editarlo.
- Usa siempre un `Idempotency-Key` UUID. Si se repite, responde 409 con el comprobante ya creado. Un valor que no sea UUID responde 400, sin consumir nada.
- Secuencia agotada, bloqueada, inexistente o vencida: 409, sin consumir e-NCF ni cuota.

| Tipo | Requisitos |
|---|---|
| 31 | `rnc_comprador` y `razon_social_comprador` |
| 32 | Desde RD$250,000: `rnc_comprador` o `cedula_comprador` |
| 33 | No admitido todavía (400) |
| 34 | `comprobante_referencia` y `codigo_modificacion` (1 a 5) |
| 41 | No admitido todavía (400) |

Líneas:

- `indicador_facturacion`: 1 (ITBIS 18 %), 2 (16 %), 3 (0 %), 4 (exento). El 0 no se admite.
- `indicador_bien_servicio`: 1 bien, 2 servicio.
- `unidad_medida`: código del catálogo `unidades-medida/`.
- `unidad_medida` va de 1 a 62.
- Al menos una línea; `numero_linea` no se repite.
- `cantidad` y precio mayores que cero; `descuento_monto` entre 0 y precio × cantidad.
- `monto_item` = `cantidad × precio_unitario_item − descuento_monto`.
- `monto_item` y los totales pueden omitirse. Si se envían, se toleran diferencias de ±1 por línea; siempre se guarda lo que calcula el servidor.
- `condicion_pago`: `CONTADO` o `CREDITO` (`LIBRE` se rechaza). `fecha_emision` no puede ser futura.

El servidor valida esto antes de consumir e-NCF y cuota. No sustituye la validación de la DGII: un comprobante rechazado ya gastó ambos.

### 6.2 Consultar y editar

- `GET comprobantes/`: lista, del más reciente al más antiguo, sin líneas.
- `GET comprobantes/{id}/`: detalle con líneas, `estado`, `estado_dgii` y `track_id_dgii`.
- `PATCH` o `PUT comprobantes/{id}/`: solo en `BORRADOR` sin XML firmado. Solo cambian los campos enviados.

Editables: `rnc_comprador`, `cedula_comprador`, `razon_social_comprador`, `direccion_comprador`, `cliente`, `comprobante_referencia`, `fecha_vencimiento_pago`, `condicion_pago`, `observaciones`, `ncf_modificado`, `codigo_modificacion`, `razon_modificacion`. Cualquier otro campo responde 400. `DELETE` responde 405.

### 6.3 Emitir, consultar y reintentar

| Ruta | Cuándo | Respuesta |
|---|---|---|
| `POST {id}/emitir/` | `estado_dgii` = `SIN_ENVIAR` | 200 `{"id", "encf", "estado", "estado_dgii"}`; 503 si no hay conexión con la DGII |
| `POST {id}/consultar-dgii/` | Ya enviado y con `track_id_dgii` | 202 `{"id", "estado_dgii", "task_id", "detail"}` |
| `POST {id}/reintentar/` | Tras `ERROR_RED` | 202 `{"detail", "task_id"}` |

`emitir` y `reintentar` responden 409 si ya hay un envío en curso y 403 si la empresa no está habilitada.

Crear y `emitir/` comprueban el certificado y los datos (doc 036). La respuesta trae `detail` y `codigo`:

- 409 `certificado_no_utilizable`: no hay certificado, está vencido, dañado o el PIN no corresponde.
- 400 `datos_invalidos`: los datos no cumplen el formato del e-CF; `errores` lista las líneas que rechaza el XSD.
- 409 `ambiente_incompatible` (solo `emitir/`): el comprobante es de otro ambiente DGII.

Al crear no se gasta e-NCF ni cuota. En `emitir/` se añaden `estado` y `estado_dgii`.

- Emitir deja normalmente `EMITIDO` / `ENVIADO`. El resultado final se obtiene con `consultar-dgii/` y leyendo el detalle.
- Un E32 menor de RD$250,000 se envía como resumen (RFCE): `emitir/` devuelve el resultado final (`ACEPTADO`, `ACEPTADO_CONDICIONAL` o `RECHAZADO`), sin `track_id_dgii`, y no hace falta `consultar-dgii/`.
- El sistema no envía dos veces el mismo comprobante. Si el resultado de un envío es dudoso queda `INCIERTO` y no se reenvía.
- Si `emitir/` no responde (timeout), consulta el detalle antes de hacer nada.
- Tras un 503, usa `reintentar/`; conserva el mismo e-NCF.
- No llames a `reintentar/` si no hubo error de red.

| `estado_dgii` | Significado |
|---|---|
| `SIN_ENVIAR` | No se ha enviado |
| `ENVIADO` | Enviado, sin veredicto |
| `ACEPTADO` / `ACEPTADO_CONDICIONAL` | Aceptado |
| `RECHAZADO` | Rechazado |
| `ERROR_RED` | No llegó; se puede reintentar |
| `INCIERTO` | No se sabe si llegó; no reenviar |

**Rechazos:**

- El motivo se guarda, pero `GET comprobantes/{id}/` **no lo devuelve**. Se ve en `GET dgii/logs/?comprobante_id={id}` (login del panel), en `codigo_dgii`, `mensaje_dgii` y `respuesta_raw`.
- La cuota **no se devuelve**.
- El e-NCF no se reutiliza y queda registrado como número viciado.

### 6.4 Avisos por webhook (solo API Key)

Necesita los permisos `webhooks:consultar` y `webhooks:gestionar`; ninguno incluye al otro y las claves creadas antes no los tienen.

```http
POST /api/v1/webhooks/
{"nombre": "ERP", "url": "https://mi-erp.example/avisos",
 "eventos": ["comprobante.aceptado", "comprobante.rechazado"]}
→ 201 {..., "secret": "..."}
```

- El `secret` se muestra **solo en esta respuesta**: guárdalo.
- `url` debe ser `https` y pública, sin usuario ni clave.
- `eventos` es obligatorio al crear y nunca vacío. Hoy solo se envían `comprobante.aceptado` y `comprobante.rechazado`; `comprobante.anulado`, `paquete.agotado` y `certificado.por_vencer` se aceptan pero todavía no se envían.
- `PATCH {"activo": false}` detiene los avisos sin borrar. `DELETE` borra también el historial de entregas.
- `GET webhooks/{id}/entregas/` muestra cada envío y su resultado.
- Revocar la API Key **no detiene los webhooks** que se registraron con ella: revísalos y bórralos.

Cada aviso lleva `X-DerejSoft-Event` y `X-DerejSoft-Signature: sha256=<hex>`. La clave HMAC no es el `secret` tal cual, sino el texto hexadecimal de su SHA-256, y se firma el cuerpo exacto recibido:

```python
import hashlib, hmac

def firma_valida(secreto: str, cuerpo: bytes, cabecera: str) -> bool:
    clave = hashlib.sha256(secreto.encode()).hexdigest().encode()
    esperada = "sha256=" + hmac.new(clave, cuerpo, hashlib.sha256).hexdigest()
    return hmac.compare_digest(esperada, cabecera)
```

La firma no incluye fecha: el receptor debe tolerar avisos repetidos. Responde con un código 2xx; no se siguen redirecciones y se hacen hasta 5 intentos.

## 7. Pagos (solo superadmin)

```http
POST /api/v1/pagos/
{"empresa": "<empresa_id>", "suscripcion": "<suscripcion_id>", "plan": "<plan_id>",
 "tipo_pago": "RENOVACION"}
```

- **No envíes `monto`** (responde 400): lo calcula el servidor según el plan, con prorrateo en el primer pago si hay `fecha_corte`.
- `tipo_pago`: `RENOVACION` (por defecto) o `ADICIONAL` (compra un paquete sin cambiar fechas).
- Opcionales: `moneda`, `metodo_pago` (`EFECTIVO`, `TRANSFERENCIA`, `DEPOSITO`, `CHEQUE`, `OTRO`), `referencia`, `observaciones`.
- Solo puede haber una renovación pendiente por empresa.

Confirmar:

```http
PATCH /api/v1/pagos/{id}/actualizar_confirmacion/
{"metodo_pago": "TRANSFERENCIA", "referencia": "TRF-12345"}
→ 200 {"pago": {...}, "suscripcion": {...}, "paquete": {...}, "historial": {...}}
```

`referencia` es obligatoria si el método no es `EFECTIVO`. Confirmar una renovación hoy activa el período que empieza en la `fecha_renovacion` actual.

| Método y ruta | Uso |
|---|---|
| `GET pagos/` | Solo pendientes; otros con `?estado=CONFIRMADO` o `RECHAZADO` |
| `GET pagos/historial/?empresa=<id>` | Historial |
| `POST pagos/{id}/rechazar/` | Rechaza un pendiente |
| `GET pagos/{id}/pdf/a4/`, `pdf/80mm/` | Recibo en PDF |
| `POST pagos/{id}/confirmar/` | Obsoleto; usar `actualizar_confirmacion` |

## 8. Catálogos y logs (JWT)

| Ruta | Clave en la URL |
|---|---|
| `provincias/`, `municipios/?provincia=<codigo>` | `codigo` |
| `unidades-medida/`, `impuestos-adicionales/`, `formas-pago/` | `codigo` |
| `monedas/` | `codigo_iso` |
| `dgii/logs/` | Filtros `comprobante_id`, `estado`, `tipo_operacion`, `fecha_desde`, `fecha_hasta` |

La API Key no puede leer los catálogos: el POS debe tenerlos guardados.

`GET health/?simple=1` no requiere autenticación y responde 200 o 503.

## 9. Errores

| Código | Cuándo |
|---|---|
| 400 | Datos inválidos; el cuerpo indica el campo |
| 401 | Sin credenciales, o key inválida, revocada o expirada |
| 403 | Falta scope, IP no autorizada, sin permiso, empresa no habilitada o cuota agotada |
| 404 | No existe o es de otra empresa |
| 405 | Método no permitido |
| 409 | `Idempotency-Key` repetida, estado no modificable, envío en curso, conflicto de rango, secuencia no disponible, certificado no utilizable o ambiente incompatible |
| 429 | Límite de peticiones (general o de la API Key) |
| 500 | Ver sección 10. La respuesta puede ser HTML, no JSON |
| 503 | Sin conexión con la DGII al emitir |

## 10. Limitaciones actuales

- **Correos automáticos** (recibos y alertas): las tareas están reparadas; necesitan los workers de Celery y un servidor de correo configurado. No se han probado en un servidor.
- **Consulta automática a la DGII:** no está garantizada; pídela con `consultar-dgii/`.
- **E33 y E41:** no se admiten.
- **E32 menor de RD$250,000 en `INCIERTO`:** todavía no se puede consultar en la DGII. No lo reenvíes ni crees otro por la misma venta.
- **Anulación de comprobantes:** no existe.
- **Pueden responder 500 en lugar de un error claro:** cliente repetido e identificadores o fechas mal formados.

El detalle técnico está en `docs/auditoria-2026-12-25.md` (rama local `docs/auditoria-2026-12-25`, sin subir).

## 11. Referencia de datos

Campos que devuelve cada recurso. Salvo donde se indique, los recursos admiten `GET` (lista y `{id}/`), `POST`, `PUT`, `PATCH` y `DELETE`, con los permisos de la sección 0.4.

| Recurso | Campos de respuesta |
|---|---|
| `empresas/` (lista, superadmin) | `id, rnc, razon_social, nombre_comercial, ambiente, estado, activa, creado_at` |
| `empresas/{id}/` (superadmin) | Los anteriores más `certificado_hash, certificado_vence_at, certificado_vence_pronto, deleted_at, actualizado_at` |
| `empresas/` (admin de empresa) | `id, rnc, razon_social, nombre_comercial, ambiente, estado, activa, certificado_vence_at, certificado_vence_pronto, creado_at` |
| `empresas/{id}/suscripcion/` | `id, plan_detalle{nombre, limite_comprobantes, ciclo_disponible}, ciclo, estado, fecha_inicio, fecha_renovacion, precio_pagado, esta_activa, creado_at` |
| `empresas/{id}/comprobantes/` | `empresa_id, empresa_rnc, total_paquetes_activos, paquetes[{id, total_comprobantes, comprobantes_usados, comprobantes_restantes, estado, origen, fecha_vencimiento, disponible, fecha_compra}]` |
| `usuarios/` | `id, email, nombre, apellido, rol, empresa, empresa_detalle{id, razon_social, rnc}, is_active, creado_at` (superadmin ve además `intentos_fallidos, bloqueado_hasta, ultimo_login_ip`) |
| `planes/` | `id, nombre, descripcion, limite_comprobantes, precio_mensual, precio_anual, ciclo_disponible, dias_gracia, tipos_ecf_permitidos, activo, orden, creado_at, actualizado_at` |
| `suscripciones/` | `id, empresa, plan, ciclo, estado, fecha_inicio, fecha_renovacion, fecha_corte, precio_pagado, dias_gracia, esta_activa, creado_at, actualizado_at` |
| `paquetes/` | `id, empresa, suscripcion, plan, total_comprobantes, comprobantes_usados, comprobantes_restantes, estado, origen, fecha_compra, fecha_vencimiento, creado_at` |
| `api-keys/` | `id, empresa, empresa_detalle, nombre, prefix, scopes, allowed_ips, rate_limit_cantidad, rate_limit_ventana, activa, expira_at, revocado_at, revocado_por, revocado_motivo, ultimo_uso_at, ultimo_uso_ip, creado_at, actualizado_at` |
| `webhooks/` | `id, nombre, url, eventos, estado, activo, ultimo_intento_at, ultimo_http_status, secret, creado_at, actualizado_at` (`secret` solo al crear) |
| `webhooks/{id}/entregas/` | `id, evento, estado, intentos, max_intentos, ultimo_http_status, error_mensaje, proximo_intento_at, entregado_at, creado_at` |
| `clientes/` | `id, rnc_cedula, razon_social, direccion, email, telefono, creado_at, actualizado_at` |
| `secuenciales/` | `id, empresa, tipo_ecf, ultimo_numero, minimo_asignado, maximo_asignado, fecha_vencimiento_secuencia, bloqueado, motivo_bloqueo, fecha_bloqueo, usuario_bloqueo, proximo_encf, porcentaje_uso, casi_agotado, creado_at, actualizado_at` |
| `pagos/` (lista) | `id, empresa, empresa_nombre, suscripcion, plan, plan_nombre, monto, moneda, metodo_pago, referencia, fecha_pago, observaciones, estado, confirmado_por, fecha_confirmacion, creado_at, actualizado_at` |
| `pagos/{id}/` | Los anteriores más `empresa_rnc, confirmado_por_username, rechazado_por, rechazado_por_username, fecha_rechazo` |
| `pagos/historial/` | `id, empresa, empresa_nombre, empresa_rnc, suscripcion, plan, plan_nombre, pago, paquete, periodo_mes, periodo_ano, monto_pagado, comprobantes_asignados, creado_at` |
| `comprobantes/` | `id, empresa, tipo_ecf, encf, rnc_emisor, rnc_comprador, cedula_comprador, razon_social_comprador, direccion_comprador, cliente, comprobante_referencia, fecha_emision, fecha_vencimiento_pago, condicion_pago, monto_gravado, monto_exento, monto_itbis, monto_impuesto_adicional, monto_total, monto_avance_pago, saldo_anterior, valor_pagar, indicador_monto_gravado, estado, estado_dgii, ambiente, track_id_dgii, codigo_seguridad_dgii, fecha_hora_firma, impresion_url, qr_data, ncf_modificado, codigo_modificacion, razon_modificacion, subtotal, descuento, observaciones, intentos_envio, creado_at, actualizado_at` (el detalle añade `detalles`) |
| `dgii/logs/` (solo lectura) | `id, empresa, empresa_rnc, comprobante, comprobante_encf, ambiente, tipo_operacion, tipo_operacion_display, endpoint, http_status, estado_respuesta, codigo_dgii, mensaje_dgii, respuesta_raw, exitoso, codigo_error, mensaje, duracion_ms, celery_task_id, creado_at` |
| `provincias/`, `formas-pago/` | `codigo, nombre` |
| `municipios/` | `codigo, provincia, provincia_nombre, nombre` |
| `unidades-medida/` | `codigo, abreviatura, nombre` |
| `monedas/` | `codigo_iso, nombre` |
| `impuestos-adicionales/` | `codigo, nombre, descripcion, tipo, tasa` |

Particularidades:

- `DELETE` en `empresas/` y `usuarios/` desactiva, no borra. En `api-keys/` revoca. Los pagos y comprobantes no se borran.
- Borrar un plan o una suscripción en uso responde 500: ofrece desactivar (`activo`) o cambiar `estado`.
- En `secuenciales/` no se pueden cambiar `empresa`, `tipo_ecf`, `minimo_asignado` ni `maximo_asignado` después de crear.
- `GET api-keys/` filtra con `?empresa=`, `activa=true|false`, `expirada=true|false`, `prefix=` y `nombre=`.

### Valores permitidos

| Campo | Valores |
|---|---|
| Rol | `SUPERADMIN`, `ADMIN_EMPRESA`, `USUARIO_EMPRESA` |
| Estado de empresa | `PENDIENTE_CERTIFICADO`, `ACTIVA`, `SUSPENDIDA`, `CANCELADA` |
| Estado de suscripción | `ACTIVA`, `SUSPENDIDA`, `CANCELADA`, `VENCIDA` |
| Ciclo | `MENSUAL`, `ANUAL` (en planes también `AMBOS`) |
| Estado de paquete | `ACTIVO`, `AGOTADO`, `VENCIDO`, `CANCELADO` |
| Origen de paquete | `SUSCRIPCION`, `COMPRA_ADICIONAL` |
| Estado de pago | `PENDIENTE`, `CONFIRMADO`, `RECHAZADO` |
| Moneda de pago | `DOP`, `USD` |
| Estado de comprobante | `BORRADOR`, `PENDIENTE`, `EMITIDO`, `ACEPTADO`, `RECHAZADO`, `ANULADO`, `ERROR`, `CONTINGENCIA` |
| `estado_dgii` | Ver 6.3; además `EN_PROCESO`, `NO_ENCONTRADO`, `CONTINGENCIA` |
| `condicion_pago` | `CONTADO` (por defecto), `CREDITO` |
| `indicador_monto_gravado` | 0 (montos sin ITBIS), 1 (con ITBIS incluido) |
| `rate_limit_ventana` | `MINUTE`, `HOUR`, `DAY` |
