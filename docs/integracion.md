# Integración con la API de DerejFact

Actualizada el 2026-12-26 sobre `development` en `92d0041` (incluye hasta el PR #51, RFCE).

| Si vas a integrar... | Entra con | Lee | Ejemplos |
|---|---|---|---|
| Un POS o un ERP | API Key | [Parte 1](#parte-1-pos-y-erp-api-key) | `curl` |
| La web de administración (React) | Usuario y contraseña (JWT) | [Parte 2](#parte-2-web-de-administración-jwt) | `fetch` |

Lo de la sección 0 vale para las dos.

**Cómo se comprobaron los ejemplos.** Cada petición se ejecutó el 2026-12-26 contra una copia temporal de la API con `DGII_AMBIENTE=simulado`, y las respuestas son las que devolvió (con las listas recortadas y las claves ocultas). Los datos son de prueba. Lo que no se pudo probar está en [Qué no se probó](#qué-no-se-probó).

## 0. Lo común

- Dirección base: `{baseUrl}/api/v1/`. En local: `http://127.0.0.1:8000/api/v1`.
- Todas las rutas terminan en `/`.
- Las listas se paginan de 50 en 50: `{"count", "next", "previous", "results"}`.
- Los montos se envían y reciben como texto decimal: `"1180.00"`.
- Las fechas y horas se devuelven en ISO 8601, en UTC.

### 0.1 Autenticación

| Quién | Cabecera |
|---|---|
| POS o ERP | `Authorization: Api-Key <token>` |
| Web | `Authorization: Bearer <access>` |

El token de la API Key tiene la forma `<rnc>_<aleatorio>` y solo se muestra al crearlo o rotarlo. La API Key nunca va con `Bearer`, y no debe estar en el código ni en el almacenamiento del navegador.

### 0.2 Límites de peticiones

- 1000 por hora, compartidas por todas las API Keys de una empresa; y 1000 por hora por usuario de la web.
- 20 por hora por IP sin autenticar (incluye el login).
- Cada API Key tiene además su límite, `rate_limit_cantidad` por `rate_limit_ventana` (**100 por hora** si no se cambia). Súbelo antes de usarla en un POS con volumen.
- Al superarlos se responde `429`; el de la key incluye `Retry-After`.
- La IP del cliente es la última de `X-Forwarded-For`, la que añade Nginx. Vale solo si Nginx es el único proxy.

### 0.3 Errores

El cuerpo cambia según la ruta. Contempla `{"detail": "..."}`, `{"campo": ["..."]}`, `{"non_field_errors": ["..."]}` y `{"error": "..."}` (pagos y recuperación de contraseña). Un `500` devuelve HTML: no intentes leerlo como JSON.

| Código | Cuándo |
|---|---|
| 400 | Datos inválidos; el cuerpo indica el campo |
| 401 | Sin credenciales, o clave o contraseña inválida, revocada o expirada |
| 403 | Falta scope, IP no autorizada, sin permiso, empresa no habilitada o cuota agotada |
| 404 | No existe o es de otra empresa |
| 405 | Método no permitido |
| 409 | `Idempotency-Key` repetida, estado no modificable, envío en curso, conflicto de rango o secuencia no disponible |
| 429 | Límite de peticiones |
| 500 | Fallo del servidor. Ver los casos conocidos abajo |
| 503 | Sin conexión con la DGII al emitir |

Ejemplos reales:

- Contraseña mala: `401` `{"detail": "La combinación de credenciales no tiene una cuenta activa"}`
- API Key inválida: `401` `{"detail": "API Key inválida, revocada o expirada."}`
- Campos inválidos: `400` `{"rnc_cedula": ["RNC/Cédula debe tener 9 dígitos (Jurídico) o 11 dígitos (Físico)."], "razon_social": ["Este campo no puede estar en blanco."]}`
- Sin permiso: `403` `{"detail": "Usted no tiene permiso para realizar esta acción."}`
- API Key en una ruta de la web: `403` `{"detail": "Endpoint no autorizado o sin scope asignado."}`
- No existe: `404` `{"detail": "No Plan matches the given query."}`

**Casos en que hoy la API responde 500 en vez de un error claro** (conviene evitarlos desde el cliente):

| Caso | Qué hacer |
|---|---|
| Crear un comprador con un RNC que ya existe | Consultar antes de crear |
| Borrar un plan, suscripción o paquete en uso | Desactivar o cambiar el estado en vez de borrar |
| Identificadores o fechas mal formados, o certificado ausente o vencido al emitir | Validar antes. Estos no se volvieron a probar |

## Parte 1. POS y ERP (API Key)

Lo que entra con API Key: secuencias, comprobantes (incluida la consulta a la DGII) y webhooks. La API Key también puede usar hoy `clientes/`, pero los compradores se administran desde la web y el POS no debe usar esa ruta (ver 2.8).

La API Key **no** puede usar catálogos, logs de la DGII, empresas ni la carga del certificado (`403`). El certificado se carga en la web (2.3).

### 1.1 Antes de la primera venta

El administrador deja listo en la web: empresa con dirección, suscripción, paquete, certificado y la API Key con los scopes que necesite. Guarda el token en el servidor del ERP o en la configuración protegida del POS. Si el ERP maneja varias empresas, una key por empresa.

| Scope | Permite |
|---|---|
| `empresa:onboarding` | `POST secuencias/` |
| `secuenciales:consultar` | `GET secuenciales/` |
| `comprobantes:crear` | `POST comprobantes/` |
| `comprobantes:consultar` | `GET` de comprobantes |
| `comprobantes:modificar` | `PUT`/`PATCH` de comprobantes |
| `comprobantes:emitir` | `POST comprobantes/{id}/emitir/` |
| `comprobantes:reintentar` | `POST comprobantes/{id}/reintentar/` |
| `comprobantes:consultar-dgii` | `POST comprobantes/{id}/consultar-dgii/` |
| `webhooks:consultar` | `GET` de webhooks y sus entregas |
| `webhooks:gestionar` | `POST`, `PUT`, `PATCH`, `DELETE` de webhooks |

`comprobantes:anular` y `comprobantes:eliminar` existen, pero no hay anulación de comprobantes ni se pueden borrar.

En los ejemplos:

```bash
BASE="http://127.0.0.1:8000/api/v1"
API_KEY="131793916_..."
```

### 1.2 Flujo de una venta

1. Genera un UUID para la venta y **guárdalo antes de enviar**.
2. `POST comprobantes/` con ese `Idempotency-Key`. Guarda `uuid` y `e_ncf`.
3. `POST comprobantes/{uuid}/emitir/`, una sola vez.
4. `POST comprobantes/{uuid}/consultar-dgii/` y `GET comprobantes/{uuid}/`, espaciando los intentos, hasta que `estado_dgii` sea `ACEPTADO`, `ACEPTADO_CONDICIONAL` o `RECHAZADO`.

Un E32 de menos de RD$250,000 no necesita el paso 4: `emitir/` ya trae el resultado.

| Si pasa esto | Haz esto |
|---|---|
| Sin respuesta al crear | Repite con la **misma** `Idempotency-Key` |
| Sin respuesta al emitir | `GET comprobantes/{uuid}/` antes de hacer nada |
| `503` o `ERROR_RED` | `POST comprobantes/{uuid}/reintentar/` |
| `409` al emitir o reintentar | Hay un envío en curso: espera y consulta |
| `INCIERTO` | No reenviar; consultar |
| `RECHAZADO` | Ver el motivo en la web (logs DGII) y crear otro comprobante; consume otra cuota |
| `403` `Cuota agotada.` | Avisar al administrador: hay que comprar un paquete |
| `429` | Esperar y reducir la frecuencia |

### 1.3 Secuencias e-NCF

#### Registrar los rangos autorizados por la DGII

`POST secuencias/`

El tipo y la cantidad se deducen de `desde` y `hasta`. `fecha_vencimiento_secuencia` es obligatoria en E31. El total no puede pasar el límite del plan.

```bash
curl -X POST "$BASE/secuencias/" \
  -H "Authorization: Api-Key $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
  "secuencias": [
    {"desde": "E310000000001", "hasta": "E310000000500", "fecha_vencimiento_secuencia": "2027-12-31"},
    {"desde": "E320000000001", "hasta": "E320000000400"}
  ]
}'
```

Respuesta `201`:

```json
{
  "empresa": "Empresa Demo SRL", "rnc": "131793916", "total_asignado": 900, "idempotente": false,
  "secuencias": [
    {
      "tipo_ecf": 31, "desde": "E310000000001", "hasta": "E310000000500", "volumen": 500, "creado": true,
      "idempotente": false
    },
    {
      "tipo_ecf": 32, "desde": "E320000000001", "hasta": "E320000000400", "volumen": 400, "creado": true,
      "idempotente": false
    }
  ]
}
```

#### Repetir la misma petición es seguro

`POST secuencias/`

Responde `200` con `"idempotente": true`. Un tipo que ya existe con otro rango u otra fecha responde `409`.

```bash
curl -X POST "$BASE/secuencias/" \
  -H "Authorization: Api-Key $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
  "secuencias": [
    {"desde": "E310000000001", "hasta": "E310000000500", "fecha_vencimiento_secuencia": "2027-12-31"},
    {"desde": "E320000000001", "hasta": "E320000000400"}
  ]
}'
```

Respuesta `200`:

```json
{
  "empresa": "Empresa Demo SRL", "rnc": "131793916", "total_asignado": 900, "idempotente": true,
  "secuencias": [
    {
      "tipo_ecf": 31, "desde": "E310000000001", "hasta": "E310000000500", "volumen": 500,
      "creado": false, "idempotente": true
    },
    {
      "tipo_ecf": 32, "desde": "E320000000001", "hasta": "E320000000400", "volumen": 400,
      "creado": false, "idempotente": true
    }
  ]
}
```

#### El certificado no se puede enviar por aquí

`POST secuencias/`

```bash
curl -X POST "$BASE/secuencias/" \
  -H "Authorization: Api-Key $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
  "secuencias": [
    {"desde": "E310000000001", "hasta": "E310000000500", "fecha_vencimiento_secuencia": "2027-12-31"},
    {"desde": "E320000000001", "hasta": "E320000000400"}
  ],
  "actualizar_certificado": true
}'
```

Respuesta `400`:

```json
{
  "non_field_errors": ["La actualización de certificado no está soportada por este endpoint en esta fase."]
}
```

#### Listar las secuencias

`GET secuenciales/`

```bash
curl -X GET "$BASE/secuenciales/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `200` (lista recortada a un elemento):

```json
{
  "count": 3, "next": null, "previous": null,
  "results": [
    {
      "id": "5d703d01-b7cd-485c-8aaa-20130171b1bb", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
      "tipo_ecf": 31, "ultimo_numero": 0, "minimo_asignado": 1, "maximo_asignado": 500,
      "fecha_vencimiento_secuencia": "2027-12-31", "bloqueado": false, "motivo_bloqueo": "",
      "fecha_bloqueo": null, "usuario_bloqueo": null, "proximo_encf": "E310000000001",
      "porcentaje_uso": 0.0, "casi_agotado": false, "creado_at": "2026-12-27T02:06:21.228422Z",
      "actualizado_at": "2026-12-27T02:06:21.228429Z"
    }
  ]
}
```

#### Ver una secuencia

`GET secuenciales/<id>/`

```bash
curl -X GET "$BASE/secuenciales/<id>/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `200`: el mismo objeto que en «Listar las secuencias».

#### Ver el próximo e-NCF

`GET secuenciales/<id>/preview/`

Solo lo muestra; no lo consume.

```bash
curl -X GET "$BASE/secuenciales/<id>/preview/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `200`:

```json
{"proximo_encf": "E310000000001"}
```

### 1.4 Comprobantes

#### Crear

`POST comprobantes/`

**Crear asigna el e-NCF y consume cuota, pero no envía a la DGII.** Con `emitir_inmediatamente: false` queda en `BORRADOR` y se puede editar; con `true` (valor por defecto) queda en `PENDIENTE`, que **tampoco** se envía.

```bash
curl -X POST "$BASE/comprobantes/" \
  -H "Authorization: Api-Key $API_KEY" \
  -H "Idempotency-Key: $VENTA_UUID" \
  -H "Content-Type: application/json" \
  -d '{
  "tipo_ecf": 31, "rnc_comprador": "101000002", "razon_social_comprador": "Cliente SRL",
  "monto_gravado": "1000.00", "monto_itbis": "180.00", "monto_total": "1180.00",
  "emitir_inmediatamente": false,
  "detalles": [
    {
      "numero_linea": 1, "indicador_facturacion": 1, "nombre_item": "Servicio",
      "indicador_bien_servicio": 2, "cantidad": "1.00", "unidad_medida": 43,
      "precio_unitario_item": "1000.00", "monto_item": "1000.00"
    }
  ]
}'
```

Respuesta `201`:

```json
{
  "uuid": "e10b8647-b957-4b9c-98da-1882e4c17683", "e_ncf": "E310000000001",
  "server_timestamp": "2026-12-27T02:06:21.928520+00:00", "codigo_seguridad": "",
  "valor_pagar": "1180.00", "sequence_status": "consumed"
}
```

Si repites la `Idempotency-Key`, responde `409` con el comprobante ya creado (los mismos campos que en «Ver uno»): úsalo. Un valor que no sea UUID responde `400` sin consumir nada. Una secuencia agotada, bloqueada, inexistente o vencida responde `409` sin consumir e-NCF ni cuota.

Sin líneas responde `400` `{"detalles": ["Debe incluir al menos una línea."]}`.

**Reglas por tipo y por línea** (tomadas de la guía anterior; no se probaron una por una):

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
- `unidad_medida`: código del catálogo `unidades-medida/` (1 a 62). La API Key no puede leer el catálogo: el POS debe tenerlo guardado.
- Al menos una línea; `numero_linea` no se repite.
- `cantidad` y precio mayores que cero; `descuento_monto` entre 0 y precio × cantidad.
- `monto_item` = `cantidad × precio_unitario_item − descuento_monto`.
- `monto_item` y los totales pueden omitirse. Si se envían, se toleran diferencias de ±1 por línea; siempre se guarda lo que calcula el servidor.
- `condicion_pago`: `CONTADO` o `CREDITO` (`LIBRE` se rechaza). `fecha_emision` no puede ser futura.

El servidor valida esto antes de consumir e-NCF y cuota. No sustituye la validación de la DGII: un comprobante rechazado ya gastó ambos.

#### Listar

`GET comprobantes/`

Del más reciente al más antiguo, sin líneas.

```bash
curl -X GET "$BASE/comprobantes/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `200`:

```json
{
  "count": 1, "next": null, "previous": null,
  "results": [
    {
      "id": "e10b8647-b957-4b9c-98da-1882e4c17683", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
      "tipo_ecf": 31, "encf": "E310000000001", "rnc_emisor": "131793916", "rnc_comprador": "101000002",
      "cedula_comprador": "", "razon_social_comprador": "Cliente SRL", "direccion_comprador": "",
      "cliente": null, "comprobante_referencia": null, "fecha_emision": "2026-12-27T02:06:21.926847Z",
      "fecha_vencimiento_pago": null, "condicion_pago": "CONTADO", "monto_gravado": "1000.00",
      "monto_exento": "0.00", "monto_itbis": "180.00", "monto_impuesto_adicional": "0.00",
      "monto_total": "1180.00", "monto_avance_pago": "0.00", "saldo_anterior": "0.00",
      "valor_pagar": "1180.00", "indicador_monto_gravado": 0, "estado": "BORRADOR",
      "estado_dgii": "SIN_ENVIAR", "ambiente": "simulado", "track_id_dgii": "",
      "codigo_seguridad_dgii": "", "fecha_hora_firma": null, "impresion_url": "", "qr_data": "",
      "ncf_modificado": "", "codigo_modificacion": null, "razon_modificacion": "", "subtotal": "0.00",
      "descuento": "0.00", "observaciones": "", "intentos_envio": 0,
      "creado_at": "2026-12-27T02:06:21.928520Z", "actualizado_at": "2026-12-27T02:06:21.954179Z"
    }
  ]
}
```

#### Ver uno

`GET comprobantes/<id>/`

```bash
curl -X GET "$BASE/comprobantes/<id>/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `200`:

```json
{
  "id": "e10b8647-b957-4b9c-98da-1882e4c17683", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
  "tipo_ecf": 31, "encf": "E310000000001", "rnc_emisor": "131793916", "rnc_comprador": "101000002",
  "cedula_comprador": "", "razon_social_comprador": "Cliente SRL", "direccion_comprador": "",
  "cliente": null, "comprobante_referencia": null, "fecha_emision": "2026-12-27T02:06:21.926847Z",
  "fecha_vencimiento_pago": null, "condicion_pago": "CONTADO", "monto_gravado": "1000.00",
  "monto_exento": "0.00", "monto_itbis": "180.00", "monto_impuesto_adicional": "0.00",
  "monto_total": "1180.00", "monto_avance_pago": "0.00", "saldo_anterior": "0.00",
  "valor_pagar": "1180.00", "indicador_monto_gravado": 0, "estado": "BORRADOR",
  "estado_dgii": "SIN_ENVIAR", "ambiente": "simulado", "track_id_dgii": "", "codigo_seguridad_dgii": "",
  "fecha_hora_firma": null, "impresion_url": "", "qr_data": "", "ncf_modificado": "",
  "codigo_modificacion": null, "razon_modificacion": "", "subtotal": "0.00", "descuento": "0.00",
  "observaciones": "", "intentos_envio": 0, "creado_at": "2026-12-27T02:06:21.928520Z",
  "actualizado_at": "2026-12-27T02:06:21.954179Z",
  "detalles": [
    {
      "numero_linea": 1, "indicador_facturacion": 1, "nombre_item": "Servicio",
      "indicador_bien_servicio": 2, "cantidad": "1.0000", "unidad_medida": 43,
      "precio_unitario_item": "1000.0000", "descuento_monto": "0.00", "monto_item": "1000.00"
    }
  ]
}
```

#### Editar (PATCH)

`PATCH comprobantes/<id>/`

Solo en `BORRADOR` sin XML firmado, y solo cambian los campos enviados. Editables: `rnc_comprador`, `cedula_comprador`, `razon_social_comprador`, `direccion_comprador`, `cliente`, `comprobante_referencia`, `fecha_vencimiento_pago`, `condicion_pago`, `observaciones`, `ncf_modificado`, `codigo_modificacion`, `razon_modificacion`. Otro campo responde `400`.

```bash
curl -X PATCH "$BASE/comprobantes/<id>/" \
  -H "Authorization: Api-Key $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"observaciones": "Entregar en recepción"}'
```

Respuesta `200`: el mismo objeto que en «Ver uno».

`PUT comprobantes/<id>/` acepta el mismo cuerpo que `PATCH` y responde igual:

```bash
curl -X PUT "$BASE/comprobantes/<id>/" \
  -H "Authorization: Api-Key $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"observaciones": "Entregar en recepción"}'
```

Respuesta `200`: el mismo objeto que en «Ver uno».

#### Emitir (enviar a la DGII)

`POST comprobantes/<id>/emitir/`

Solo si `estado_dgii` es `SIN_ENVIAR`. El resultado final se obtiene consultando.

```bash
curl -X POST "$BASE/comprobantes/<id>/emitir/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `200`:

```json
{
  "id": "e10b8647-b957-4b9c-98da-1882e4c17683", "encf": "E310000000001", "estado": "EMITIDO",
  "estado_dgii": "ENVIADO"
}
```

Emitir dos veces responde `400` `{"detail": "Solo se puede emitir si estado_dgii es SIN_ENVIAR."}`.

#### Consultar el estado en la DGII

`POST comprobantes/<id>/consultar-dgii/`

La consulta se encola. En la prueba la tarea corrió al instante y la respuesta ya traía `ACEPTADO`; en el servidor puede traer todavía `ENVIADO`, así que vuelve a leer el comprobante.

```bash
curl -X POST "$BASE/comprobantes/<id>/consultar-dgii/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `202`:

```json
{
  "id": "e10b8647-b957-4b9c-98da-1882e4c17683", "estado_dgii": "ACEPTADO",
  "task_id": "cc1650ab-5b02-40cb-a96d-a9d317c3be12", "detail": "Consulta DGII encolada."
}
```

#### Ver el resultado

`GET comprobantes/<id>/`

```bash
curl -X GET "$BASE/comprobantes/<id>/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `200`: el mismo objeto que en «Ver uno».

#### E32 de menos de RD$250,000 (RFCE)

Se crea igual que cualquier E32 y se envía como resumen (RFCE). `emitir/` devuelve el **resultado final** (`ACEPTADO`, `ACEPTADO_CONDICIONAL` o `RECHAZADO`), no hay `track_id_dgii` y no hace falta `consultar-dgii/`.

#### Crear un E32

`POST comprobantes/`

```bash
curl -X POST "$BASE/comprobantes/" \
  -H "Authorization: Api-Key $API_KEY" \
  -H "Idempotency-Key: $VENTA_UUID" \
  -H "Content-Type: application/json" \
  -d '{
  "tipo_ecf": 32, "rnc_comprador": "101000002", "razon_social_comprador": "Cliente SRL",
  "monto_gravado": "1000.00", "monto_itbis": "180.00", "monto_total": "1180.00",
  "emitir_inmediatamente": false,
  "detalles": [
    {
      "numero_linea": 1, "indicador_facturacion": 1, "nombre_item": "Servicio",
      "indicador_bien_servicio": 2, "cantidad": "1.00", "unidad_medida": 43,
      "precio_unitario_item": "1000.00", "monto_item": "1000.00"
    }
  ]
}'
```

Respuesta `201`:

```json
{
  "uuid": "ac9ebf43-952a-477d-8a4d-edc6af4aa0ef", "e_ncf": "E320000000001",
  "server_timestamp": "2026-12-27T02:06:22.632925+00:00", "codigo_seguridad": "",
  "valor_pagar": "1180.00", "sequence_status": "consumed"
}
```

#### Emitir el E32

`POST comprobantes/<id>/emitir/`

```bash
curl -X POST "$BASE/comprobantes/<id>/emitir/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `200`:

```json
{
  "id": "ac9ebf43-952a-477d-8a4d-edc6af4aa0ef", "encf": "E320000000001", "estado": "EMITIDO",
  "estado_dgii": "ACEPTADO"
}
```

Si por error se llama a `consultar-dgii/`, responde `400`:

Respuesta `400`:

```json
{"detail": "El comprobante no tiene TrackId DGII para consultar."}
```

Si un E32 de estos queda en `INCIERTO`, todavía no se puede consultar en la DGII: no lo reenvíes ni crees otro por la misma venta.

#### Emitir sin conexión con la DGII

`POST comprobantes/<id>/emitir/`

El comprobante queda en `ERROR_RED` y conserva su e-NCF.

```bash
curl -X POST "$BASE/comprobantes/<id>/emitir/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `503`:

```json
{
  "detail": "Error de conexión con DGII: Error de conexión en modo simulado (http://127.0.0.1:8099): no hay servidor simulado disponible o no responde. D...",
  "estado": "BORRADOR", "estado_dgii": "ERROR_RED"
}
```

#### Reintentar tras ERROR_RED

`POST comprobantes/<id>/reintentar/`

No lo uses si no hubo error de red.

```bash
curl -X POST "$BASE/comprobantes/<id>/reintentar/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `202`:

```json
{"detail": "Reintento encolado.", "task_id": "4d3dae04-488e-40e9-9926-839a0785bfb4"}
```

| `estado_dgii` | Significado |
|---|---|
| `SIN_ENVIAR` | No se ha enviado |
| `ENVIADO` | Enviado, sin veredicto |
| `ACEPTADO` / `ACEPTADO_CONDICIONAL` | Aceptado |
| `RECHAZADO` | Rechazado. La cuota no se devuelve y el e-NCF no se reutiliza |
| `ERROR_RED` | No llegó; se puede reintentar |
| `INCIERTO` | No se sabe si llegó; no reenviar |

El motivo de un rechazo no viene en el comprobante: se ve en la web, en los logs de la DGII (2.9).

### 1.5 Webhooks: avisos al POS

La API avisa a tu dirección cuando la DGII acepta o rechaza. Solo se maneja con API Key; la web no tiene acceso.

#### Crear

`POST webhooks/`

`url` debe ser `https` y pública, sin usuario ni clave. Hoy solo se envían `comprobante.aceptado` y `comprobante.rechazado`; `comprobante.anulado`, `paquete.agotado` y `certificado.por_vencer` se aceptan pero todavía no se envían. El `secret` **solo aparece en esta respuesta**.

```bash
curl -X POST "$BASE/webhooks/" \
  -H "Authorization: Api-Key $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
  "nombre": "ERP", "url": "https://erp.example.com/avisos",
  "eventos": ["comprobante.aceptado", "comprobante.rechazado"]
}'
```

Respuesta `201`:

```json
{
  "id": "611814a9-6fec-4e9b-9e9f-1112fa3d1d7e", "nombre": "ERP", "url": "https://erp.example.com/avisos",
  "eventos": ["comprobante.aceptado", "comprobante.rechazado"], "estado": "ACTIVO", "activo": true,
  "ultimo_intento_at": null, "ultimo_http_status": null, "creado_at": "2026-12-27T02:06:23.101311Z",
  "actualizado_at": "2026-12-27T02:06:23.101319Z", "secret": "<secreto, se muestra una sola vez>"
}
```

#### Listar

`GET webhooks/`

```bash
curl -X GET "$BASE/webhooks/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `200`:

```json
{
  "count": 1, "next": null, "previous": null,
  "results": [
    {
      "id": "611814a9-6fec-4e9b-9e9f-1112fa3d1d7e", "nombre": "ERP",
      "url": "https://erp.example.com/avisos",
      "eventos": ["comprobante.aceptado", "comprobante.rechazado"], "estado": "ACTIVO", "activo": true,
      "ultimo_intento_at": null, "ultimo_http_status": null, "creado_at": "2026-12-27T02:06:23.101311Z",
      "actualizado_at": "2026-12-27T02:06:23.101319Z"
    }
  ]
}
```

#### Ver uno

`GET webhooks/<id>/`

```bash
curl -X GET "$BASE/webhooks/<id>/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `200`: el mismo objeto que en «Listar».

#### Editar (PATCH)

`PATCH webhooks/<id>/`

`{"activo": false}` detiene los avisos sin borrar.

```bash
curl -X PATCH "$BASE/webhooks/<id>/" \
  -H "Authorization: Api-Key $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"activo": true}'
```

Respuesta `200`: el mismo objeto que en «Listar».

`PUT webhooks/<id>/` pide el objeto completo:

```bash
curl -X PUT "$BASE/webhooks/<id>/" \
  -H "Authorization: Api-Key $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
  "nombre": "ERP", "url": "https://erp.example.com/avisos",
  "eventos": ["comprobante.aceptado", "comprobante.rechazado"]
}'
```

Respuesta `200`: el mismo objeto que en «Listar».

#### Ver las entregas

`GET webhooks/<id>/entregas/`

El error del ejemplo sale porque el entorno de prueba no podía llegar al receptor.

```bash
curl -X GET "$BASE/webhooks/<id>/entregas/" \
  -H "Authorization: Api-Key $API_KEY"
```

Respuesta `200`:

```json
{
  "count": 1, "next": null, "previous": null,
  "results": [
    {
      "id": "0179d27f-7922-4062-a5b9-e570df4b0959", "evento": "comprobante.aceptado",
      "estado": "REINTENTANDO", "intentos": 1, "max_intentos": 5, "ultimo_http_status": 0,
      "error_mensaje": "[SSL: CERTIFICATE_VERIFY_FAILED] certificate verify failed: self-signed certificate in certificate chain (_ssl.c:1035)",
      "proximo_intento_at": "2026-12-27T02:07:27.650989Z", "entregado_at": null,
      "creado_at": "2026-12-27T02:06:27.636596Z"
    }
  ]
}
```

#### Borrar

`DELETE webhooks/<id>/`

Borra también el historial de entregas.

```bash
curl -X DELETE "$BASE/webhooks/<id>/" \
  -H "Authorization: Api-Key $API_KEY"
```

Responde `204` sin contenido.

Revocar la API Key **no detiene los webhooks** que se registraron con ella: revísalos y bórralos.

**Comprobar la firma.** Cada aviso lleva `X-DerejSoft-Event` y `X-DerejSoft-Signature: sha256=<hex>`. La clave HMAC es el texto hexadecimal del SHA-256 del `secret`, y se firma el cuerpo exacto recibido:

```python
import hashlib, hmac

def firma_valida(secreto: str, cuerpo: bytes, cabecera: str) -> bool:
    clave = hashlib.sha256(secreto.encode()).hexdigest().encode()
    esperada = "sha256=" + hmac.new(clave, cuerpo, hashlib.sha256).hexdigest()
    return hmac.compare_digest(esperada, cabecera)
```

La firma no incluye fecha: tu receptor debe tolerar avisos repetidos. Responde con un código 2xx; no se siguen redirecciones y se hacen hasta 5 intentos.

## Parte 2. Web de administración (JWT)

Cada endpoint dice quién puede usarlo:

| Marca | Rol |
|---|---|
| Superadmin | `SUPERADMIN`: nosotros, los desarrolladores de la API |
| Admin de empresa | `ADMIN_EMPRESA`: el administrador del cliente, solo ve lo suyo |
| Usuario | `USUARIO_EMPRESA`: usuario común de una empresa |

### 2.0 Base para React

```js
const BASE = 'http://127.0.0.1:8000/api/v1/';

export async function publico(ruta, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + ruta, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  return leer(res);
}

export async function api(ruta, { method = 'GET', body } = {}) {
  const headers = { Authorization: `Bearer ${localStorage.getItem('access')}` };
  const esArchivo = body instanceof FormData;
  if (body && !esArchivo) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + ruta, {
    method,
    headers,
    body: body && !esArchivo ? JSON.stringify(body) : body,
  });
  return leer(res);
}

async function leer(res) {
  if (res.status === 204) return null;
  const tipo = res.headers.get('content-type') || '';
  const data = tipo.includes('json') ? await res.json() : null;
  if (!res.ok) throw { status: res.status, data };
  return data ?? res;
}
```

**Sesión:**

1. `POST auth/login/` devuelve `access` (dura 1 día) y `refresh` (dura 7 días).
2. El token no trae el rol: llama a `GET usuarios/me/` y usa `rol` y `empresa`.
3. Ante un `401`, llama una vez a `POST auth/token/refresh/` y repite. Si falla, vuelve al login.
4. No hay ruta de logout: borra los tokens en el navegador.

**CORS:** en desarrollo se acepta cualquier origen. En producción solo `https://derejfact.com`, `https://samboxderejfact.derejsoft.com`, `https://derejpanel.derejsoft.com` y `http://127.0.0.1:5500`; otro dominio hay que añadirlo en `core/settings/production.py`.

**Pantallas por rol:**

| Pantalla | Superadmin | Admin de empresa | Usuario |
|---|---|---|---|
| Perfil y contraseña | ✅ | ✅ | ✅ |
| Empresas | Ver, crear, editar, desactivar | Ver la suya y cargar su certificado | — |
| Suscripción, planes, paquetes | Todo | Ver | — |
| Usuarios | Todo | Ver y editar los de su empresa | — (la lista no le sirve) |
| Compradores | — (hoy no los ve) | Todo | Ver, crear y editar; no borrar |
| Secuencias | Todo | Ver y administrar | — |
| API Keys y pagos | Todo | — | — |
| Catálogos | Ver y editar | Ver | Ver |
| Logs DGII | Todos | Su empresa | Su empresa |
| Comprobantes y webhooks | ❌ 401 | ❌ 401 | ❌ 401 |

Oculta lo que el rol no puede usar; el servidor lo rechaza igualmente.

**Comprobantes:** según lo acordado, la web debería poder verlos, pero **hoy no puede**. No pongas una API Key en el navegador para saltarlo.

Probado: `GET comprobantes/` con el login de la web responde `401` `{"detail": "Las credenciales de autenticación no se proveyeron."}`.

### 2.1 Sesión y perfil

#### Iniciar sesión

`POST auth/login/` · **Público**

```js
const data = await publico('auth/login/', { method: 'POST', body: {"email": "super@derejfact.example", "password": "<clave>"} });
```

Respuesta `200`:

```json
{"refresh": "<jwt_refresh>", "access": "<jwt_access>"}
```

#### Renovar el token

`POST auth/token/refresh/` · **Público**

```js
const data = await publico('auth/token/refresh/', { method: 'POST', body: {"refresh": "<jwt_refresh>"} });
```

Respuesta `200`:

```json
{"access": "<jwt_access>"}
```

#### Pedir recuperación de contraseña

`POST auth/recover-password/` · **Público**

Responde igual exista o no la cuenta.

```js
const data = await publico('auth/recover-password/', { method: 'POST', body: {"email": "admin@demo.example"} });
```

Respuesta `200`:

```json
{
  "mensaje": "Si el correo está registrado en el sistema, recibirás instrucciones para restablecer tu contraseña."
}
```

#### Cambiar la contraseña con el enlace

`POST auth/reset-password/` · **Público**

`uid` y `token` llegan en el enlace del correo. La web debe tener la página `/reset-password?uid=...&token=...`; su dirección base se configura en el backend con `FRONTEND_URL` (por defecto `http://localhost:3000`).

```js
const data = await publico('auth/reset-password/', { method: 'POST', body: {"uid": "<uid del enlace>", "token": "<token del enlace>", "new_password": "<clave nueva>"} });
```

Respuesta `200`:

```json
{"mensaje": "Contraseña actualizada correctamente."}
```

#### Ver mi perfil

`GET usuarios/me/` · **Cualquier usuario**

```js
const data = await api('usuarios/me/');
```

Respuesta `200`:

```json
{
  "id": "ecb2fefb-2bd3-455d-9092-e15b79d7b7e2", "email": "admin@demo.example", "nombre": "Ana",
  "apellido": "Pérez", "rol": "ADMIN_EMPRESA", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
  "empresa_detalle": {"id": "20052075-5229-4bb2-a908-cd44a5449760", "razon_social": "Empresa Demo SRL", "rnc": "131793916"},
  "is_active": true, "creado_at": "2026-12-27T02:06:18.601719Z"
}
```

#### Editar mi perfil (PATCH)

`PATCH usuarios/me/` · **Cualquier usuario**

```js
const data = await api('usuarios/me/', { method: 'PATCH', body: {"nombre": "Ana María"} });
```

Respuesta `200`: el mismo objeto que en «Ver mi perfil».

#### Editar mi perfil (PUT)

`PUT usuarios/me/` · **Cualquier usuario**

```js
const data = await api('usuarios/me/', { method: 'PUT', body: {"nombre": "Ana", "apellido": "Pérez"} });
```

Respuesta `200`: el mismo objeto que en «Ver mi perfil».

#### Cambiar mi contraseña

`POST usuarios/me/change-password/` · **Cualquier usuario**

```js
const data = await api('usuarios/me/change-password/', { method: 'POST', body: {"password_actual": "<clave actual>", "password_nueva": "<clave nueva>"} });
```

Respuesta `200`:

```json
{"status": "Contraseña actualizada exitosamente"}
```

### 2.2 Empresas (tus clientes)

Son los dueños de los POS y ERP que contratan la API.

#### Crear

`POST empresas/` · **Superadmin**

**No devuelve el `id`**: pide la lista y búscala por `rnc`. `ambiente` es de solo lectura, `telefono` se ignora y `direccion` es obligatoria para crear comprobantes.

```js
const data = await api('empresas/', { method: 'POST', body: {
    "rnc": "131793916", "razon_social": "Empresa Demo SRL", "nombre_comercial": "Demo",
    "direccion": "Calle 1 #10, Santo Domingo", "correo": "admin@demo.example",
    "estado": "ACTIVA", "activa": true
  } });
```

Respuesta `201`:

```json
{
  "rnc": "131793916", "razon_social": "Empresa Demo SRL", "nombre_comercial": "Demo",
  "direccion": "Calle 1 #10, Santo Domingo", "correo": "admin@demo.example", "ambiente": "testecf",
  "estado": "ACTIVA", "activa": true
}
```

#### Listar

`GET empresas/` · **Superadmin y admin de empresa**

El admin de empresa solo ve la suya.

```js
const data = await api('empresas/');
```

Respuesta `200`:

```json
{
  "count": 1, "next": null, "previous": null,
  "results": [
    {
      "id": "20052075-5229-4bb2-a908-cd44a5449760", "rnc": "131793916",
      "razon_social": "Empresa Demo SRL", "nombre_comercial": "Demo", "ambiente": "testecf",
      "estado": "ACTIVA", "activa": true, "creado_at": "2026-12-27T02:06:17.997013Z"
    }
  ]
}
```

#### Ver una

`GET empresas/<id>/` · **Superadmin y admin de empresa**

```js
const data = await api(`empresas/${id}/`);
```

Respuesta `200`:

```json
{
  "id": "20052075-5229-4bb2-a908-cd44a5449760", "rnc": "131793916", "razon_social": "Empresa Demo SRL",
  "nombre_comercial": "Demo", "ambiente": "testecf", "estado": "ACTIVA", "activa": true,
  "certificado_hash": "", "certificado_vence_at": null, "certificado_vence_pronto": false,
  "deleted_at": null, "creado_at": "2026-12-27T02:06:17.997013Z",
  "actualizado_at": "2026-12-27T02:06:17.997024Z"
}
```

#### Editar (PATCH)

`PATCH empresas/<id>/` · **Superadmin**

```js
const data = await api(`empresas/${id}/`, { method: 'PATCH', body: {"nombre_comercial": "Demo POS"} });
```

Respuesta `200`: el mismo objeto que en «Crear».

#### Editar (PUT)

`PUT empresas/<id>/` · **Superadmin**

```js
const data = await api(`empresas/${id}/`, { method: 'PUT', body: {
    "rnc": "131793916", "razon_social": "Empresa Demo SRL", "nombre_comercial": "Demo POS",
    "direccion": "Calle 1 #10, Santo Domingo", "correo": "admin@demo.example",
    "estado": "ACTIVA", "activa": true
  } });
```

Respuesta `200`: el mismo objeto que en «Crear».

#### Desactivar

`DELETE empresas/<id>/` · **Superadmin**

No borra: desactiva.

```js
const res = await api(`empresas/${id}/`, { method: 'DELETE' });
```

Responde `204` sin contenido.

#### Ver la suscripción activa

`GET empresas/<id>/suscripcion/` · **Superadmin y admin de empresa**

```js
const data = await api(`empresas/${id}/suscripcion/`);
```

Respuesta `200`:

```json
{
  "id": "bebba9db-eb08-40ac-aa8f-86c334aa8b1a",
  "plan_detalle": {"nombre": "Plan Inicial", "limite_comprobantes": 1000, "ciclo_disponible": "AMBOS"},
  "ciclo": "MENSUAL", "estado": "ACTIVA", "fecha_inicio": "2026-12-27", "fecha_renovacion": "2027-01-26",
  "precio_pagado": "1500.00", "esta_activa": true, "creado_at": "2026-12-27T02:06:18.202198Z"
}
```

#### Ver el saldo de comprobantes

`GET empresas/<id>/comprobantes/` · **Superadmin y admin de empresa**

```js
const data = await api(`empresas/${id}/comprobantes/`);
```

Respuesta `200`:

```json
{
  "empresa_id": "20052075-5229-4bb2-a908-cd44a5449760", "empresa_rnc": "131793916",
  "total_paquetes_activos": 1,
  "paquetes": [
    {
      "id": "38076643-737f-408a-b065-1d0ca43cc38c", "total_comprobantes": 1000, "comprobantes_usados": 0,
      "comprobantes_restantes": 1000, "estado": "ACTIVO", "origen": "SUSCRIPCION",
      "fecha_vencimiento": "2027-01-26T23:59:59Z", "disponible": true,
      "fecha_compra": "2026-12-27T02:06:18.310912Z"
    }
  ]
}
```

### 2.3 Certificado digital

#### Cargar el certificado

`POST empresas/<id>/certificado/` · **Superadmin y admin de esa empresa**

Se envía como `multipart/form-data`: `archivo` (`.p12`, máximo 512 KB), `pin` y `alias` (opcional). La API Key del POS no puede (`403`). Un PIN incorrecto o un certificado vencido responden `400`. Una empresa en `PENDIENTE_CERTIFICADO` pasa a `ACTIVA`.

```js
const form = new FormData();
form.append('archivo', archivoInput.files[0]);
form.append('pin', pin);
form.append('alias', 'Firma 2026');
const data = await api(`empresas/${id}/certificado/`, { method: 'POST', body: form });
```

Respuesta `200`:

```json
{
  "id": "3e4b5e62-bca7-40ab-a3b1-97e9fe9e59bb", "alias": "Firma 2026", "vigencia_desde": "2026-12-26",
  "vigencia_hasta": "2028-12-26", "activo": true, "certificado_hash": "ddaee3691419...",
  "certificado_vence_at": "2028-12-26", "estado": "ACTIVA"
}
```

### 2.4 Planes, suscripciones y paquetes

**Planes**

#### Crear un plan

`POST planes/` · **Superadmin**

```js
const data = await api('planes/', { method: 'POST', body: {
    "nombre": "Plan Inicial", "descripcion": "Prueba", "limite_comprobantes": 1000,
    "precio_mensual": "1500.00", "precio_anual": "15000.00", "ciclo_disponible": "AMBOS",
    "dias_gracia": 5, "tipos_ecf_permitidos": [31, 32, 33, 34, 41], "activo": true, "orden": 1
  } });
```

Respuesta `201`:

```json
{
  "id": "346c7654-3ccb-45df-8e3f-d8f449465312", "nombre": "Plan Inicial", "descripcion": "Prueba",
  "limite_comprobantes": 1000, "precio_mensual": "1500.00", "precio_anual": "15000.00",
  "ciclo_disponible": "AMBOS", "dias_gracia": 5, "tipos_ecf_permitidos": [31, 32, 33, 34, 41],
  "activo": true, "orden": 1, "creado_at": "2026-12-27T02:06:18.103624Z",
  "actualizado_at": "2026-12-27T02:06:18.103635Z"
}
```

#### Listar planes

`GET planes/` · **Superadmin y admin de empresa**

```js
const data = await api('planes/');
```

Respuesta `200`: lista paginada (`count`, `next`, `previous`, `results`) con objetos como el de «Crear un plan». En la prueba, `count` fue 1.

#### Ver un plan

`GET planes/<id>/` · **Superadmin y admin de empresa**

```js
const data = await api(`planes/${id}/`);
```

Respuesta `200`: el mismo objeto que en «Crear un plan».

#### Editar un plan (PATCH)

`PATCH planes/<id>/` · **Superadmin**

```js
const data = await api(`planes/${id}/`, { method: 'PATCH', body: {"dias_gracia": 7} });
```

Respuesta `200`: el mismo objeto que en «Crear un plan».

#### Editar un plan (PUT)

`PUT planes/<id>/` · **Superadmin**

```js
const data = await api(`planes/${id}/`, { method: 'PUT', body: {
    "nombre": "Plan Inicial", "descripcion": "Prueba", "limite_comprobantes": 1000,
    "precio_mensual": "1500.00", "precio_anual": "15000.00", "ciclo_disponible": "AMBOS",
    "dias_gracia": 5, "tipos_ecf_permitidos": [31, 32, 33, 34, 41], "activo": true, "orden": 1
  } });
```

Respuesta `200`: el mismo objeto que en «Crear un plan».

#### Borrar un plan

`DELETE planes/<id>/` · **Superadmin**

Si está en uso responde `500`. Mejor desactivar (`activo`) o cambiar `estado`.

```js
const res = await api(`planes/${id}/`, { method: 'DELETE' });
```

Responde `204` sin contenido.

**Suscripciones**

#### Crear una suscripción

`POST suscripciones/` · **Superadmin**

`fecha_corte` es opcional.

```js
const data = await api('suscripciones/', { method: 'POST', body: {
    "empresa": "<empresa_id>", "plan": "<plan_id>", "ciclo": "MENSUAL", "estado": "ACTIVA",
    "fecha_inicio": "2026-12-27", "fecha_renovacion": "2027-01-26", "precio_pagado": "1500.00"
  } });
```

Respuesta `201`:

```json
{
  "id": "bebba9db-eb08-40ac-aa8f-86c334aa8b1a", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
  "plan": "346c7654-3ccb-45df-8e3f-d8f449465312", "ciclo": "MENSUAL", "estado": "ACTIVA",
  "fecha_inicio": "2026-12-27", "fecha_renovacion": "2027-01-26", "fecha_corte": null,
  "precio_pagado": "1500.00", "dias_gracia": 5, "esta_activa": true,
  "creado_at": "2026-12-27T02:06:18.202198Z", "actualizado_at": "2026-12-27T02:06:18.202206Z"
}
```

#### Listar suscripciones

`GET suscripciones/` · **Superadmin y admin de empresa**

```js
const data = await api('suscripciones/');
```

Respuesta `200`: lista paginada (`count`, `next`, `previous`, `results`) con objetos como el de «Crear una suscripción». En la prueba, `count` fue 1.

#### Ver una suscripción

`GET suscripciones/<id>/` · **Superadmin y admin de empresa**

```js
const data = await api(`suscripciones/${id}/`);
```

Respuesta `200`: el mismo objeto que en «Crear una suscripción».

#### Editar una suscripción (PATCH)

`PATCH suscripciones/<id>/` · **Superadmin**

```js
const data = await api(`suscripciones/${id}/`, { method: 'PATCH', body: {"estado": "ACTIVA"} });
```

Respuesta `200`: el mismo objeto que en «Crear una suscripción».

#### Editar una suscripción (PUT)

`PUT suscripciones/<id>/` · **Superadmin**

```js
const data = await api(`suscripciones/${id}/`, { method: 'PUT', body: {
    "empresa": "<empresa_id>", "plan": "<plan_id>", "ciclo": "MENSUAL", "estado": "ACTIVA",
    "fecha_inicio": "2026-12-27", "fecha_renovacion": "2027-01-26", "precio_pagado": "1500.00"
  } });
```

Respuesta `200`: el mismo objeto que en «Crear una suscripción».

#### Borrar una suscripción

`DELETE suscripciones/<id>/` · **Superadmin**

Si está en uso responde `500`. Mejor desactivar (`activo`) o cambiar `estado`.

```js
const data = await api(`suscripciones/${id}/`, { method: 'DELETE' });
```

Responde `500` con una página HTML de error, no con JSON.

**Paquetes de comprobantes**

#### Crear un paquete

`POST paquetes/` · **Superadmin**

`estado` y `comprobantes_usados` los controla el sistema. El vencimiento no puede pasar del ciclo de la suscripción (o de su `fecha_corte`).

```js
const data = await api('paquetes/', { method: 'POST', body: {
    "empresa": "<empresa_id>", "suscripcion": "<suscripcion_id>", "plan": "<plan_id>",
    "total_comprobantes": 1000, "origen": "SUSCRIPCION",
    "fecha_vencimiento": "2027-01-26T23:59:59Z"
  } });
```

Respuesta `201`:

```json
{
  "id": "38076643-737f-408a-b065-1d0ca43cc38c", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
  "suscripcion": "bebba9db-eb08-40ac-aa8f-86c334aa8b1a", "plan": "346c7654-3ccb-45df-8e3f-d8f449465312",
  "total_comprobantes": 1000, "comprobantes_usados": 0, "comprobantes_restantes": 1000,
  "estado": "ACTIVO", "origen": "SUSCRIPCION", "fecha_compra": "2026-12-27T02:06:18.310912Z",
  "fecha_vencimiento": "2027-01-26T23:59:59Z", "creado_at": "2026-12-27T02:06:18.310928Z"
}
```

#### Listar paquetes de comprobantes

`GET paquetes/` · **Superadmin y admin de empresa**

```js
const data = await api('paquetes/');
```

Respuesta `200`: lista paginada (`count`, `next`, `previous`, `results`) con objetos como el de «Crear un paquete». En la prueba, `count` fue 1.

#### Ver un paquete

`GET paquetes/<id>/` · **Superadmin y admin de empresa**

```js
const data = await api(`paquetes/${id}/`);
```

Respuesta `200`: el mismo objeto que en «Crear un paquete».

#### Editar un paquete (PATCH)

`PATCH paquetes/<id>/` · **Superadmin**

```js
const data = await api(`paquetes/${id}/`, { method: 'PATCH', body: {"total_comprobantes": 1000} });
```

Respuesta `200`: el mismo objeto que en «Crear un paquete».

#### Editar un paquete (PUT)

`PUT paquetes/<id>/` · **Superadmin**

```js
const data = await api(`paquetes/${id}/`, { method: 'PUT', body: {
    "empresa": "<empresa_id>", "suscripcion": "<suscripcion_id>", "plan": "<plan_id>",
    "total_comprobantes": 1000, "origen": "SUSCRIPCION",
    "fecha_vencimiento": "2027-01-26T23:59:59Z"
  } });
```

Respuesta `200`: el mismo objeto que en «Crear un paquete».

#### Borrar un paquete

`DELETE paquetes/<id>/` · **Superadmin**

Si está en uso responde `500`. Mejor desactivar (`activo`) o cambiar `estado`.

```js
const data = await api(`paquetes/${id}/`, { method: 'DELETE' });
```

Responde `500` con una página HTML de error, no con JSON.

### 2.5 Usuarios

#### Crear

`POST usuarios/` · **Superadmin**

Un `SUPERADMIN` no lleva empresa; los demás roles sí.

```js
const data = await api('usuarios/', { method: 'POST', body: {
    "email": "admin@demo.example", "nombre": "Ana", "apellido": "Pérez", "rol": "ADMIN_EMPRESA",
    "empresa": "<empresa_id>", "password": "<clave>", "is_active": true
  } });
```

Respuesta `201`:

```json
{
  "id": "ecb2fefb-2bd3-455d-9092-e15b79d7b7e2", "email": "admin@demo.example", "nombre": "Ana",
  "apellido": "Pérez", "rol": "ADMIN_EMPRESA", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
  "empresa_detalle": {"id": "20052075-5229-4bb2-a908-cd44a5449760", "razon_social": "Empresa Demo SRL", "rnc": "131793916"},
  "is_active": true, "creado_at": "2026-12-27T02:06:18.601719Z", "intentos_fallidos": 0,
  "bloqueado_hasta": null, "ultimo_login_ip": null
}
```

#### Listar

`GET usuarios/` · **Superadmin y admin de empresa**

El admin de empresa ve los de su empresa.

```js
const data = await api('usuarios/');
```

Respuesta `200`: lista paginada (`count`, `next`, `previous`, `results`) con objetos como el de «Ver mi perfil». En la prueba, `count` fue 1.

#### Ver uno

`GET usuarios/<id>/` · **Superadmin y admin de empresa**

```js
const data = await api(`usuarios/${id}/`);
```

Respuesta `200`: el mismo objeto que en «Ver mi perfil».

#### Editar (PATCH)

`PATCH usuarios/<id>/` · **Superadmin y admin de empresa**

```js
const data = await api(`usuarios/${id}/`, { method: 'PATCH', body: {"apellido": "Pérez Díaz"} });
```

Respuesta `200`: el mismo objeto que en «Ver mi perfil».

#### Editar (PUT)

`PUT usuarios/<id>/` · **Superadmin y admin de empresa**

```js
const data = await api(`usuarios/${id}/`, { method: 'PUT', body: {
    "email": "admin@demo.example", "nombre": "Ana", "apellido": "Pérez", "rol": "ADMIN_EMPRESA",
    "empresa": "<empresa_id>"
  } });
```

Respuesta `200`: el mismo objeto que en «Ver mi perfil».

#### Desactivar

`DELETE usuarios/<id>/` · **Superadmin**

No borra: desactiva.

```js
const res = await api(`usuarios/${id}/`, { method: 'DELETE' });
```

Responde `204` sin contenido.

### 2.6 API Keys (credenciales del POS)

Solo superadmin. El `token` se muestra una sola vez: ofrece copiarlo en ese momento.

#### Crear

`POST api-keys/` · **Superadmin**

```js
const data = await api('api-keys/', { method: 'POST', body: {
    "empresa": "<empresa_id>", "nombre": "POS Sucursal Norte",
    "scopes": [
      "comprobantes:crear", "comprobantes:consultar", "comprobantes:modificar", "comprobantes:emitir",
      "comprobantes:reintentar", "comprobantes:consultar-dgii", "secuenciales:consultar",
      "empresa:onboarding", "webhooks:consultar", "webhooks:gestionar"
    ],
    "allowed_ips": [], "rate_limit_cantidad": 1000, "rate_limit_ventana": "HOUR",
    "expira_at": null, "activa": true
  } });
```

Respuesta `201`:

```json
{
  "id": "d79e8dc1-900d-4f2c-9a15-08e603200ce2", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
  "empresa_detalle": {"id": "20052075-5229-4bb2-a908-cd44a5449760", "razon_social": "Empresa Demo SRL", "rnc": "131793916"},
  "nombre": "POS Sucursal Norte", "prefix": "131793916",
  "scopes": [
    "comprobantes:crear", "comprobantes:consultar", "comprobantes:modificar", "comprobantes:emitir",
    "comprobantes:reintentar", "comprobantes:consultar-dgii", "secuenciales:consultar",
    "empresa:onboarding", "webhooks:consultar", "webhooks:gestionar"
  ],
  "allowed_ips": [], "rate_limit_cantidad": 1000, "rate_limit_ventana": "HOUR", "activa": true,
  "expira_at": null, "revocado_at": null, "revocado_por": null, "revocado_motivo": "",
  "ultimo_uso_at": null, "ultimo_uso_ip": null, "creado_at": "2026-12-27T02:06:20.928133Z",
  "actualizado_at": "2026-12-27T02:06:20.928149Z", "token": "131793916_<se muestra una sola vez>"
}
```

#### Listar

`GET api-keys/` · **Superadmin**

Filtros: `?empresa=`, `activa=true|false`, `expirada=true|false`, `prefix=`, `nombre=`.

```js
const data = await api('api-keys/');
```

Respuesta `200`:

```json
{
  "count": 1, "next": null, "previous": null,
  "results": [
    {
      "id": "d79e8dc1-900d-4f2c-9a15-08e603200ce2", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
      "empresa_detalle": {
        "id": "20052075-5229-4bb2-a908-cd44a5449760", "razon_social": "Empresa Demo SRL",
        "rnc": "131793916"
      },
      "nombre": "POS Sucursal Norte", "prefix": "131793916",
      "scopes": [
        "comprobantes:crear", "comprobantes:consultar", "comprobantes:modificar", "comprobantes:emitir",
        "comprobantes:reintentar", "comprobantes:consultar-dgii", "secuenciales:consultar",
        "empresa:onboarding", "webhooks:consultar", "webhooks:gestionar"
      ],
      "allowed_ips": [], "rate_limit_cantidad": 1000, "rate_limit_ventana": "HOUR", "activa": true,
      "expira_at": null, "revocado_at": null, "revocado_por": null, "revocado_motivo": "",
      "ultimo_uso_at": null, "ultimo_uso_ip": null, "creado_at": "2026-12-27T02:06:20.928133Z",
      "actualizado_at": "2026-12-27T02:06:20.928149Z"
    }
  ]
}
```

#### Ver una

`GET api-keys/<id>/` · **Superadmin**

```js
const data = await api(`api-keys/${id}/`);
```

Respuesta `200`: el mismo objeto que en «Listar».

#### Editar (PATCH)

`PATCH api-keys/<id>/` · **Superadmin**

```js
const data = await api(`api-keys/${id}/`, { method: 'PATCH', body: {"nombre": "POS Norte"} });
```

Respuesta `200`:

```json
{
  "empresa": "20052075-5229-4bb2-a908-cd44a5449760", "nombre": "POS Norte",
  "scopes": [
    "comprobantes:crear", "comprobantes:consultar", "comprobantes:modificar", "comprobantes:emitir",
    "comprobantes:reintentar", "comprobantes:consultar-dgii", "secuenciales:consultar",
    "empresa:onboarding", "webhooks:consultar", "webhooks:gestionar"
  ],
  "allowed_ips": [], "rate_limit_cantidad": 1000, "rate_limit_ventana": "HOUR", "expira_at": null,
  "activa": true
}
```

#### Editar (PUT)

`PUT api-keys/<id>/` · **Superadmin**

```js
const data = await api(`api-keys/${id}/`, { method: 'PUT', body: {
    "empresa": "<empresa_id>", "nombre": "POS Sucursal Norte",
    "scopes": [
      "comprobantes:crear", "comprobantes:consultar", "comprobantes:modificar", "comprobantes:emitir",
      "comprobantes:reintentar", "comprobantes:consultar-dgii", "secuenciales:consultar",
      "empresa:onboarding", "webhooks:consultar", "webhooks:gestionar"
    ],
    "allowed_ips": [], "rate_limit_cantidad": 1000, "rate_limit_ventana": "HOUR",
    "expira_at": null, "activa": true
  } });
```

Respuesta `200`: el mismo objeto que en «Editar (PATCH)».

#### Rotar (token nuevo)

`POST api-keys/<id>/rotar/` · **Superadmin**

```js
const data = await api(`api-keys/${id}/rotar/`, { method: 'POST', body: {"nombre": "Temporal 2"} });
```

Respuesta `201`:

```json
{
  "id": "3f27ef64-3291-45ca-b91e-8b0337f35ea1", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
  "empresa_detalle": {"id": "20052075-5229-4bb2-a908-cd44a5449760", "razon_social": "Empresa Demo SRL", "rnc": "131793916"},
  "nombre": "Temporal 2", "prefix": "131793916",
  "scopes": [
    "comprobantes:crear", "comprobantes:consultar", "comprobantes:modificar", "comprobantes:emitir",
    "comprobantes:reintentar", "comprobantes:consultar-dgii", "secuenciales:consultar",
    "empresa:onboarding", "webhooks:consultar", "webhooks:gestionar"
  ],
  "allowed_ips": [], "rate_limit_cantidad": 1000, "rate_limit_ventana": "HOUR", "activa": true,
  "expira_at": null, "revocado_at": null, "revocado_por": null, "revocado_motivo": "",
  "ultimo_uso_at": null, "ultimo_uso_ip": null, "creado_at": "2026-12-27T02:06:21.104674Z",
  "actualizado_at": "2026-12-27T02:06:21.104684Z", "token": "131793916_<se muestra una sola vez>",
  "key_revocada_id": "fb9cab34-3ef9-4e5d-9433-272e5535b355"
}
```

#### Revocar

`POST api-keys/<id>/revocar/` · **Superadmin**

```js
const data = await api(`api-keys/${id}/revocar/`, { method: 'POST', body: {"motivo": "Equipo perdido"} });
```

Respuesta `200`: el mismo objeto que en «Listar».

#### Borrar

`DELETE api-keys/<id>/` · **Superadmin**

Revoca la clave.

```js
const res = await api(`api-keys/${id}/`, { method: 'DELETE' });
```

Responde `204` sin contenido.

### 2.7 Secuencias e-NCF

Registrarlas es tarea del POS (1.3). Hoy el admin de empresa y el superadmin también pueden desde la web, pero según lo acordado la web no debe hacerlo.

#### Listar

`GET secuenciales/` · **Superadmin y admin de empresa**

```js
const data = await api('secuenciales/');
```

Respuesta `200`: lista paginada (`count`, `next`, `previous`, `results`) con objetos como el de «Listar las secuencias». En la prueba, `count` fue 3.

#### Ver una

`GET secuenciales/<id>/` · **Superadmin y admin de empresa**

```js
const data = await api(`secuenciales/${id}/`);
```

Respuesta `200`: el mismo objeto que en «Listar las secuencias».

#### Ver el próximo e-NCF

`GET secuenciales/<id>/preview/` · **Superadmin y admin de empresa**

```js
const data = await api(`secuenciales/${id}/preview/`);
```

Respuesta `200`:

```json
{"proximo_encf": "E310000000001"}
```

#### Bloquear

`POST secuenciales/<id>/bloquear/` · **Superadmin y admin de empresa**

```js
const data = await api(`secuenciales/${id}/bloquear/`, { method: 'POST', body: {"motivo": "Revisión"} });
```

Respuesta `200`: el mismo objeto que en «Listar las secuencias».

#### Desbloquear

`POST secuenciales/<id>/desbloquear/` · **Superadmin y admin de empresa**

```js
const data = await api(`secuenciales/${id}/desbloquear/`, { method: 'POST' });
```

Respuesta `200`: el mismo objeto que en «Listar las secuencias».

**Rutas que hoy existen pero la web no debe usar para registrar rangos:**

#### Registrar rangos (igual que el POS)

`POST secuencias/` · **Superadmin y admin de empresa**

```js
const data = await api('secuencias/', { method: 'POST', body: {"secuencias": [{"desde": "E340000000001", "hasta": "E340000000050"}]} });
```

Respuesta `201`:

```json
{
  "empresa": "Empresa Demo SRL", "rnc": "131793916", "total_asignado": 50, "idempotente": false,
  "secuencias": [
    {
      "tipo_ecf": 34, "desde": "E340000000001", "hasta": "E340000000050", "volumen": 50, "creado": true,
      "idempotente": false
    }
  ]
}
```

#### Crear una secuencia

`POST secuenciales/` · **Superadmin y admin de empresa**

```js
const data = await api('secuenciales/', { method: 'POST', body: {"empresa": "<empresa_id>", "tipo_ecf": 44, "minimo_asignado": 1, "maximo_asignado": 100} });
```

Respuesta `201`: el mismo objeto que en «Listar las secuencias».

#### Editar (PATCH)

`PATCH secuenciales/<id>/` · **Superadmin y admin de empresa**

`empresa`, `tipo_ecf`, `minimo_asignado` y `maximo_asignado` no se pueden cambiar.

```js
const data = await api(`secuenciales/${id}/`, { method: 'PATCH', body: {"bloqueado": false} });
```

Respuesta `200`: el mismo objeto que en «Listar las secuencias».

#### Editar (PUT)

`PUT secuenciales/<id>/` · **Superadmin y admin de empresa**

```js
const data = await api(`secuenciales/${id}/`, { method: 'PUT', body: {"empresa": "<empresa_id>", "tipo_ecf": 44, "minimo_asignado": 1, "maximo_asignado": 100} });
```

Respuesta `200`: el mismo objeto que en «Listar las secuencias».

#### Borrar

`DELETE secuenciales/<id>/` · **Superadmin y admin de empresa**

```js
const res = await api(`secuenciales/${id}/`, { method: 'DELETE' });
```

Responde `204` sin contenido.

### 2.8 Compradores

`clientes/` guarda las personas o negocios a quienes **cada empresa le factura**. No son tus clientes (esos son `empresas/`). Cada empresa ve solo los suyos, y **hoy el superadmin no ve ninguno** ni puede crearlos.

#### Crear

`POST clientes/` · **Admin de empresa y usuario**

`rnc_cedula` son 9 u 11 dígitos, sin guiones, único por empresa.

```js
const data = await api('clientes/', { method: 'POST', body: {
    "rnc_cedula": "101000002", "razon_social": "Cliente SRL", "email": "compras@cliente.example",
    "telefono": "8095551234", "direccion": "Calle 2"
  } });
```

Respuesta `201`:

```json
{
  "id": "2fa1afb4-bd28-463e-a464-a1b2b158e924", "rnc_cedula": "101000002", "razon_social": "Cliente SRL",
  "direccion": "Calle 2", "email": "compras@cliente.example", "telefono": "8095551234",
  "creado_at": "2026-12-27T02:06:21.652581Z", "actualizado_at": "2026-12-27T02:06:21.652592Z"
}
```

#### Listar

`GET clientes/` · **Admin de empresa y usuario**

```js
const data = await api('clientes/');
```

Respuesta `200`: lista paginada (`count`, `next`, `previous`, `results`) con objetos como el de «Crear». En la prueba, `count` fue 1.

#### Ver uno (por RNC o cédula)

`GET clientes/101000002/` · **Admin de empresa y usuario**

```js
const data = await api('clientes/101000002/');
```

Respuesta `200`: el mismo objeto que en «Crear».

#### Editar (PATCH)

`PATCH clientes/101000002/` · **Admin de empresa y usuario**

```js
const data = await api('clientes/101000002/', { method: 'PATCH', body: {"telefono": "8095550000"} });
```

Respuesta `200`: el mismo objeto que en «Crear».

#### Editar (PUT)

`PUT clientes/101000002/` · **Admin de empresa y usuario**

```js
const data = await api('clientes/101000002/', { method: 'PUT', body: {
    "rnc_cedula": "101000002", "razon_social": "Cliente SRL", "email": "compras@cliente.example",
    "telefono": "8095551234", "direccion": "Calle 2"
  } });
```

Respuesta `200`: el mismo objeto que en «Crear».

#### Borrar

`DELETE clientes/101000003/` · **Admin de empresa**

El usuario común no pudo borrar en la prueba.

```js
const res = await api('clientes/101000003/', { method: 'DELETE' });
```

Responde `204` sin contenido.

#### Crear uno repetido (fallo conocido)

`POST clientes/` · **Admin de empresa y usuario**

```js
const data = await api('clientes/', { method: 'POST', body: {
    "rnc_cedula": "101000002", "razon_social": "Cliente SRL", "email": "compras@cliente.example",
    "telefono": "8095551234", "direccion": "Calle 2"
  } });
```

Responde `500` con una página HTML de error, no con JSON.

Así responde hoy al superadmin:

Respuesta `200`:

```json
{"count": 0, "next": null, "previous": null, "results": []}
```

### 2.9 Logs de la DGII

Aquí se ve por qué la DGII rechazó un comprobante (`codigo_dgii`, `mensaje_dgii`, `respuesta_raw`). Filtros: `comprobante_id`, `estado`, `tipo_operacion`, `fecha_desde`, `fecha_hasta`, y `empresa_id` para el superadmin.

#### Listar

`GET dgii/logs/?comprobante_id=<id>` · **Cualquier usuario** (lo de su empresa)

```js
const data = await api(`dgii/logs/?comprobante_id=${id}`);
```

Respuesta `200` (lista recortada a un elemento):

```json
{
  "count": 2, "next": null, "previous": null,
  "results": [
    {
      "id": "f0b5d1f0-1b83-4c9e-b3de-c149b9ea1dc4", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
      "empresa_rnc": "131793916", "comprobante": "e10b8647-b957-4b9c-98da-1882e4c17683",
      "comprobante_encf": "E310000000001", "ambiente": "simulado", "tipo_operacion": "ENVIO_ECF",
      "tipo_operacion_display": "Envío de e-CF", "endpoint": "/recepcion/api/facturaselectronicas",
      "http_status": null, "estado_respuesta": "", "codigo_dgii": "SIM-C7708007759A", "mensaje_dgii": "",
      "respuesta_raw": null, "exitoso": false, "codigo_error": "", "mensaje": "", "duracion_ms": null,
      "celery_task_id": "", "creado_at": "2026-12-27T02:06:22.397208Z"
    }
  ]
}
```

#### Ver uno

`GET dgii/logs/<id>/` · **Cualquier usuario** (lo de su empresa)

```js
const data = await api(`dgii/logs/${id}/`);
```

Respuesta `200`: el mismo objeto que en «Listar».

### 2.10 Catálogos DGII

Cualquier usuario los lee; solo el superadmin los cambia. Se buscan por código, no por `id`. La API Key del POS no puede leerlos.

Las seis rutas funcionan igual. Con `provincias/` como ejemplo:

#### Listar

`GET provincias/` · **Cualquier usuario**

```js
const data = await api('provincias/');
```

Respuesta `200` (lista recortada a un elemento):

```json
{
  "count": 32, "next": null, "previous": null,
  "results": [{"codigo": "010000", "nombre": "DISTRITO NACIONAL"}]
}
```

#### Ver una

`GET provincias/010000/` · **Cualquier usuario**

```js
const data = await api('provincias/010000/');
```

Respuesta `200`:

```json
{"codigo": "010000", "nombre": "DISTRITO NACIONAL"}
```

#### Crear

`POST provincias/` · **Superadmin**

```js
const data = await api('provincias/', { method: 'POST', body: {"codigo": "999999", "nombre": "PRUEBA"} });
```

Respuesta `201`:

```json
{"codigo": "999999", "nombre": "PRUEBA"}
```

#### Editar (PATCH)

`PATCH provincias/999999/` · **Superadmin**

```js
const data = await api('provincias/999999/', { method: 'PATCH', body: {"nombre": "PRUEBA 2"} });
```

Respuesta `200`:

```json
{"codigo": "999999", "nombre": "PRUEBA 2"}
```

#### Editar (PUT)

`PUT provincias/999999/` · **Superadmin**

```js
const data = await api('provincias/999999/', { method: 'PUT', body: {"codigo": "999999", "nombre": "PRUEBA 2"} });
```

Respuesta `200`:

```json
{"codigo": "999999", "nombre": "PRUEBA 2"}
```

#### Borrar

`DELETE provincias/999999/` · **Superadmin**

```js
const res = await api('provincias/999999/', { method: 'DELETE' });
```

Responde `204` sin contenido.

Las otras cinco usan las mismas llamadas (`GET` y `POST` sobre la lista; `GET`, `PATCH`, `PUT` y `DELETE` sobre `<ruta>/<código>/`) y responden con los mismos códigos (`200`, `201`, `204`). Cambian los campos:

**`municipios/`** · se busca por `codigo` · 128 registros en la carga oficial

```js
const lista = await api('municipios/');
const nuevo = await api('municipios/', { method: 'POST', body: {"codigo": "999998", "nombre": "MUNICIPIO PRUEBA", "provincia": "010000"} });  // superadmin
```

Cada elemento devuelve:

```json
{
  "codigo": "010100", "provincia": "010000", "provincia_nombre": "DISTRITO NACIONAL",
  "nombre": "SANTO DOMINGO DE GUZMÁN (D. M.)"
}
```

**`unidades-medida/`** · se busca por `codigo` · 62 registros en la carga oficial

```js
const lista = await api('unidades-medida/');
const nuevo = await api('unidades-medida/', { method: 'POST', body: {"codigo": 99, "abreviatura": "PRB", "nombre": "Prueba"} });  // superadmin
```

Cada elemento devuelve:

```json
{"codigo": 1, "abreviatura": "BARR", "nombre": "Barril"}
```

**`monedas/`** · se busca por `codigo_iso` · 17 registros en la carga oficial

```js
const lista = await api('monedas/');
const nuevo = await api('monedas/', { method: 'POST', body: {"codigo_iso": "XTS", "nombre": "Moneda de prueba"} });  // superadmin
```

Cada elemento devuelve:

```json
{"codigo_iso": "BRL", "nombre": "REAL BRASILEÑO"}
```

**`impuestos-adicionales/`** · se busca por `codigo` · 39 registros en la carga oficial

```js
const lista = await api('impuestos-adicionales/');
const nuevo = await api('impuestos-adicionales/', { method: 'POST', body: {"codigo": "999", "nombre": "Impuesto prueba", "descripcion": "Prueba", "tipo": "PORCENTUAL", "tasa": "1.00"} });  // superadmin
```

Cada elemento devuelve:

```json
{
  "codigo": "001", "nombre": "Propina Legal", "descripcion": "Propina Legal", "tipo": "PORCENTUAL",
  "tasa": "10.00"
}
```

**`formas-pago/`** · se busca por `codigo` · 11 registros en la carga oficial

```js
const lista = await api('formas-pago/');
const nuevo = await api('formas-pago/', { method: 'POST', body: {"codigo": 99, "nombre": "Prueba"} });  // superadmin
```

Cada elemento devuelve:

```json
{"codigo": 1, "nombre": "Efectivo"}
```

`municipios/` admite el filtro `?provincia=<codigo>`.

### 2.11 Pagos de la suscripción

Solo superadmin. El cliente todavía no puede ver sus pagos.

#### Crear un pago

`POST pagos/` · **Superadmin**

**No envíes `monto`** (responde `400`): lo calcula el servidor. `tipo_pago`: `RENOVACION` (por defecto) o `ADICIONAL` (compra un paquete sin cambiar fechas). Opcionales: `moneda`, `metodo_pago` (`EFECTIVO`, `TRANSFERENCIA`, `DEPOSITO`, `CHEQUE`, `OTRO`), `referencia`, `observaciones`. Solo una renovación pendiente por empresa.

```js
const data = await api('pagos/', { method: 'POST', body: {
    "empresa": "<empresa_id>", "suscripcion": "<suscripcion_id>", "plan": "<plan_id>",
    "tipo_pago": "RENOVACION"
  } });
```

Respuesta `201`:

```json
{
  "id": "e22f6fe5-eb81-4081-b4ee-7a9441dc919b", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
  "empresa_nombre": "Empresa Demo SRL", "suscripcion": "bebba9db-eb08-40ac-aa8f-86c334aa8b1a",
  "plan": "346c7654-3ccb-45df-8e3f-d8f449465312", "plan_nombre": "Plan Inicial", "monto": "1500.00",
  "moneda": "DOP", "tipo_pago": "RENOVACION", "metodo_pago": "", "referencia": "", "observaciones": "",
  "estado": "PENDIENTE", "creado_at": "2026-12-27T02:06:30.837042Z"
}
```

#### Listar

`GET pagos/` · **Superadmin**

Por defecto solo pendientes; otros con `?estado=CONFIRMADO` o `RECHAZADO`.

```js
const data = await api('pagos/');
```

Respuesta `200`:

```json
{
  "count": 1, "next": null, "previous": null,
  "results": [
    {
      "id": "e22f6fe5-eb81-4081-b4ee-7a9441dc919b", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
      "empresa_nombre": "Empresa Demo SRL", "suscripcion": "bebba9db-eb08-40ac-aa8f-86c334aa8b1a",
      "plan": "346c7654-3ccb-45df-8e3f-d8f449465312", "plan_nombre": "Plan Inicial", "monto": "1500.00",
      "moneda": "DOP", "metodo_pago": "", "referencia": "", "fecha_pago": "2026-12-27T02:06:30.837012Z",
      "observaciones": "", "estado": "PENDIENTE", "confirmado_por": null, "fecha_confirmacion": null,
      "creado_at": "2026-12-27T02:06:30.837042Z", "actualizado_at": "2026-12-27T02:06:30.837045Z"
    }
  ]
}
```

#### Ver uno

`GET pagos/<id>/` · **Superadmin**

```js
const data = await api(`pagos/${id}/`);
```

Respuesta `200`:

```json
{
  "id": "e22f6fe5-eb81-4081-b4ee-7a9441dc919b", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
  "empresa_nombre": "Empresa Demo SRL", "empresa_rnc": "131793916",
  "suscripcion": "bebba9db-eb08-40ac-aa8f-86c334aa8b1a", "plan": "346c7654-3ccb-45df-8e3f-d8f449465312",
  "plan_nombre": "Plan Inicial", "monto": "1500.00", "moneda": "DOP", "metodo_pago": "",
  "referencia": "", "fecha_pago": "2026-12-27T02:06:30.837012Z", "observaciones": "",
  "estado": "PENDIENTE", "confirmado_por": null, "fecha_confirmacion": null, "rechazado_por": null,
  "fecha_rechazo": null, "creado_at": "2026-12-27T02:06:30.837042Z",
  "actualizado_at": "2026-12-27T02:06:30.837045Z"
}
```

#### Confirmar

`PATCH pagos/<id>/actualizar_confirmacion/` · **Superadmin**

`referencia` es obligatoria si el método no es `EFECTIVO`. Confirmar una renovación activa el período que empieza en la `fecha_renovacion` actual.

```js
const data = await api(`pagos/${id}/actualizar_confirmacion/`, { method: 'PATCH', body: {"metodo_pago": "TRANSFERENCIA", "referencia": "TRF-12345"} });
```

Respuesta `200`:

```json
{
  "pago": {
    "id": "e22f6fe5-eb81-4081-b4ee-7a9441dc919b", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
    "empresa_nombre": "Empresa Demo SRL", "empresa_rnc": "131793916",
    "suscripcion": "bebba9db-eb08-40ac-aa8f-86c334aa8b1a",
    "plan": "346c7654-3ccb-45df-8e3f-d8f449465312", "plan_nombre": "Plan Inicial", "monto": "1500.00",
    "moneda": "DOP", "metodo_pago": "TRANSFERENCIA", "referencia": "TRF-12345",
    "fecha_pago": "2026-12-27T02:06:30.837012Z", "observaciones": "", "estado": "CONFIRMADO",
    "confirmado_por": "5c84df6a-01a3-48f9-9c55-75d049249d13",
    "confirmado_por_username": "super@derejfact.example",
    "fecha_confirmacion": "2026-12-27T02:06:30.920821Z", "rechazado_por": null, "fecha_rechazo": null,
    "creado_at": "2026-12-27T02:06:30.837042Z", "actualizado_at": "2026-12-27T02:06:30.921953Z"
  },
  "suscripcion": {
    "id": "bebba9db-eb08-40ac-aa8f-86c334aa8b1a", "estado": "ACTIVA", "fecha_inicio": "2027-01-26",
    "fecha_renovacion": "2027-02-26"
  },
  "paquete": {"id": "6d878e5d-514c-4860-8f76-62534a43e53f", "total_comprobantes": 1000, "estado": "ACTIVO"},
  "historial": {
    "id": "f9aa955d-e88a-4568-8ed9-b415012724f6", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
    "empresa_nombre": "Empresa Demo SRL", "empresa_rnc": "131793916",
    "suscripcion": "bebba9db-eb08-40ac-aa8f-86c334aa8b1a",
    "plan": "346c7654-3ccb-45df-8e3f-d8f449465312", "plan_nombre": "Plan Inicial",
    "pago": "e22f6fe5-eb81-4081-b4ee-7a9441dc919b", "paquete": "6d878e5d-514c-4860-8f76-62534a43e53f",
    "periodo_mes": 1, "periodo_ano": 2027, "monto_pagado": "1500.00", "comprobantes_asignados": 1000,
    "creado_at": "2026-12-27T02:06:30.926326Z"
  }
}
```

#### Rechazar

`POST pagos/<id>/rechazar/` · **Superadmin**

```js
const data = await api(`pagos/${id}/rechazar/`, { method: 'POST' });
```

Respuesta `200`:

```json
{
  "id": "f6b3bdf4-868b-4811-883a-049cf1439edf", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
  "empresa_nombre": "Empresa Demo SRL", "empresa_rnc": "131793916",
  "suscripcion": "bebba9db-eb08-40ac-aa8f-86c334aa8b1a", "plan": "346c7654-3ccb-45df-8e3f-d8f449465312",
  "plan_nombre": "Plan Inicial", "monto": "1500.00", "moneda": "DOP", "metodo_pago": "EFECTIVO",
  "referencia": "", "fecha_pago": "2026-12-27T02:06:31.083775Z", "observaciones": "Paga el viernes",
  "estado": "RECHAZADO", "confirmado_por": null, "fecha_confirmacion": null,
  "rechazado_por": "5c84df6a-01a3-48f9-9c55-75d049249d13",
  "rechazado_por_username": "super@derejfact.example", "fecha_rechazo": "2026-12-27T02:06:31.195313Z",
  "creado_at": "2026-12-27T02:06:31.083815Z", "actualizado_at": "2026-12-27T02:06:31.196808Z"
}
```

#### Editar (PATCH)

`PATCH pagos/<id>/` · **Superadmin**

```js
const data = await api(`pagos/${id}/`, { method: 'PATCH', body: {"observaciones": "Paga el viernes"} });
```

Respuesta `200`: el mismo objeto que en «Listar».

#### PUT no está permitido

`PUT pagos/<id>/` · **Superadmin**

```js
const data = await api(`pagos/${id}/`, { method: 'PUT', body: {
    "empresa": "<empresa_id>", "suscripcion": "<suscripcion_id>", "plan": "<plan_id>",
    "tipo_pago": "ADICIONAL", "metodo_pago": "EFECTIVO", "observaciones": "x"
  } });
```

Respuesta `405`:

```json
{"error": "Método PUT no permitido sobre pagos. Use PATCH con campos autorizados."}
```

#### DELETE no está permitido

`DELETE pagos/<id>/` · **Superadmin**

```js
const data = await api(`pagos/${id}/`, { method: 'DELETE' });
```

Respuesta `405`:

```json
{"error": "Los pagos no pueden eliminarse físicamente. Use la acción rechazar si está PENDIENTE."}
```

#### Historial

`GET pagos/historial/?empresa=<id>` · **Superadmin**

```js
const data = await api(`pagos/historial/?empresa=${id}`);
```

Respuesta `200`:

```json
{
  "count": 1, "next": null, "previous": null,
  "results": [
    {
      "id": "f9aa955d-e88a-4568-8ed9-b415012724f6", "empresa": "20052075-5229-4bb2-a908-cd44a5449760",
      "empresa_nombre": "Empresa Demo SRL", "empresa_rnc": "131793916",
      "suscripcion": "bebba9db-eb08-40ac-aa8f-86c334aa8b1a",
      "plan": "346c7654-3ccb-45df-8e3f-d8f449465312", "plan_nombre": "Plan Inicial",
      "pago": "e22f6fe5-eb81-4081-b4ee-7a9441dc919b", "paquete": "6d878e5d-514c-4860-8f76-62534a43e53f",
      "periodo_mes": 1, "periodo_ano": 2027, "monto_pagado": "1500.00", "comprobantes_asignados": 1000,
      "creado_at": "2026-12-27T02:06:30.926326Z"
    }
  ]
}
```

#### Recibo A4 en PDF

`GET pagos/<id>/pdf/a4/` · **Superadmin**

No sirve un enlace directo porque pide la cabecera `Authorization`:

```js
const res = await api(`pagos/${id}/pdf/a4/`);
window.open(URL.createObjectURL(await res.blob()));
```

Responde `200` con un archivo PDF (`comprobante-<pago_id>-a4.pdf`).

#### Recibo 80 mm en PDF

`GET pagos/<id>/pdf/80mm/` · **Superadmin**

No sirve un enlace directo porque pide la cabecera `Authorization`:

```js
const res = await api(`pagos/${id}/pdf/80mm/`);
window.open(URL.createObjectURL(await res.blob()));
```

Responde `200` con un archivo PDF (`comprobante-<pago_id>-80mm.pdf`).

## Anexo A. Apps y reparto acordado

### Apps de la API

| App | Qué maneja | Rutas | En la web | POS/ERP |
|---|---|---|---|---|
| `users` | Sesión y usuarios | `auth/`, `usuarios/` | ✅ | — |
| `empresas` | Empresas emisoras | `empresas/` | ✅ (falta el teléfono) | — |
| `subscriptions` | Planes, suscripciones, paquetes | `planes/`, `suscripciones/`, `paquetes/` | ✅ | — |
| `api_keys` | Credenciales de POS/ERP | `api-keys/` | ✅ | — |
| `sequences` | Rangos e-NCF | `secuencias/`, `secuenciales/` | Ver y bloquear | Registrar y ver |
| `clientes` | Compradores | `clientes/` | ✅ | No (acordado) |
| `comprobantes` | Facturas y notas e-CF | `comprobantes/` | ❌ | ✅ |
| `pagos` | Cobro de la suscripción | `pagos/` | ✅ superadmin | — |
| `dgii` | Catálogos y logs de envío | `provincias/` y otras, `dgii/logs/` | ✅ | — |
| `webhooks` | Avisos al cliente | `webhooks/` | ❌ sin acceso | ✅ |
| `notificaciones` | Correos automáticos | Sin rutas | — | — |
| `audit` | Registro de actividad | Sin rutas (solo admin de Django) | — | — |
| `core` | Estado del servicio | `health/` | ✅ | ✅ |

### Reparto acordado de funciones

Acordado el 2026-12-25; el 2026-12-26 se quitó al POS la consulta de compradores. **Es el diseño objetivo y no todo existe todavía:** la columna «Hoy» indica qué falta.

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
| Ver compradores | ❌ | ✅ | ✅ soporte | **Pendiente** para superadmin; el POS aún puede |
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


## Anexo B. Limitaciones actuales

- **E32 de menos de RD$250,000 en `INCIERTO`:** todavía no se puede consultar en la DGII. No lo reenvíes ni crees otro por la misma venta.
- **E32 por RFCE:** solo se probó con el simulador; no usar `testecf` con estos E32 hasta que exista la consulta del RFCE.
- **E33 y E41:** no se admiten.
- **Anulación de comprobantes:** no existe.
- **La web no puede ver comprobantes ni manejar webhooks.**
- **El superadmin no ve los compradores.**
- **El POS no puede cargar el certificado.**
- **Teléfono de la empresa:** no se puede guardar por la API.
- **Correos automáticos** (recibos y alertas): necesitan los workers de Celery y un servidor de correo.
- **Consulta automática a la DGII:** no está garantizada; pídela con `consultar-dgii/`.
- **`POST pagos/{id}/confirmar/`** ya no existe (responde `404`): usa `PATCH pagos/{id}/actualizar_confirmacion/`.

### Preparación del servidor para emitir (no se hace por la API)

| Dato | Cómo se carga |
|---|---|
| Carpeta de XML firmados con permiso de escritura | En el servidor; con `testecf`, `certecf` o `ecf` la aplicación no arranca sin ella |
| Conexión del conciliador (`DGII_CONCILIADOR_DB_*`), para consultar estados | En el servidor |

## Qué no se probó

- La DGII real (`testecf`, `certecf`, `ecf`): todo fue contra el simulador.
- El envío real de correos. El enlace de recuperación se tomó de la salida del servidor de prueba.
- La entrega de un webhook a un receptor real, y el ejemplo en Python de la firma.
- Los límites de peticiones (`429`) y la restricción por IP.
- Las tareas corrieron en el mismo proceso, sin workers de Celery. Por eso, consultar la DGII con un webhook cuyo receptor falla respondió `500` en la prueba; con workers el aviso va aparte, pero eso no se comprobó.
- Las reglas de cada tipo de comprobante y de cada línea, salvo los casos mostrados.
- El código `fetch` y `curl` se revisó de sintaxis; las peticiones se ejecutaron desde un script con el mismo método, ruta y cuerpo, no copiando cada bloque.

## Anexo C. Referencia de datos

Campos que devuelve cada recurso. Salvo donde se indique, los recursos admiten `GET` (lista y `{id}/`), `POST`, `PUT`, `PATCH` y `DELETE`, con los permisos indicados en la Parte 2.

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
| `estado_dgii` | Ver 1.4; además `EN_PROCESO`, `NO_ENCONTRADO`, `CONTINGENCIA` |
| `condicion_pago` | `CONTADO` (por defecto), `CREDITO` |
| `indicador_monto_gravado` | 0 (montos sin ITBIS), 1 (con ITBIS incluido) |
| `rate_limit_ventana` | `MINUTE`, `HOUR`, `DAY` |
