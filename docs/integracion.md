# Integración con la API de DerejFact (web de administración, POS y ERP)

Actualizada el 2027-01-01 sobre `development` en `acb5363` (incluye hasta la PR #126).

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
| `recepcion` | e-CF que otros envían a la empresa y respuestas de sus compradores | `ecf-recibidos/`, `aprobaciones-recibidas/` (y las direcciones públicas de la DGII) | ✅ administrador | ✅ | 6.5, 6.6 |
| `pagos` | Cobro de la suscripción | `pagos/` | ✅ superadmin; el administrador ve los suyos | — | 7 |
| `dgii` | Catálogos y logs de envío | `provincias/` y otras, `dgii/logs/` | ✅ | Leer catálogos | 8 |
| `webhooks` | Avisos al cliente | `webhooks/` | ✅ superadmin | ✅ | 6.4 |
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
| Cargar el certificado | ✅ el suyo, con `empresa:certificado` | ✅ el suyo | ✅ | Funciona |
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
| Ver los e-CF recibidos | ✅ con `recepcion:consultar` | ✅ los suyos | ❌ | Funciona |
| Ver aprobaciones y rechazos de compradores | ✅ con `comprobantes:consultar` | ✅ las suyas | ❌ | Funciona |
| Webhooks | ✅ | ❌ | ✅ | Funciona |
| Crear y editar planes y suscripciones | ❌ | ❌ | ✅ | Funciona |
| Ver su suscripción | ❌ | ✅ | ✅ | Funciona |
| Ver saldo de comprobantes | ✅ | ✅ | ✅ | **Pendiente** en el POS |
| Ver pagos y recibos | ❌ | ✅ los suyos | ✅ | Funciona en la API; falta en la web |
| Registrar y confirmar pagos | ❌ | ❌ | ✅ | Funciona |
| Ver catálogos | ✅ | ✅ | ✅ | Funciona |
| Editar catálogos | ❌ | ❌ | ✅ | Funciona |
| Logs de la DGII | ❌ | ✅ los suyos | ✅ | Funciona |

El usuario común de una empresa hoy solo ve su perfil, los compradores, los catálogos y los logs.

Las secciones siguientes describen cómo se comporta la API **hoy**. Aunque hoy lo permita, el POS/ERP no debe crear compradores y la web no debe registrar secuencias.

## Recorrido para un POS o ERP

**Preparación (una vez, la hace el administrador):** empresa dada de alta con su dirección, suscripción, secuencias y certificado (sección 4), y una API Key con los scopes `comprobantes:crear`, `comprobantes:consultar`, `comprobantes:emitir`, `comprobantes:reintentar` y `comprobantes:consultar-dgii`. Guarda el token en el servidor del ERP o en la configuración protegida del POS. Si es un ERP con varias empresas, usa una key por empresa.

**Por cada venta:**

> **`emitir_inmediatamente: true` (el valor por defecto) significa que la venta va a la DGII.** Úsalo solo cuando la venta ya es firme, por ejemplo al pulsar «imprimir factura». Si todavía puede anularse, crea con `false` (borrador). Llama igual a `emitir/`: si no llega, el sistema la envía solo a los 5 minutos (6.3).

1. Genera **una sola `Idempotency-Key` (un UUID) por pedido** y **guárdala con el pedido antes de enviar**. Si el pedido se puede cobrar desde varias cajas, todas usan esa misma clave. Sin ella no se puede crear.
2. `POST comprobantes/` con ese `Idempotency-Key`. Guarda `uuid` y `e_ncf` (vacío en un borrador, 6.1). Si responde 409 por la key repetida, usa el comprobante que devuelve; **salvo** que traiga `codigo: clave_usada_otra_venta`: ese comprobante es de otra venta y **no lo uses** (6.1).
3. `POST comprobantes/{uuid}/emitir/`, una sola vez. 200 o 202: la venta está hecha. 422: la DGII respondió con un error.
4. `POST comprobantes/{uuid}/consultar-dgii/` y después `GET comprobantes/{uuid}/`, espaciando los intentos, hasta que `estado_dgii` sea `ACEPTADO`, `ACEPTADO_CONDICIONAL` o `RECHAZADO`.

**Si algo falla:**

| Situación | Qué hacer |
|---|---|
| Sin respuesta al crear | Repite con la **misma** `Idempotency-Key` y los **mismos datos**, incluida `fecha_emision` |
| Sin respuesta al emitir | `GET comprobantes/{uuid}/` antes de hacer nada |
| Cuánto esperar en `emitir/` | Al menos **135 s** antes de abandonar. Lo normal son pocos segundos; con la DGII lenta, hasta unos 95 s |
| 202 al emitir | **La venta está hecha. No la crees otra vez.** Revisa `codigo` y `estado_dgii` (6.3) |
| 422 `dgii_rechazo_envio` o `dgii_rechazo_autenticacion` | La DGII contestó con un error. **No crees la venta otra vez**: avisa al administrador (6.3) |
| `ERROR_RED` sin 202 | `POST {uuid}/reintentar/` |
| 409 al emitir o reintentar | Hay un envío en curso: espera y consulta el detalle |
| `INCIERTO` | No reenviar; consultar |
| `RECHAZADO` | Revisar el motivo (6.3) y crear un comprobante nuevo; consume otra cuota |
| 403 `Cuota agotada.` | Avisar al administrador: hay que comprar paquete |
| 400 en una nota de crédito | La original no está aceptada o la nota pasa de lo que queda de ella (6.1); no se gasta número ni cuota |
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
| Empresas, planes, suscripciones, paquetes | ✅ | |
| API Keys | ✅ superadmin | |
| Pagos | ✅ | El administrador de empresa solo lee los suyos |
| Clientes, secuencias | ✅ | |
| Catálogos, logs DGII | ✅ | |
| **Comprobantes** | ❌ 401 | Solo API Key |
| Webhooks | ✅ superadmin | Los demás roles, 403. También con API Key |

**Comprobantes:** la web solo los muestra; nunca los crea ni los emite. Hoy no puede ni verlos con el login: falta que el backend acepte JWT para leerlos, limitado a la empresa del usuario. No pongas una API Key en el código ni en el almacenamiento del navegador para saltarlo.

Mientras tanto, construye el resto del panel.

### 0.2 Sesión

1. `POST auth/login/` devuelve `access` (dura **15 minutos**) y `refresh`. Guarda los dos. La sesión dura **1 día desde el login**; renovar no la alarga.
2. Envía `Authorization: Bearer <access>` en cada petición.
3. El token no trae el rol: llama a `GET usuarios/me/` y usa `rol` y `empresa`.
4. El `access` vence cada 15 minutos. Ante un 401 cuyo `code` no sea `sesion_cerrada` ni `empresa_no_habilitada`, llama una vez a `POST auth/token/refresh/` con el `refresh` y repite la petición. Devuelve `access` **y** `refresh`: **guarda los dos**, el `refresh` anterior queda anulado. Si la renovación falla, borra los tokens y vuelve al login.
   - **Una sola renovación a la vez**, también entre pestañas: comparte los tokens y haz que las demás esperen. Repetir el `refresh` anterior en los primeros 30 segundos devuelve el mismo nuevo; pasado ese plazo se toma por un robo y se cierra la sesión.
   - Un 429 no es un cierre de sesión: espera y reintenta, sin borrar los tokens.
5. Ante un 401 con `code: sesion_cerrada` («Tu sesión ya no es válida. Inicia sesión de nuevo.»), borra los tokens y vuelve al login. Ocurre al cerrar sesión, al cumplirse el día, al reutilizar un `refresh` anulado o al cambiar la contraseña, y puede llegar en cualquier petición o al renovar.
6. Al cambiar la propia contraseña, `POST usuarios/me/change-password/` devuelve `access` y `refresh` **nuevos**: reemplaza los guardados antes de la siguiente petición. Los anteriores dejan de servir y, si no los cambias, el usuario queda fuera.
7. Al salir, llama a `POST auth/logout/` con `{"refresh": "..."}` (no necesita `access`) y borra los tokens aunque falle. Responde 204 y el `access` deja de servir al momento. Cierra solo ese equipo.
8. El frontend debe tener la página `/reset-password?uid=...&token=...`, a la que apunta el correo de recuperación. Su dirección base se configura en el backend con `FRONTEND_URL` (por defecto `http://localhost:3000`).
9. El correo no distingue mayúsculas: `auth/login/` y `auth/recover-password/` aceptan cualquier combinación y la API lo devuelve siempre en minúsculas. Compáralo así en el cliente.

### 0.3 CORS

- En desarrollo se acepta cualquier origen.
- En producción solo `https://derejfact.com`, `https://samboxderejfact.derejsoft.com`, `https://derejfactpanel.derejsoft.com` y `http://127.0.0.1:5500`. Otro dominio hay que añadirlo en `core/settings/production.py`.
- La cabecera `Idempotency-Key` **no está permitida** desde el navegador. Envía `"idempotency_key": "<uuid>"` dentro del cuerpo.

### 0.4 Pantallas por rol

| Pantalla | `SUPERADMIN` | `ADMIN_EMPRESA` | `USUARIO_EMPRESA` |
|---|---|---|---|
| Perfil y contraseña | ✅ | ✅ | ✅ |
| Empresas | Ver, crear, editar, desactivar | Ver la suya | — |
| Suscripción y saldo | Todo | Ver | — |
| Planes y paquetes | Todo | Ver | — |
| Usuarios | Todo | Ver y editar los de su empresa | — (la lista llega vacía) |
| Clientes | — (la lista llega vacía) | Todo | Todo |
| Secuencias | Todo | Ver y administrar | — |
| e-CF recibidos | — | Ver y descargar | — |
| API Keys | Todo | — | — |
| Pagos y recibos | Todo | Ver los suyos | — |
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

- `POST` y `PATCH empresas/` devuelven el `id`.
- El `rnc` se puede enviar con guiones, pero se guarda y se devuelve solo con dígitos (9 u 11); búscalo así. Responde 400 en `rnc`, con el motivo, si lleva otros caracteres, otro largo, ya existe o es de una empresa eliminada.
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
| POS (API Key) | `Authorization: Api-Key <token>` | Comprobantes, clientes, secuencias, webhooks, e-CF recibidos |

El token de la API Key tiene la forma `<rnc>_<aleatorio>` y solo se muestra al crearlo o rotarlo.

### Límites de peticiones

- 1000 por hora, compartidas por todas las API Keys de una empresa.
- `ecf-recibidos/` no gasta de esas 1000: tiene un límite aparte de 600 por hora y empresa (6.5).
- `aprobaciones-recibidas/` tiene otro igual, también aparte (6.6).
- 20 por hora por IP para peticiones sin autenticar (incluye el login).
- Cada API Key tiene además su propio límite, `rate_limit_cantidad` por `rate_limit_ventana` (**100 por hora** si no se cambia). Súbelo antes de usar la key en un POS con más volumen.
- Al superarlos se responde 429; el de la key incluye `Retry-After`.
- La IP del cliente es la última de `X-Forwarded-For`, la que añade Nginx. Vale solo si Nginx es el único proxy. La auditoría (`audit`) anota esa misma IP.

## 2. Qué puede hacer cada credencial

| Ruta (lectura) | Superadmin | Admin de empresa | API Key |
|---|---|---|---|
| `comprobantes/` | 401 | 401 | ✅ |
| `comprobantes/atascados/`, `{id}/xml/` y `{id}/reenviar/` (sección 6.4) | 403 | ✅ | ✅ |
| `clientes/` | Lista vacía (crear, 403) | ✅ | ✅ |
| `secuenciales/` | ✅ | ✅ | ✅ |
| `empresas/`, `planes/`, `suscripciones/`, `paquetes/` | ✅ | ✅ (lo suyo) | 403 |
| `usuarios/` | ✅ | ✅ (su empresa) | 403 |
| `api-keys/` | ✅ | 403 | 403 |
| `pagos/` | ✅ | ✅ (lo suyo) | 403 |
| Catálogos (`GET`) | ✅ | ✅ | ✅ |
| `dgii/logs/` | ✅ | ✅ | 403 |
| `ecf-recibidos/` (6.5) | 403 | ✅ | ✅ |
| `aprobaciones-recibidas/` (6.6) | 403 | ✅ | ✅ |
| `webhooks/` | ✅ (todas las empresas) | 403 | ✅ |

Crear o modificar empresas, usuarios, planes, suscripciones, paquetes, API Keys, pagos y catálogos es solo de superadmin.

### Scopes de la API Key

| Scope | Permite |
|---|---|
| `comprobantes:crear` | `POST comprobantes/`, `POST notas-credito/`, `POST notas-debito/`, `POST compras/` y `POST clientes/` |
| `comprobantes:consultar` | `GET` de comprobantes (incluidos `atascados/` y `{id}/xml/`), `notas-credito/`, `notas-debito/`, `compras/`, `aprobaciones-recibidas/`, `representacion-impresa/{id}/`, clientes y catálogos |
| `comprobantes:modificar` | `PUT`/`PATCH` de comprobantes y clientes |
| `comprobantes:eliminar` | `DELETE` de clientes (los comprobantes no se borran) |
| `comprobantes:emitir` | `POST comprobantes/{id}/emitir/` |
| `comprobantes:reintentar` | `POST comprobantes/{id}/reintentar/` y `{id}/reenviar/` |
| `comprobantes:consultar-dgii` | `POST comprobantes/{id}/consultar-dgii/` |
| `secuenciales:consultar` | `GET secuenciales/` |
| `empresa:onboarding` | `POST secuencias/` |
| `empresa:certificado` | `POST empresas/{id}/certificado/` |
| `webhooks:consultar` | `GET webhooks/`, `{id}/` y `{id}/entregas/` |
| `webhooks:gestionar` | `POST webhooks/` y `PUT`/`PATCH`/`DELETE webhooks/{id}/` |
| `recepcion:consultar` | `GET ecf-recibidos/`, `{id}/`, `{id}/xml/` y `{id}/acuse/`. Las claves creadas antes no lo tienen |
| `recepcion:responder` | `POST ecf-recibidos/{id}/responder/` y `{id}/respuesta/reenviar/`. No se da a las claves existentes. Ver la respuesta enviada usa `recepcion:consultar` |

`comprobantes:anular` existe, pero no hay ninguna ruta de anulación.

## 3. Autenticación y usuarios

```http
POST /api/v1/auth/login/
{"email": "admin@empresa.com", "password": "<clave>"}
→ 200 {"access": "...", "refresh": "..."}
```

`access` dura 15 minutos y la sesión 1 día desde el login. Cómo renovar y salir: apartado 0.2.

| Método y ruta | Cuerpo |
|---|---|
| `POST auth/token/refresh/` | `{"refresh": "..."}`. Responde `access` y `refresh` nuevos |
| `POST auth/logout/` | `{"refresh": "..."}`. 204; con un token falso o vencido, 401 `token_not_valid` |
| `POST auth/recover-password/` | `{"email": "..."}`. Responde 200 exista o no la cuenta |
| `POST auth/reset-password/` | `{"uid": "...", "token": "...", "new_password": "..."}`. `uid` y `token` llegan en el enlace del correo |
| `GET`/`PATCH usuarios/me/` | `nombre`, `apellido` |
| `POST usuarios/me/change-password/` | `{"password_actual": "...", "password_nueva": "..."}`. Responde `status`, `access` y `refresh` nuevos; las demás sesiones se cierran |
| `POST usuarios/` | `email`, `nombre`, `apellido`, `rol`, `empresa`, `password`, `is_active`. Un correo ya usado, aunque cambien las mayúsculas o la cuenta esté desactivada, responde 400 |
| `PATCH usuarios/{id}/` | Sobre la cuenta propia responde 400 si cambia `password` o `email`. Cambiar la `password` de otro cierra sus sesiones |
| `DELETE usuarios/{id}/` | Desactiva el usuario |

En `recover-password/` y `reset-password/`, un cuerpo que no es un objeto o un campo que no es texto responde 400 y `error` dice qué falta o sobra.

Un `SUPERADMIN` no lleva empresa; los demás roles sí.

## 4. Alta de una empresa

Orden: empresa → plan → suscripción → paquete o pago → usuario → API Key → secuencias → **pasos manuales**.

### 4.1 Empresa, plan, suscripción y paquete (superadmin)

```http
POST /api/v1/empresas/
{"rnc": "131793916", "razon_social": "Empresa Demo SRL", "nombre_comercial": "Demo",
 "estado": "ACTIVA", "activa": true}
```

`ambiente` es de solo lectura. Acepta `direccion` (hasta 100 caracteres) y `correo` (hasta 80). `telefono` es opcional: 10 dígitos, con o sin guiones o espacios; se guarda y se devuelve como `809-555-0100` (si no, 400). La dirección es obligatoria para crear comprobantes.

El certificado lo carga el superadmin o el administrador de la empresa, como `multipart/form-data`. Para que el POS lo cargue con su API Key se necesita el scope `empresa:certificado` (`empresa:onboarding` no basta). La key solo puede cargarlo en su propia empresa; en otra recibe 403. Entrega al POS el `id` de la empresa junto con la key.

```http
POST /api/v1/empresas/{id}/certificado/
archivo=<.p12, máximo 512 KB>  pin=<PIN>  alias=<opcional>  confirmar_titular=<opcional>
→ {"id", "alias", "vigencia_desde", "vigencia_hasta", "activo", "certificado_hash", "certificado_vence_at", "estado",
   "titular", "titular_coincide_rnc", "aviso"}
```

Un certificado vencido, un PIN incorrecto o una clave que no puede firmar (no es RSA o tiene menos de 2048 bits) responden 400. Una empresa en `PENDIENTE_CERTIFICADO` pasa a `ACTIVA`.

**Titular del certificado.** Puede ser de la empresa o de una persona delegada. Si su número no es el RNC de la empresa ni el del titular del certificado activo, o no trae número o no se entiende, responde 400 y no se guarda nada:

```json
{"detail": "El titular del certificado no coincide…", "codigo": "titular_sin_confirmar", "titular": "*******5678"}
```

**El POS debe manejar esta confirmación desde la primera carga.** Es lo normal en una empresa cuyo certificado es de una persona delegada: la primera carga responde 400 `titular_sin_confirmar` y la empresa sigue en `PENDIENTE_CERTIFICADO` hasta que se vuelve a enviar confirmada. Renovar con un certificado del mismo titular no la pide.

**El POS solo debe enviar `confirmar_titular=true` después de preguntar al usuario** y recibir su confirmación, mostrándole el `titular`. Nunca lo envíes por defecto ni reintentes solo: es lo que evita cargar el certificado de otra persona o empresa. Confirmar no garantiza que la DGII acepte las facturas: la persona debe estar delegada para ese RNC.

- `titular`: solo los últimos 4 caracteres de la cédula, pasaporte o RNC del titular; `null` si no se entiende.
- `aviso`: texto en las cargas confirmadas, donde el titular no se pudo relacionar con la empresa; `null` en los demás casos.

```http
POST /api/v1/planes/
{"nombre": "Plan Inicial", "descripcion": "Prueba", "limite_comprobantes": 1000,
 "precio_mensual": "1500.00", "precio_anual": "15000.00", "ciclo_disponible": "AMBOS",
 "dias_gracia": 5, "tipos_ecf_permitidos": [31, 32, 33, 34, 41], "activo": true, "orden": 1}
```

Los precios van vacíos o mayores que 0 y `limite_comprobantes` es 1 o más (400 con el motivo). Un plan antiguo que no cumpla solo se puede desactivar.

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

**Reponer cuota (superadmin):** `POST paquetes/reponer/` con `{"comprobante": "<id>", "motivo": "..."}` devuelve, una sola vez, la cuota de un comprobante `RECHAZADO` por la DGII (201). El motivo lleva de 10 a 500 caracteres (400). Responde 409 `{"detail", "codigo": "reposicion_no_permitida"}` si no está rechazado, ya se repuso, no consumió cuota, o su paquete ya no sirve y no hay suscripción activa. Si el paquete venció, se crea uno de 1 comprobante con `origen: "REPOSICION"` y sin vencimiento.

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

El ejemplo muestra solo algunos permisos. El panel debe ofrecer los 15 como casillas; no hay ruta que los liste.

| Valor | Etiqueta |
|---|---|
| `comprobantes:crear` | Crear comprobantes |
| `comprobantes:consultar` | Consultar comprobantes |
| `comprobantes:modificar` | Modificar comprobantes en borrador |
| `comprobantes:eliminar` | Eliminar comprobantes |
| `comprobantes:anular` | Anular comprobantes |
| `comprobantes:emitir` | Emitir comprobantes |
| `comprobantes:reintentar` | Reintentar envíos a DGII |
| `comprobantes:consultar-dgii` | Consultar estado en DGII |
| `secuenciales:consultar` | Consultar secuenciales |
| `empresa:onboarding` | Onboarding de secuencias |
| `empresa:certificado` | Cargar certificado digital |
| `webhooks:consultar` | Consultar webhooks |
| `webhooks:gestionar` | Gestionar webhooks |
| `recepcion:consultar` | Consultar e-CF recibidos |
| `recepcion:responder` | Aprobar o rechazar e-CF recibidos |

Las rutas que abre cada uno están en [Scopes de la API Key](#scopes-de-la-api-key).

- `PATCH api-keys/{id}/` con `scopes` reemplaza la lista completa: envía todos los que deba conservar.
- `comprobantes:anular` no tiene ruta.

| Método y ruta | Cuerpo |
|---|---|
| `POST api-keys/{id}/revocar/` | `{"motivo": "..."}` |
| `POST api-keys/{id}/rotar/` | `nombre` y `expira_at` opcionales. Responde 201 con el token nuevo |

- `expira_at` es `null` o una fecha futura, y `rate_limit_cantidad` es 1 o más; si no, 400.
  Una key antigua que ya no lo cumple se puede editar, desactivar y revocar.
- Máximo 10 keys por empresa. Solo cuentan las activas, sin revocar y sin vencer.
- `rotar/` sin `expira_at` hereda la fecha de la key; `null` la deja sin vencimiento.
  Responde 400 y no revoca nada si la fecha está mal formada (`""` incluido), si la key
  nueva quedaría vencida o si quedaría con límite 0 (primero `PATCH`).
- Envía las fechas con zona (`Z` o `-04:00`): en `rotar/`, una hora sin zona se lee como UTC.
- `revocar/` y `DELETE` revocan la key aunque esté desactivada, y no se puede deshacer.
  Repetirlo no cambia quién, cuándo ni por qué se revocó.
- `rotar/` responde 400 si la key está revocada o desactivada, o si el cuerpo no es un objeto.
- Reactivar una key o alargar una vencida responde 400 si la empresa ya tiene 10 activas.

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

- `fecha_vencimiento_secuencia` (`AAAA-MM-DD`) es obligatoria en E31, E33 y E41 y no puede estar vencida (400).
- Repetir la misma petición responde 200 con `"idempotente": true` y completa una fecha que estuviera vacía.
- **Rango nuevo:** cuando el actual está agotado o vencido, envía el nuevo con este mismo endpoint (201). El anterior queda cerrado, como historial.
- Reenviar un rango ya cerrado responde 200 sin crear nada; su elemento lleva `"cerrado": true`.
- 409: el rango actual sigue vigente (un bloqueo manual no cuenta como agotado), está bloqueado a mano y hay que desbloquearlo, el nuevo se solapa con alguno anterior, o el mismo rango trae otra fecha.
- 403: empresa no habilitada, sin suscripción vigente, volumen mayor que `limite_comprobantes` del plan u onboarding bloqueado.

Administración en `secuenciales/` (`empresa`, `tipo_ecf`, `minimo_asignado`, `maximo_asignado`): `GET {id}/preview/`, `POST {id}/bloquear/` (`{"motivo": "..."}`) y `POST {id}/desbloquear/`. `POST secuenciales/` sigue las mismas reglas de rango nuevo (201, 200 o 409).

La lista devuelve también los rangos cerrados: **puede haber varias filas por tipo**. El vigente es el que tiene `cerrado_at` en `null`. Los cerrados no se editan, borran, bloquean ni desbloquean (409).

### 4.4 Preparación del servidor para emitir

No se hace por la API.

| Dato | Cómo se carga hoy |
|---|---|
| Carpeta de XML firmados (`/var/derejfact/xmls/`) con permiso de escritura | Servidor; con `testecf`, `certecf` o `ecf` la aplicación no arranca sin ella |
| Conexión del conciliador (`DGII_CONCILIADOR_DB_*`), para consultar estados | Servidor |

## 5. Compradores (app `clientes`)

Son las personas o empresas a quienes factura cada cliente. Los administra el cliente en su web.

`GET`/`POST clientes/` y `GET`/`PATCH`/`DELETE clientes/{rnc_cedula}/`.

Un RNC/Cédula que ya está registrado en la empresa, al crear o al editar, responde 400 en `rnc_cedula`. No lo reintentes: el cliente ya existe.

```http
POST /api/v1/clientes/
{"rnc_cedula": "101000002", "razon_social": "Cliente SRL", "email": "c@cliente.com",
 "telefono": "8095551234", "direccion": "Calle 1"}
```

`rnc_cedula` son 9 u 11 dígitos, sin guiones, único por empresa.

## 6. Comprobantes (API Key; la web solo en la sección 6.4)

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

**Crear no envía a la DGII en el acto.** Después hay que llamar a `emitir/`. Con `true`, si no llamas, el sistema la envía a los 5 minutos: `true` significa que la venta va a la DGII (6.3).

- `emitir_inmediatamente` (por defecto `true`) asigna el e-NCF, consume cuota y deja el comprobante en `PENDIENTE`. **Significa que la venta va a la DGII:** si no llamas a `emitir/`, sale sola a los 5 minutos.
- Con `false` queda en `BORRADOR` **sin e-NCF y sin consumir cuota**; ambos se asignan al llamar a `emitir/`. Se puede crear con la cuota agotada, pero no emitir.
- La clave de idempotencia es **obligatoria**: **una sola por pedido, compartida entre cajas** (vale para toda la empresa, aunque usen API Keys distintas). Es un UUID en la cabecera `Idempotency-Key` o, desde el navegador, en el cuerpo como `idempotency_key`. Sin ella, o con un valor que no sea UUID, responde 400 sin crear ni consumir nada. Si se repite con la misma venta, responde 409 con el comprobante ya creado: repite la misma al reintentar el pedido.
- **Un reintento lleva los mismos datos, incluida `fecha_emision`.** Guarda la petición tal como la envías: si vuelves a generar la fecha, o cambias cualquier dato, cuenta como otra venta.
- La misma clave con otra venta responde 409 sin crear ni consumir nada. **El comprobante que devuelve (`id`, `encf`) es de otra venta: el POS no debe usarlo**, ni imprimirlo ni asociarlo al pedido. No des esta venta por hecha: si era un reintento, envía los datos originales; si es otra venta, usa una clave nueva.

  ```json
  {"codigo": "clave_usada_otra_venta", "id": "...", "encf": "E310000000007", "tipo_ecf": 31,
   "detail": "La clave ya se usó con otra venta. Si es un reintento, envía los mismos datos; si es otra venta, usa una clave nueva."}
  ```

  Cuentan como iguales: `1000` y `1000.00`; la misma hora escrita en otra zona; un campo vacío, `null` o sin mandar; las líneas en otro orden con el mismo `numero_linea`; y los campos que la API no lee. No mandar un campo y mandar su valor por defecto cuentan como distintos. Los comprobantes creados antes de este cambio responden como antes.
- Secuencia agotada, bloqueada, inexistente o vencida: 409, sin consumir e-NCF ni cuota.

| Tipo | Requisitos |
|---|---|
| 31 | `rnc_comprador` y `razon_social_comprador` |
| 32 | Desde RD$250,000: `rnc_comprador` o `cedula_comprador` |
| 33 | `comprobante_referencia` y `codigo_modificacion` (1 a 3). Ver **Notas de débito**, abajo |
| 34 | `comprobante_referencia`, `codigo_modificacion` (1 a 3) y `razon_modificacion`. Ver **Notas de crédito**, abajo |
| 41 | Proveedor (`rnc_comprador` o `cedula_comprador`, y `razon_social_comprador`) y retención en cada línea. Ver **Compras**, abajo |

#### Borradores (`emitir_inmediatamente: false`)

```
→ 201 {"uuid": "...", "e_ncf": "", "sequence_status": "pending",
       "encf_vista_previa": "E31XXXXXXXXXX-BORRADOR", "leyenda_vista_previa": "BORRADOR", ...}
```

- La lista y el detalle traen `encf: ""` y los mismos dos campos de vista previa; con número asignado, los dos llegan vacíos.
- El POS y cualquier representación impresa **muestran `leyenda_vista_previa` arriba**. `encf_vista_previa` no es un e-NCF: no lo guardes como tal.
- Crear exige suscripción activa, tipo incluido, certificado y una secuencia utilizable, pero no reserva nada: al emitir pueden faltar.

#### Notas de crédito (E34)

La factura original es la de `comprobante_referencia`. Si no se cumple alguna regla, la respuesta es **400** y no se gasta número ni cuota.

- La original debe estar **aceptada por la DGII**: `estado_dgii` `ACEPTADO` o `ACEPTADO_CONDICIONAL`. Antes de crear la nota, consúltalo en el detalle; si sigue `ENVIADO`, pide `consultar-dgii/`.
- Las notas de crédito de una factura **no pueden pasar de su total más sus notas de débito aceptadas**. Puede haber varias hasta completarlo.
- **Los borradores reservan saldo**, igual que las notas pendientes de envío o sin respuesta. Solo lo liberan las rechazadas o anuladas. Como los comprobantes no se borran, no dejes borradores que no vayas a emitir.
- Admite nota de crédito cualquier comprobante excepto E33, E34 y E41. **Una nota de débito no se acredita:** acredita contra su factura. Las creadas antes sobre un débito responden 400 en `emitir/` y `reintentar/` y no se envían.
- La original es de la misma empresa y ambiente. Si envías `ncf_modificado`, debe ser su e-NCF; si no, se rellena solo. El comprador (RNC o cédula) debe coincidir cuando ambos lo tienen.
- `PATCH`, `emitir/` y `reintentar/` (en un comprobante `SIN_ENVIAR`) aplican las reglas sobre la original.
- `razon_modificacion` es **obligatorio** en toda nota de crédito.
- La nota no puede tener fecha anterior a la de su factura (vale también para las de débito).

| `codigo_modificacion` | Regla |
|---|---|
| 1, anula | El total exacto de la factura, y sin otra nota de crédito con monto. Para una parte usa el 3 |
| 2, corrige texto | Montos en cero: manda `precio_unitario_item` 0 (solo aquí se admite) |
| 3, corrige montos | Hasta lo que quede |

El 4 y el 5 no se admiten: para reemplazar papel usa `ncf_papel` (6.10).

El error indica el campo: `comprobante_referencia`, `monto_total`, `ncf_modificado`, `rnc_comprador`, `razon_modificacion`, `detalles`, `fecha_emision` o `codigo_modificacion`; un código 4 o 5 llega en `non_field_errors`. Por ejemplo:

```json
{"monto_total": ["Supera lo que queda del comprobante referenciado (180.00)."]}
```

##### Ruta propia: `notas-credito/`

Para el apartado de notas de crédito del POS. Crea y lista solo E34; `comprobantes/` sigue aceptando `tipo_ecf` 34 igual que antes.

```http
POST /api/v1/notas-credito/
Idempotency-Key: <uuid>

{
  "ncf_modificado": "E310000000007",
  "codigo_modificacion": 3,
  "razon_modificacion": "Devolución parcial",
  "rnc_comprador": "101000002",
  "razon_social_comprador": "Cliente SRL",
  "monto_gravado": "100.00",
  "monto_itbis": "18.00",
  "monto_total": "118.00",
  "detalles": [{
    "numero_linea": 1, "indicador_facturacion": 1, "nombre_item": "Artículo",
    "indicador_bien_servicio": 1, "cantidad": "1.00", "unidad_medida": 43,
    "precio_unitario_item": "100.00", "monto_item": "100.00"
  }]
}
→ 201 {"uuid": "...", "e_ncf": "E340000000001", ..., "sequence_status": "consumed"}
```

- No mandes `tipo_ecf` (se admite `34`; otro responde 400).
- La factura original se indica con `comprobante_referencia` (su id) o con `ncf_modificado` (su e-NCF). Si mandas los dos, deben coincidir.
- El resto es igual que en `comprobantes/`: mismos campos, reglas, errores, `emitir_inmediatamente` y envío automático.
- La misma `Idempotency-Key` no crea dos documentos, tampoco entre las dos rutas. El 409 devuelve el que existe, o `clave_usada_otra_venta` si los datos no son los mismos: mira su `tipo_ecf`. La misma nota por las dos rutas es la misma venta si los datos coinciden (mandar `ncf_modificado` en una y `comprobante_referencia` en la otra la hace distinta).
- Para ver el detalle, editar, emitir o reintentar usa `comprobantes/{uuid}/`.

`GET /api/v1/notas-credito/` lista las notas de la empresa, de la más reciente a la más antigua, sin líneas y de 50 en 50. Filtros, combinables:

| Parámetro | Filtra por |
|---|---|
| `fecha_desde`, `fecha_hasta` | Día de emisión en hora de RD (`AAAA-MM-DD`), ambos incluidos |
| `estado`, `estado_dgii` | Estado exacto |
| `comprobante_referencia` | Id de la factura original |
| `ncf_modificado` | e-NCF de la factura original |

Un parámetro desconocido o mal escrito responde 400.

Líneas:

- `indicador_facturacion` es obligatorio: 1 (ITBIS 18 %), 2 (16 %), 3 (0 %), 4 (exento). El 0 no se admite.
- `indicador_bien_servicio`: 1 bien, 2 servicio.
- `unidad_medida`: código del catálogo `unidades-medida/`.
- `unidad_medida` va de 1 a 62.
- Al menos una línea; `numero_linea` no se repite.
- `cantidad` y precio mayores que cero; `descuento_monto` entre 0 y precio × cantidad.
- `monto_item` = `cantidad × precio_unitario_item − descuento_monto`.
- `monto_item` y los totales pueden omitirse. Si se envían, se toleran diferencias de ±1 por línea; siempre se guarda lo que calcula el servidor.
- `condicion_pago`: `CONTADO` o `CREDITO` (`LIBRE` se rechaza). `fecha_emision` no puede ser futura.
- `fecha_emision` es opcional. Con solo la fecha (`2026-12-29`) se guarda a las 00:00 de República Dominicana; una hora sin zona también es hora de RD. Si envías `Z` o un desfase se respeta: `2026-12-29T01:30:00Z` es el día **28** en RD.
- En una venta a crédito, `fecha_vencimiento_pago` (`AAAA-MM-DD`) es obligatoria y no puede ser anterior al día de emisión; sale en el e-CF como `FechaLimitePago`. Al contado se guarda pero no va en el e-CF. Un borrador a crédito sin ella responde 400 al emitirlo: se corrige con `PATCH`.

El servidor valida esto al crear y antes de consumir e-NCF y cuota. No sustituye la validación de la DGII: un comprobante rechazado ya gastó ambos.

#### Propina legal (10 %)

Cada línea que la lleve manda su nombre; las demás no mandan el campo.

```json
{"numero_linea": 1, "indicador_facturacion": 1, "nombre_item": "Cena",
 "indicador_bien_servicio": 2, "cantidad": "2", "unidad_medida": 43,
 "precio_unitario_item": "500.00", "impuesto_adicional": "propina legal"}
```

- Solo existe `"propina legal"`, en minúsculas. Vacío, `null` u otro valor responde 400 y dice qué mandar. La API pone el código 001.
- La API calcula el 10 % sobre el `monto_item` (ya con su descuento de línea) de las líneas marcadas y lo redondea una vez. Lo devuelve en `monto_impuesto_adicional` y lo suma a `monto_total`. No entra en la base del ITBIS.
- Con `indicador_monto_gravado` 1 la base se divide entre 1.18, aunque la línea sea exenta o de otra tasa (Formato e-CF v1.0, p. 24).
- `monto_impuesto_adicional` se puede omitir. Si se envía debe coincidir (±1 por línea); sin ninguna línea marcada responde 400.
- La admiten E31, E32, E33 y E34. No la admiten el E41 ni una corrección de texto (código 2).
- El campo `descuento` de la cabecera no cambia la propina ni ningún otro total.

#### Notas de débito (E33)

Para cobrar de más sobre una factura ya aceptada. Crea y lista con `notas-debito/`; `comprobantes/` también admite `tipo_ecf` 33.

```http
POST /api/v1/notas-debito/
Idempotency-Key: <uuid>

{
  "ncf_modificado": "E310000000007",
  "codigo_modificacion": 3,
  "razon_modificacion": "Flete no cobrado",
  "detalles": [{
    "numero_linea": 1, "indicador_facturacion": 1, "nombre_item": "Flete",
    "indicador_bien_servicio": 2, "cantidad": "1.00", "unidad_medida": 43,
    "precio_unitario_item": "200.00"
  }]
}
→ 201 {"uuid": "...", "e_ncf": "E330000000001", ..., "valor_pagar": "236.00", "sequence_status": "consumed"}
```

- La original debe estar **aceptada por la DGII**, ser de la misma empresa y ambiente y no ser E33, E34 ni E41. El comprador debe coincidir cuando ambos lo tienen.
- **Sin comprador** (ni `rnc_comprador`, ni `cedula_comprador`, ni `razon_social_comprador`) se toma el de la original.
- **Sin tope** de monto.
- `codigo_modificacion`: 1, 2 o 3. `razon_modificacion` es opcional.
- La secuencia E33 necesita fecha de vencimiento; sin ella responde 400 en `tipo_ecf` sin gastar nada.
- Idempotencia, envío automático, detalle, `emitir/`, reintentos y filtros de la lista: iguales que en `notas-credito/`.

#### Compras (E41)

Para documentar una compra a quien no emite comprobantes. La empresa es el emisor y **el proveedor va en los campos del comprador**. Crea y lista con `compras/`; `comprobantes/` también admite `tipo_ecf` 41.

```http
POST /api/v1/compras/
Idempotency-Key: <uuid>

{
  "cedula_comprador": "00100000001",
  "razon_social_comprador": "Proveedor de Prueba",
  "detalles": [{
    "numero_linea": 1, "indicador_facturacion": 1, "nombre_item": "Mano de obra",
    "indicador_bien_servicio": 2, "cantidad": "1.00", "unidad_medida": 43,
    "precio_unitario_item": "5000.00",
    "monto_itbis_retenido": "900.00", "monto_isr_retenido": "100.00"
  }]
}
→ 201 {"uuid": "...", "e_ncf": "E410000000001", ..., "valor_pagar": "5900.00",
       "neto_a_pagar_proveedor": "4900.00", "sequence_status": "consumed"}
```

- Las retenciones las **calcula el POS**, línea por línea.
- `monto_itbis_retenido` es obligatorio en **todas** las líneas: el ITBIS de esa línea redondeado a 2 decimales (0 si es exenta o de tasa 0).
- El total retenido es la suma de las líneas. Puede diferir en centavos del ITBIS total, que se redondea por tasa.
- `monto_isr_retenido` es opcional, solo en servicios (`indicador_bien_servicio` 2) y sin pasar del monto de la línea.
- `monto_total` y `valor_pagar` **no restan** la retención. `neto_a_pagar_proveedor` es lo que se le paga al proveedor: llega al crear y en el detalle, no en la lista ni en `emitir/`, y no va en la factura ni en el XML.
- No admite propina legal ni notas de crédito o débito.
- La secuencia E41 necesita fecha de vencimiento.
- Idempotencia, envío automático, detalle, `emitir/`, reintentos y filtros de la lista: iguales que en `notas-credito/`.
- En `comprobantes/` las compras aparecen junto a las ventas: exclúyelas de los totales de venta por `tipo_ecf`.

### 6.2 Consultar y editar

- `GET comprobantes/`: lista, del más reciente al más antiguo, sin líneas.
- `GET comprobantes/{id}/`: detalle con líneas, `estado`, `estado_dgii` y `track_id_dgii`.
- `PATCH` o `PUT comprobantes/{id}/`: solo en `BORRADOR` sin XML firmado. Solo cambian los campos enviados.

Editables: `rnc_comprador`, `cedula_comprador`, `razon_social_comprador`, `direccion_comprador`, `cliente`, `comprobante_referencia`, `fecha_vencimiento_pago`, `condicion_pago`, `observaciones`, `ncf_modificado`, `codigo_modificacion`, `razon_modificacion`. Cualquier otro campo responde 400. `DELETE` responde 405.

### 6.3 Emitir, consultar y reintentar

**Si no llamas a `emitir/`.** Un comprobante creado con `true` que siga sin emitirse 5 minutos después lo envía el sistema (revisa cada 5 minutos, así que sale entre los 5 y los 10). La empresa recibe un correo con lo que su POS no emitió. No existe forma de cancelarlo: si la venta no se hizo, se corrige con una nota de crédito.

- No lo envía, y solo avisa por correo, si la API Key que lo creó no tiene `comprobantes:emitir`, o si pasan 24 horas sin poder tomarlo.
- Tampoco salen los borradores (`false`), los creados antes de este cambio, los de una empresa no habilitada ni los de una secuencia vencida.
- Si llamas tarde a `emitir/` sobre uno que ya envió el sistema, responde **200** con su estado actual, que puede ser `RECHAZADO`: mira `estado_dgii`. Con la DGII caída responde el 202 de abajo.

| Ruta | Cuándo | Respuesta |
|---|---|---|
| `POST {id}/emitir/` | `estado_dgii` = `SIN_ENVIAR` | 200 `{"id", "encf", "estado", "estado_dgii"}` (`encf` ya asignado); **202** si quedó pendiente y **422** si la DGII contestó con un error (ver abajo) |
| `POST {id}/consultar-dgii/` | Ya enviado y con `track_id_dgii` | 202 `{"id", "estado_dgii", "task_id", "detail"}` |
| `POST {id}/reintentar/` | Tras `ERROR_RED` | 202 `{"detail", "task_id"}` |

`emitir` y `reintentar` responden 409 si ya hay un envío en curso y 403 si la empresa no está habilitada.

- Al emitir un borrador: 403 si no hay cuota, la suscripción no está activa o el plan no incluye el tipo; 409 si la secuencia está agotada, bloqueada, vencida o no existe. El borrador queda igual y no se gasta nada.
- `emitir` y `reintentar` responden 409 si el e-NCF nunca llegó a la DGII y su secuencia ya venció. El comprobante queda en `estado` = `SECUENCIA_VENCIDA`.
- `SECUENCIA_VENCIDA` es un respaldo, no el flujo normal: no se envía ni se edita, y no tiene salida. Una tarea diaria marca también los que nadie intentó enviar; revisa la lista y emite antes del vencimiento.
- `reintentar/` sobre un borrador sin e-NCF responde 400.

Crear y `emitir/` comprueban el certificado y los datos (doc 036). La respuesta trae `detail` y `codigo`:

- 409 `certificado_no_utilizable`: no hay certificado, está vencido, dañado o el PIN no corresponde.
- 400 `datos_invalidos`: los datos no cumplen el formato del e-CF; `errores` lista las líneas que rechaza el XSD.
- 409 `ambiente_incompatible` (solo `emitir/`): el comprobante es de otro ambiente DGII.

Al crear no se gasta e-NCF ni cuota. En `emitir/` se añaden `estado` y `estado_dgii`.

- Emitir deja normalmente `EMITIDO` / `ENVIADO`. El resultado final se obtiene con `consultar-dgii/` y leyendo el detalle.
- Un E32 menor de RD$250,000 se envía como resumen (RFCE): `emitir/` devuelve el resultado final (`ACEPTADO`, `ACEPTADO_CONDICIONAL` o `RECHAZADO`), sin `track_id_dgii`, y no hace falta `consultar-dgii/`.
- El sistema no envía dos veces el mismo comprobante. Si el resultado de un envío es dudoso queda `INCIERTO` y no se reenvía.
- Si `emitir/` no responde (timeout), consulta el detalle antes de hacer nada.
- No llames a `reintentar/` si no hubo error de red.

**202: venta guardada, pendiente en la DGII.** Una DGII caída no impide emitir. Si el comprobante queda firmado y guardado, `emitir/` responde:

```json
{"id": "...", "encf": "E310000000012", "estado": "BORRADOR", "estado_dgii": "ERROR_RED",
 "codigo": "pendiente_envio",
 "detail": "Comprobante firmado y guardado. Se enviará cuando la DGII responda."}
```

| `codigo` | `estado_dgii` | Qué pasó | Qué hace el sistema |
|---|---|---|---|
| `pendiente_envio` | `ERROR_RED` | No salió hacia la DGII | Lo envía solo cuando la DGII vuelve |
| `pendiente_confirmacion` | `INCIERTO` | Salió y no se sabe si llegó | Lo consulta; **no lo reenvía** (6.4) |

Qué debe hacer el POS:

- **Dar la venta por hecha.** El e-NCF está asignado y la cuota consumida.
- **No crearla de nuevo**, ni con otra `Idempotency-Key`: sería una segunda factura de la misma venta.
- **Revisar `codigo` y `estado_dgii`.** Un 202 no significa que la DGII ya la tenga. Consulta después `GET comprobantes/{id}/` hasta ver `ACEPTADO`, `ACEPTADO_CONDICIONAL` o `RECHAZADO`.
- No hace falta `reintentar/`. `consultar-dgii/` responde 400 mientras no haya `track_id_dgii`.
- Repetir `emitir/` sobre un pendiente devuelve el mismo 202 y no envía nada.
- `estado` puede seguir en `BORRADOR` aunque ya tenga e-NCF: guíate por `codigo` y `estado_dgii`.

El envío no está garantizado: pasadas 72 horas de la firma ya no sale solo (6.4 y avisos por correo), y si la secuencia vence antes queda `SECUENCIA_VENCIDA`. Un E32 menor de RD$250,000 en `INCIERTO` todavía no se puede consultar (sección 10).

**422: la DGII contestó con un error.** El comprobante queda guardado con su e-NCF, pero no se resuelve solo:

```json
{"id": "...", "encf": "E310000000012", "estado": "EMITIDO", "estado_dgii": "INCIERTO",
 "codigo": "dgii_rechazo_envio",
 "detail": "La DGII rechazó el envío: DGII respondió 200 sin trackId: RNC no autorizado"}
```

| `codigo` | Causa | Qué hacer |
|---|---|---|
| `dgii_rechazo_envio` | La recepción respondió con un error o un motivo, o con 4xx. Incluye «Servicio en mantenimiento» | Corregir la causa. Queda `INCIERTO`: no se reenvía solo (6.4) |
| `dgii_rechazo_autenticacion` | Certificado rechazado o 401 repetido | Revisar el certificado. Con `ERROR_RED`, `reintentar/`; con `INCIERTO`, `reenviar/` (6.4) |

No crees la venta otra vez ni con otra `Idempotency-Key`. Repetir `emitir/` devuelve el mismo 422 sin enviar nada.

| `estado_dgii` | Qué significa |
|---|---|
| `SIN_ENVIAR` | No se ha enviado |
| `ENVIADO` | Enviado, sin veredicto |
| `EN_PROCESO` | La DGII lo está procesando; todavía sin veredicto |
| `ACEPTADO` / `ACEPTADO_CONDICIONAL` | Aceptado |
| `RECHAZADO` | Rechazado |
| `ERROR_RED` | No llegó; se puede reintentar |
| `INCIERTO` | No se sabe si llegó; no uses `reintentar/` (ver 6.4) |
| `NO_ENCONTRADO` | La DGII dice que no lo tiene; no se reenvía solo y `reintentar/` responde 400: usa `reenviar/` (6.4) |

**Rechazos:**

- El motivo se guarda, pero `GET comprobantes/{id}/` **no lo devuelve**. Se ve en `GET dgii/logs/?comprobante_id={id}` (login del panel), en `codigo_dgii`, `mensaje_dgii` y `respuesta_raw`.
- La cuota **no se devuelve**.
- El e-NCF no se reutiliza y queda registrado como número viciado.

### 6.4 Avisos por webhook (API Key o superadmin)

Con API Key necesita los permisos `webhooks:consultar` y `webhooks:gestionar`; ninguno incluye al otro y las claves creadas antes no los tienen. La clave solo ve los webhooks de su empresa.

Con login, **solo el superadmin**; el administrador y el usuario de empresa reciben 403. El superadmin:

- Indica `"empresa": "<uuid>"` al crear. Sin ella, o con una inactiva o eliminada, responde 400.
- Ve todas las empresas y filtra con `GET webhooks/?empresa=<uuid>`.
- Recibe el campo `empresa` en cada webhook y no puede cambiarlo.
- Debe entregar el `secret` a la empresa.

```http
POST /api/v1/webhooks/
{"nombre": "ERP", "url": "https://mi-erp.example/avisos",
 "eventos": ["comprobante.aceptado", "comprobante.rechazado"]}
→ 201 {..., "secret": "..."}
```

- El `secret` se muestra **solo en esta respuesta**: guárdalo.
- `url` debe ser `https` y pública, sin usuario ni clave.
- `eventos` es obligatorio al crear y nunca vacío. Hoy se envían `comprobante.aceptado`, `comprobante.rechazado`, `certificado.requerido`, `ecf.recibido`, `aprobacion_comercial.recibida`, `aprobacion_comercial.plazo_por_vencer`, `aprobacion_comercial.enviada`, `aprobacion_comercial.no_enviada` (6.7), `comprobante.entregado` y `comprobante.entrega_fallida` (6.8); `comprobante.anulado`, `paquete.agotado` y `certificado.por_vencer` se aceptan pero todavía no se envían.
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

**`certificado.requerido`**: un proveedor intentó enviar un e-CF a la empresa y no se pudo recibir porque no tiene un certificado vigente. El POS debe pedir que se cargue o renueve; el comprobante **no** quedó recibido y el proveedor tendrá que reenviarlo.

- Hay que suscribirse: los webhooks ya creados no lo reciben hasta añadirlo a `eventos` (`PATCH`).
- Llega como máximo una vez al día por empresa (en casos muy seguidos puede llegar dos veces).
- Trae la cabecera `X-DerejSoft-Event: certificado.requerido` y solo estos campos, sin datos de la factura ni del proveedor:

```json
{"motivo": "recepcion_sin_certificado", "fecha": "2026-12-31"}
```

**`ecf.recibido`**: la empresa recibió un e-CF nuevo (6.5).

- Hay que suscribirse añadiéndolo a `eventos`.
- Sale una sola vez por factura; un reenvío idéntico del proveedor o un e-CF no recibido no avisan. Los reintentos de entrega pueden repetirlo: ignora un `id` ya visto.
- Si la cola falla, el aviso se pierde y no se reintenta: repasa la lista con `recibido_desde`.
- Trae la cabecera `X-DerejSoft-Event: ecf.recibido` y solo estos campos, sin montos ni nombres:

```json
{"id": "7d0c…", "encf": "E310000000001", "tipo_ecf": 31, "rnc_emisor": "101000001",
 "recibido_at": "2026-12-31T10:15:00-04:00", "firmante_verificado": false}
```

**`aprobacion_comercial.recibida`**: un comprador aprobó o rechazó un comprobante de la empresa (6.6).

- Hay que suscribirse añadiéndolo a `eventos`.
- Sale una vez por respuesta nueva; una repetida idéntica no avisa. Si la cola falla se pierde: repasa la lista con `recibida_desde`.
- Trae la cabecera `X-DerejSoft-Event: aprobacion_comercial.recibida` y solo estos campos, sin motivo ni montos. `estado` es `aceptado` o `rechazado`:

```json
{"id": "5b1e…", "comprobante_id": "9a2f…", "encf": "E310000000001", "estado": "rechazado",
 "recibida_at": "2026-12-31T11:00:00-04:00", "firmante_verificado": false}
```

Si es un rechazo, además se envía un correo a la empresa (máximo uno por comprobante al día).

### 6.4 Comprobantes atascados (`INCIERTO` y `NO_ENCONTRADO`)

Admite API Key o la web (`ADMIN_EMPRESA`). El reenvío es siempre manual.

| Ruta | Qué hace |
|---|---|
| `GET atascados/` | Lista paginada de los `INCIERTO` y `NO_ENCONTRADO` |
| `GET {id}/xml/` | XML firmado. `?descargar=1` lo baja como archivo; `?tipo=resumen` da el RFCE de un consumo menor de RD$250,000. 404 si no hay XML, 409 si el archivo falta o no coincide con su hash |
| `POST {id}/reenviar/` | Pregunta a la DGII por el e-NCF y, solo si no lo tiene, envía el mismo XML firmado |

`reenviar/` responde `{"id", "resultado", "estado_dgii", "detail"}`:

- 200 `ya_recibido`: la DGII lo tiene; no se envió.
- 202 `reenviado`: se envió. `estado_dgii` cambia después, cuando responde la consulta.
- 409 `revision_manual`: la DGII tiene varios envíos sin uno claro; no se envió.

Cuando no envía responde `{"detail", "codigo"}`:

| HTTP | `codigo` | Qué hacer |
|---|---|---|
| 400 | `estado_no_reenviable` | Solo `INCIERTO` o `NO_ENCONTRADO` |
| 403 | `empresa_no_habilitada` | La empresa no puede enviar |
| 409 | `espera_requerida` | Ha de pasar 1 hora desde el último envío |
| 409 | `fuera_de_plazo` | Pasaron 72 horas de la firma: repite con `{"confirmar_fuera_de_plazo": true}` |
| 409 | `secuencia_vencida` | No se puede enviar |
| 409 | `rfce_sin_reenvio` | Los consumos menores de RD$250,000 aún no se reenvían |
| 409 | `envio_en_curso`, `estado_cambiado` | Lee el detalle antes de repetir |
| 409 | `xml_no_disponible`, `ambiente_incompatible` | Lo revisa quien administra el sistema |
| 503 | `consulta_no_concluyente` | La DGII no respondió con claridad; no se envió nada |
| 503 | `envio_no_confirmado` | No se sabe si llegó; no se repite solo |
| 503 | `dgii_en_pausa` | La DGII no responde; no se envió nada. Repite en unos minutos |

Después de `reenviar/`, lee el detalle. Si sigue igual, pide `consultar-dgii/`.

### 6.5 e-CF recibidos (API Key o administrador)

Facturas y notas que otros contribuyentes enviaron a la empresa. Solo lectura, y solo las propias: un `id` de otra empresa responde 404. Entran la API Key con `recepcion:consultar` y el `ADMIN_EMPRESA`; `USUARIO_EMPRESA` y superadmin reciben 403. El reparto por usuarios dentro del POS es cosa del POS. Las empresas suspendidas o canceladas siguen consultando.

> **«Sin verificar» (`firmante_verificado: false`)** significa que nadie ha comprobado quién firmó ni quién envió el e-CF: puede ser inventado. **No pagues una factura sin verificar sin comprobarla** por otra vía (con el proveedor o en la DGII).
>
> **Trata la razón social y el XML como texto no confiable:** los escribe un tercero. Escápalos antes de mostrarlos, no los interpretes como HTML y procesa el XML sin DTD ni entidades externas.

| Petición | Devuelve |
|---|---|
| `GET ecf-recibidos/` | Lista, lo más reciente primero, 50 por página (`?page=2`) |
| `GET ecf-recibidos/{id}/` | Detalle |
| `GET ecf-recibidos/{id}/xml/` | El XML del e-CF, byte por byte como llegó |
| `GET ecf-recibidos/{id}/acuse/` | El acuse (ARECF) que se respondió |

La lista trae `id`, `encf`, `tipo_ecf`, `rnc_emisor`, `razon_social_emisor`, `fecha_emision`, `monto_total`, `recibido_at` y `firmante_verificado`; el detalle añade `fecha_hora_acuse` y `xml_sha256`. Los ítems e impuestos se leen del XML. Lista y detalle traen además `fecha_limite` y `respuesta` (ver 6.7). La API no crea PDF.

| Filtro | Ejemplo | Filtra por |
|---|---|---|
| `fecha_desde`, `fecha_hasta` | `2026-12-01` | Fecha de emisión |
| `recibido_desde`, `recibido_hasta` | `2026-12-01` | Día de llegada en RD |
| `rnc_emisor` | `101000001` | RNC del emisor, sin guiones |
| `tipo_ecf` | `31` | 31, 32, 33, 34, 44 o 45 |
| `encf` | `E310000000001` | e-NCF exacto |
| `respuesta` | `sin_responder` | Estado de nuestra respuesta (6.7) |
| `vence_hasta` | `2027-01-15` | Fecha límite hasta ese día |

Un filtro desconocido, mal escrito, vacío o repetido responde 400 y dice cuál.

**Límites.** Estas rutas tienen 600 peticiones por hora y empresa, aparte de las 1000 que usa la emisión. Pero **el límite de cada API Key (`rate_limit_cantidad`, 100 por hora por defecto) lo comparten la consulta y la emisión**: si el POS consulta mucho con la clave con la que emite, puede quedarse sin emitir. Apóyate en el aviso `ecf.recibido` (6.4), consulta poco, o usa para consultar otra clave con solo `recepcion:consultar`.

#### Dirección para recibir e-CF

Es la que usan otros emisores para enviarle comprobantes a la empresa; el POS no la llama. Va sin `/api/v1`.

`POST /fe/recepcion/api/ecf`, sin autenticación, multipart con un solo archivo en el campo `xml` (e-CF firmado, máximo 10 MB). No distingue mayúsculas y admite `recepción` con tilde.

- La empresa se reconoce por el `RNCComprador` del XML. Se reciben los tipos 31, 32, 33, 34, 44 y 45.
- 200 con el acuse (ARECF) en XML. El acuse puede decir que **no** se recibió.
- Los errores responden `{"codigo", "detalle"}` con 400, 405, 413, 415, 422, 429, 500 o 503. El 503 `sin_certificado` trae `Retry-After`.
- Límites por IP: 600 peticiones y 60 fallos por hora.
- En producción (`ecf`) nace apagada y responde 404; se abre con `RECEPCION_PUBLICA` en el servidor.

### 6.6 Aprobaciones y rechazos de los compradores (API Key o administrador)

Lo que los compradores respondieron sobre comprobantes **emitidos** por la empresa. Solo lectura y solo las propias. Entran la API Key con `comprobantes:consultar` y el `ADMIN_EMPRESA`. El comprobante no cambia de estado y la API no crea notas de crédito.

> **Están sin verificar** (`firmante_verificado: false`): se comprueba que la firma no se haya alterado, no quién firmó. **Antes de emitir una nota de crédito por un rechazo, compruébalo** en la Oficina Virtual de la DGII («Consulta e-NCF Emitidos», filtro «Aprobación Comercial») o con el cliente. Muestra esta advertencia en el POS.
>
> `motivo` y el XML los escribe un tercero: escápalos antes de mostrarlos.

| Petición | Devuelve |
|---|---|
| `GET aprobaciones-recibidas/` | Lista, lo más reciente primero, 50 por página |
| `GET aprobaciones-recibidas/{id}/` | Detalle (añade `xml_sha256`) |
| `GET aprobaciones-recibidas/{id}/xml/` | La ACECF tal como llegó |

Campos: `id`, `comprobante_id`, `encf`, `estado` (`aceptado` o `rechazado`), `motivo`, `rnc_comprador`, `fecha_hora_aprobacion`, `recibida_at`, `firmante_verificado` y `contradictoria` (el mismo comprobante tiene también la respuesta contraria).

Filtros: `estado`, `encf`, `comprobante` (el `id` del comprobante), `rnc_comprador`, `recibida_desde` y `recibida_hasta` (día de llegada en RD). Uno desconocido, mal escrito, vacío o repetido responde 400.

#### Dirección para los compradores

`POST /fe/aprobacioncomercial/api/ecf`, multipart, campo `xml` (ACECF firmada, máximo 100 KB). Responde 200 sin cuerpo o 400 con `{"codigo", "detalle"}`. Con `comprobante_sin_respuesta_dgii` hay que reintentar más tarde. Los códigos están en `docs/feature/079-p05-aprobacion-comercial.md`.

### 6.7 Aprobar o rechazar lo recibido

Es opcional y manual. Lo hace el `ADMIN_EMPRESA` o una API Key con `recepcion:responder`, **hasta el día 15 del mes siguiente a la fecha de emisión** (hora de RD; no se corre por fin de semana ni feriado). Admiten respuesta los tipos 31, 33, 34, 44 y 45, salvo notas que modifiquen un 32, 41, 43, 46 o 47. La empresa necesita certificado vigente y delegado ante la DGII.

```http
POST /api/v1/ecf-recibidos/{id}/responder/
{"estado": "rechazado", "motivo": "El precio no es el acordado"}
```

`motivo` es obligatorio al rechazar (máximo 250) y no se admite al aprobar. Responde **202**: la respuesta quedó firmada y se está enviando. **No se puede cambiar**; solo si la DGII la rechaza se admite otra. Avisa al usuario antes de enviar, sobre todo si el comprobante está sin verificar.

| Campo `respuesta` de la lista | Qué significa |
|---|---|
| `sin_responder` | Se puede responder |
| `no_admite` | Este comprobante no lleva aprobación (`fecha_limite` es `null`) |
| `vencida` | Pasó el plazo |
| `en_envio` | Firmada, pendiente de la DGII |
| `enviada` | La DGII la aceptó |
| `incierta` | No se sabe si llegó: compruébalo y usa `respuesta/reenviar/` |
| `rechazada_por_dgii` | Ver el mensaje en `respuesta/`; se puede responder de nuevo |

`GET {id}/respuesta/` trae `estado`, `motivo`, `dgii`, `emisor` e `intentos`; `GET {id}/respuesta/xml/` descarga la ACECF. Si `emisor` es `sin_direccion`, `requiere_autenticacion`, `direccion_no_permitida`, `rechazada` o `fallida`, **entregue usted ese XML al proveedor**.

Errores: `{"codigo", "detalle"}`. 400 `peticion_no_valida`, `motivo_requerido`; 403 `empresa_no_habilitada`; 409 `envio_apagado`, `plazo_vencido`, `ya_respondido`, `tipo_no_admite_aprobacion`, `sin_certificado`, `no_encontrado_en_dgii`, `no_aceptado_por_dgii`, `datos_no_coinciden`, `no_reenviable`.

Webhooks (también correo para plazos y envíos fallidos):

- `aprobacion_comercial.plazo_por_vencer`: `fecha_limite`, `dias_restantes` y `comprobantes` (`id`, `encf`, `tipo_ecf`, `rnc_emisor`). Dos por fecha límite (día 10 y día 15).
- `aprobacion_comercial.enviada`: `id`, `ecf_id`, `encf`, `estado`, `enviada_at`.
- `aprobacion_comercial.no_enviada`: `id`, `ecf_id`, `encf`, `estado`, `respuesta` (`incierta`, `rechazada_por_dgii` o `vencida`).

### 6.8 Entrega de tus e-CF al comprador

No hay que pedir nada: cuando la DGII acepta un e-CF (E31, E32 desde RD$250,000, E33 o E34) con RNC o cédula del comprador, DerejFact se lo envía si el comprador es electrónico. Solo si el servidor tiene la entrega encendida (doc 084).

Suscribe los dos eventos:

- `comprobante.entregado`: `comprobante_id`, `encf`, `rnc`, `estado`.
- `comprobante.entrega_fallida`: los mismos y `motivo`. Ya no se reintenta.

| `motivo` | Qué pasó | Qué hacer |
|---|---|---|
| `no_en_directorio`, `sin_url_de_recepcion` | El comprador no recibe por vía electrónica | Entregar la representación impresa |
| `requiere_autenticacion` | Su servicio pide autenticación, que todavía no se soporta | Enviarle el XML por otra vía |
| `direccion_no_permitida` | Su dirección del directorio no es un `https` público | Avisar al comprador |
| `error_de_especificacion`, `error_de_firma`, `rnc_no_corresponde`, `no_recibido` | Contestó que no lo recibe | Revisarlo con el comprador |
| `duplicado_en_primer_intento` | Dijo que ya lo tenía sin que se lo hubiéramos enviado | Confirmar con el comprador qué recibió |
| `plazo_agotado` | 3 días sin respuesta válida | Enviarle el XML por otra vía |
| `xml_no_disponible` | No se pudo leer el XML firmado | Avisar a soporte |

Todavía no se puede consultar el estado de una entrega ni pedir un reenvío.

### 6.9 Imprimir la factura

La API entrega los datos y el POS arma la impresa (doc 086).

1. Crea el comprobante y llama a `emitir/`. Sin eso no está firmado y no hay QR.
2. Pide `GET /api/v1/representacion-impresa/{id}/` e imprime enseguida, sin esperar a la DGII. No firma ni envía nada y se puede repetir.

```
→ 200 {"caso": "normal", "leyenda": "", "ambiente": "ecf", "tipo_nombre": "...", "encf": "E31...",
       "emisor": {...}, "comprador": {...}, "lineas": [...], "totales": {...},
       "qr_url": "https://ecf.dgii.gov.do/ecf/consultatimbre?...",
       "codigo_seguridad": "...", "fecha_firma": "dd-MM-aaaa HH:mm:ss"}
```

- `qr_url` es texto: dibuja tú el QR (versión 8, mínimo 22×22 mm), abajo a la izquierda, con `codigo_seguridad` y `fecha_firma` debajo.
- `caso` = `contingencia`: imprime `leyenda` de forma visible. Sale cuando no se pudo hablar con la DGII o no se sabe la causa.
- `ambiente` distinto de `ecf`: imprime «PRUEBA».
- Otros campos: `tipo_ecf`, `vencimiento_secuencia`, `fecha_emision`, `referencia` (notas), `forma_pago`, `fecha_limite_pago`. En cada línea, `exento: true` se marca con «E».
- No uses `qr_data` ni `impresion_url` de `comprobantes/`: están vacíos.
- Sin conexión con la API no hay e-CF ni QR.

| 409 `codigo` | Qué hacer |
|---|---|
| `sin_firmar` | Llamar a `emitir/` y repetir |
| `rechazado` | Emitir uno nuevo; si ya entregaste la impresa, sustituirla. Trae `mensajes_dgii` |
| `anulado`, `secuencia_vencida` | No se imprime |
| `xml_no_disponible` | Avisar a soporte |

### 6.10 Reemplazar facturas de papel (contingencia)

Si no pudiste generar e-CF y facturaste en papel, al volver emite un e-CF por cada papel (doc 087). El POS puede tener un **apartado especial de reemplazo**: usa la misma ruta de crear, con dos campos más.

```
POST /api/v1/comprobantes/      (un B11, también en compras/)
{"tipo_ecf": 31, "ncf_papel": "B0100000123", "fecha_papel": "2026-12-20", ...lo de siempre}
→ 201 como siempre; con "aviso_plazo" si el papel es viejo
```

| Papel | `tipo_ecf` |
|---|---|
| B01 | 31 |
| B02 | 32 |
| B11 | 41 |

Las notas en papel (B03, B04) todavía no se pueden reemplazar.

- `ncf_papel`: la B mayúscula y 10 dígitos. `fecha_papel`: `AAAA-MM-DD`, nunca futura.
- No envíes `fecha_emision`, `ncf_modificado`, `codigo_modificacion` ni `razon_modificacion`: el e-CF sale con la fecha de hoy.
- `emitir_inmediatamente: false` no se admite. Llama a `emitir/` como siempre.
- Gasta un comprobante del paquete. Una `Idempotency-Key` distinta por cada papel.
- **No entregues el e-CF al cliente:** conserva su papel. No se le envía y `representacion-impresa/` responde 409 `reemplazo_contingencia`.
- Un papel se reemplaza una sola vez: 409 `{"codigo": "ncf_papel_repetido", "id", "encf"}` trae el que ya existe. Si la DGII lo rechaza, vuelve a enviar el mismo B con otra clave.
- A crédito y ya vencido: manda la fecha límite del papel. El e-CF lleva la de hoy y la real queda en el historial.
- Plazo: 30 días desde que termina la contingencia. Pasados 45 días del papel se envía igual y avisa.
- Registra la entrada y la salida de contingencia en la Oficina Virtual de la DGII: la API no lo hace.
- Guarda el número B y la fecha de cada factura de papel.

## 7. Pagos

El administrador de empresa **solo lee los suyos** (lista, detalle, `historial/` y recibos); lo de otra empresa responde 404. No recibe `observaciones`, `confirmado_por` ni `rechazado_por`, y su recibo solo existe para pagos confirmados (si no, 409 `{"error"}`). Todo lo demás es del superadmin.

```http
POST /api/v1/pagos/
{"empresa": "<empresa_id>", "suscripcion": "<suscripcion_id>", "plan": "<plan_id>",
 "tipo_pago": "RENOVACION"}
```

- **No envíes `monto`** (responde 400): lo calcula el servidor según el plan, con prorrateo en el primer pago si hay `fecha_corte`.
- `tipo_pago`: `RENOVACION` (por defecto) o `ADICIONAL` (compra un paquete sin cambiar fechas).
- `moneda` es opcional y solo admite `DOP` (cualquier otra responde 400).
- Opcionales: `metodo_pago` (`EFECTIVO`, `TRANSFERENCIA`, `DEPOSITO`, `CHEQUE`, `OTRO`), `referencia`, `observaciones`.
- Solo puede haber una renovación pendiente por empresa.

Confirmar:

```http
PATCH /api/v1/pagos/{id}/actualizar_confirmacion/
{"metodo_pago": "TRANSFERENCIA", "referencia": "TRF-12345"}
→ 200 {"pago": {...}, "suscripcion": {...}, "paquete": {...}, "historial": {...}}
```

`referencia` es obligatoria si el método no es `EFECTIVO`. Al confirmar una renovación:

- El primer pago cubre el período actual; las fechas no se mueven.
- Los siguientes son contiguos, aunque se paguen antes o dentro de la gracia. Pasada la gracia, el período empieza el día de la confirmación.
- Un primer pago prorrateado confirmado después de terminar su período responde 400: recházalo y crea otro.

Un pago antiguo en `USD` no se puede confirmar (400): recházalo y crea uno en pesos.

| Método y ruta | Uso |
|---|---|
| `GET pagos/` | Solo pendientes; otros con `?estado=CONFIRMADO` o `RECHAZADO` |
| `GET pagos/historial/?empresa=<id>` | Historial |
| `POST pagos/{id}/rechazar/` | Rechaza un pendiente |
| `GET pagos/{id}/pdf/a4/`, `pdf/80mm/` | Recibo en PDF |

## 8. Catálogos y logs

| Ruta | Clave en la URL |
|---|---|
| `provincias/`, `municipios/?provincia=<codigo>` | `codigo` |
| `unidades-medida/`, `impuestos-adicionales/`, `formas-pago/` | `codigo` |
| `monedas/` | `codigo_iso` |
| `dgii/logs/` | Filtros `comprobante_id`, `estado`, `tipo_operacion`, `fecha_desde`, `fecha_hasta` |

Los catálogos se leen con JWT o con API Key (`comprobantes:consultar`); `dgii/logs/`
solo con JWT. Cada lectura cuenta para el límite de la key y las listas vienen de 50
en 50: conviene que el POS los guarde.

En `dgii/logs/`, `fecha_desde` y `fecha_hasta` son de República Dominicana:

- `AAAA-MM-DD` es el día completo: `fecha_hasta=2026-12-27` incluye todo el 27.
- `AAAA-MM-DDTHH:MM` (segundos opcionales): `fecha_desde` incluye esa hora y
  `fecha_hasta` la excluye.
- Una hora sin zona es de RD; con `Z` o `±HH:MM` se respeta. El `+` se manda como `%2B`.
- Una fecha inválida responde 400 en ese campo; vacía, se ignora.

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
| 422 | La DGII contestó con un error al emitir (`dgii_rechazo_envio`, `dgii_rechazo_autenticacion`, 6.3) |
| 503 | `dgii_en_pausa` en `reenviar/`. Con la DGII caída, `emitir/` responde 202 (6.3) |

## 10. Limitaciones actuales

- **Correos automáticos** (recibos y alertas): las tareas están reparadas; necesitan los workers de Celery y un servidor de correo configurado. No se han probado en un servidor.
- **Consulta automática a la DGII:** no está garantizada; pídela con `consultar-dgii/`.
- **Retenciones** en E31, E33 y E34: no se admiten.
- **E32 menor de RD$250,000 en `INCIERTO`:** todavía no se puede consultar en la DGII. No lo reenvíes ni crees otro por la misma venta.
- **Anulación de comprobantes:** no existe.
- **Pueden responder 500 en lugar de un error claro:** identificadores o fechas mal formados.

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
| `secuenciales/` | `id, empresa, tipo_ecf, ultimo_numero, minimo_asignado, maximo_asignado, fecha_vencimiento_secuencia, bloqueado, motivo_bloqueo, fecha_bloqueo, usuario_bloqueo, cerrado_at, proximo_encf, porcentaje_uso, casi_agotado, creado_at, actualizado_at` |
| `pagos/` (lista) | `id, empresa, empresa_nombre, suscripcion, plan, plan_nombre, monto, moneda, metodo_pago, referencia, fecha_pago, observaciones, estado, confirmado_por, fecha_confirmacion, creado_at, actualizado_at` |
| `pagos/{id}/` | Los anteriores más `empresa_rnc, confirmado_por_username, rechazado_por, rechazado_por_username, fecha_rechazo` |
| `pagos/historial/` | `id, empresa, empresa_nombre, empresa_rnc, suscripcion, plan, plan_nombre, pago, paquete, periodo_mes, periodo_ano, monto_pagado, moneda, comprobantes_asignados, creado_at` |
| `comprobantes/` | `id, empresa, tipo_ecf, encf, encf_vista_previa, leyenda_vista_previa, rnc_emisor, rnc_comprador, cedula_comprador, razon_social_comprador, direccion_comprador, cliente, comprobante_referencia, fecha_emision, fecha_vencimiento_pago, condicion_pago, monto_gravado, monto_exento, monto_itbis, monto_impuesto_adicional, monto_total, monto_avance_pago, saldo_anterior, valor_pagar, indicador_monto_gravado, estado, estado_dgii, ambiente, track_id_dgii, codigo_seguridad_dgii, fecha_hora_firma, impresion_url, qr_data, ncf_modificado, codigo_modificacion, razon_modificacion, subtotal, descuento, observaciones, intentos_envio, creado_at, actualizado_at` (el detalle añade `detalles`) |
| `dgii/logs/` (solo lectura) | `id, empresa, empresa_rnc, comprobante, comprobante_encf, ambiente, tipo_operacion, tipo_operacion_display, endpoint, http_status, estado_respuesta, codigo_dgii, mensaje_dgii, respuesta_raw, exitoso, codigo_error, mensaje, duracion_ms, celery_task_id, creado_at` |
| `provincias/`, `formas-pago/` | `codigo, nombre` |
| `municipios/` | `codigo, provincia, provincia_nombre, nombre` |
| `unidades-medida/` | `codigo, abreviatura, nombre` |
| `monedas/` | `codigo_iso, nombre` |
| `impuestos-adicionales/` | `codigo, nombre, descripcion, tipo, tasa` |

Particularidades:

- `DELETE` en `empresas/` y `usuarios/` desactiva, no borra. En `api-keys/` revoca. Los pagos y comprobantes no se borran.
- Borrar un plan, paquete o suscripción que está en uso responde 409 `{"detail": "...", "codigo": "en_uso"}` y no borra nada: ofrece desactivar el plan (`activo`) o cambiar el `estado` de la suscripción.
- Un id mal escrito responde 400 en `pagos/historial/?empresa=` y 404 en `empresas/{id}/…`; `detail` o el campo explican el motivo.
- En `secuenciales/` no se pueden cambiar `empresa`, `tipo_ecf`, `minimo_asignado` ni `maximo_asignado` después de crear.
- `secuenciales/`: `DELETE` solo borra un rango que nunca entregó números (si no, 409 `rango_usado`). Por `PATCH`/`PUT` solo cambia la fecha de vencimiento; en un rango usado el dueño solo puede rellenarla. El bloqueo va por `bloquear/` y `desbloquear/`.
- `GET api-keys/` filtra con `?empresa=`, `activa=true|false`, `expirada=true|false`, `prefix=` y `nombre=`.

### Valores permitidos

| Campo | Valores |
|---|---|
| Rol | `SUPERADMIN`, `ADMIN_EMPRESA`, `USUARIO_EMPRESA` |
| Estado de empresa | `PENDIENTE_CERTIFICADO`, `ACTIVA`, `SUSPENDIDA`, `CANCELADA` |
| Estado de suscripción | `ACTIVA`, `SUSPENDIDA`, `CANCELADA`, `VENCIDA` |
| Ciclo | `MENSUAL`, `ANUAL` (en planes también `AMBOS`) |
| Estado de paquete | `ACTIVO`, `AGOTADO`, `VENCIDO`, `CANCELADO` |
| Origen de paquete | `SUSCRIPCION`, `COMPRA_ADICIONAL`, `REPOSICION` |
| Estado de pago | `PENDIENTE`, `CONFIRMADO`, `RECHAZADO` |
| Moneda de pago | `DOP` (`USD` solo en pagos antiguos) |
| Estado de comprobante | `BORRADOR`, `PENDIENTE`, `EMITIDO`, `ACEPTADO`, `RECHAZADO`, `ANULADO`, `ERROR`, `CONTINGENCIA`, `SECUENCIA_VENCIDA` |
| `estado_dgii` | Ver 6.3; además `CONTINGENCIA` |
| `condicion_pago` | `CONTADO` (por defecto), `CREDITO` |
| `indicador_monto_gravado` | 0 (montos sin ITBIS), 1 (con ITBIS incluido) |
| `rate_limit_ventana` | `MINUTE`, `HOUR`, `DAY` |
