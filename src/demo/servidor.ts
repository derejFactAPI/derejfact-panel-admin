import { API_URL } from '@/api/cliente'
import { crearDatos, uuid, type Fila } from './datos'
import { primeraRenovacion } from '@/lib/formato'
import { recibo } from './recibo'

/** API simulada en memoria. Solo se carga con el modo «demo» de Vite y nunca sale a la red. */
export function activarDemo() {
  const datos = crearDatos()
  const CLAVES: Record<string, string> = { clientes: 'rnc_cedula', monedas: 'codigo_iso', provincias: 'codigo', municipios: 'codigo', 'unidades-medida': 'codigo', 'impuestos-adicionales': 'codigo', 'formas-pago': 'codigo' }
  const real = window.fetch.bind(window)
  const responder = (cuerpo: unknown, status = 200) => new Response(status === 204 ? null : JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } })
  const buscar = (lista: string, id: unknown) => datos[lista]!.find((f) => f.id === id)

  window.fetch = async (entrada, init) => {
    const url = String(entrada instanceof Request ? entrada.url : entrada)
    if (!url.startsWith(API_URL)) return real(entrada, init)
    await new Promise((r) => setTimeout(r, 60 + Math.random() * 90))
    const [ruta = '', q] = url.slice(API_URL.length + 1).split('?')
    return atender(init?.method ?? 'GET', ruta.replace(/\/$/, ''), new URLSearchParams(q), init?.body instanceof FormData ? {} : init?.body ? (JSON.parse(String(init.body)) as Fila) : {})
  }

  const yo = () => datos.usuarios!.find((u) => u.email === sessionStorage.getItem('df_demo')) ?? datos.usuarios![0]!
  /** Como la API: el administrador de una empresa solo recibe lo suyo. */
  const propias = (ruta: string, filas: Fila[]) => {
    const u = yo()
    if (u.rol === 'SUPERADMIN') return filas
    if (ruta === 'empresas') return filas.filter((f) => f.id === u.empresa)
    if (ruta === 'pagos' || ruta === 'pagos/historial') return filas.filter((f) => f.empresa === u.empresa)
    return ['usuarios', 'suscripciones', 'paquetes', 'secuenciales', 'clientes', 'dgii/logs', 'ecf-recibidos', 'aprobaciones-recibidas', 'comprobantes/atascados'].includes(ruta) ? filas.filter((f) => f.empresa === u.empresa) : filas
  }

  function atender(metodo: string, ruta: string, q: URLSearchParams, cuerpo: Fila): Response {
    if (ruta === 'auth/login') {
      sessionStorage.setItem('df_demo', String(cuerpo.email))
      return responder({ access: 'demo', refresh: 'demo' })
    }
    if (ruta.startsWith('auth/')) return responder({ detail: 'Hecho.', access: 'demo', refresh: 'demo' })
    if (ruta === 'health') return responder({ status: 'healthy' })
    if (ruta === 'usuarios/me') return responder(metodo === 'PATCH' ? Object.assign(yo(), cuerpo) : yo())
    if (ruta === 'usuarios/me/change-password') return responder({ status: 'Contraseña actualizada exitosamente', access: 'demo', refresh: 'demo' })
    if (ruta === 'secuencias') {
      const s = (cuerpo.secuencias as Fila[])[0]!
      const [tipo, desde, hasta] = [Number(String(s.desde).slice(1, 3)), Number(String(s.desde).slice(3)), Number(String(s.hasta).slice(3))]
      const empresa = yo().empresa
      if (datos.secuenciales!.some((x) => x.empresa === empresa && x.tipo_ecf === tipo)) return responder({ detail: 'Conflicto: ya existe una secuencia para este tipo e-CF con un rango distinto.' }, 409)
      datos.secuenciales!.unshift({ id: uuid(), empresa, tipo_ecf: tipo, minimo_asignado: desde, maximo_asignado: hasta, ultimo_numero: desde - 1, fecha_vencimiento_secuencia: s.fecha_vencimiento_secuencia, bloqueado: false, casi_agotado: false, proximo_encf: s.desde })
      return responder({ secuencias: [s] }, 201)
    }
    if (ruta === 'comprobantes/atascados') return listar(ruta, q)
    if (ruta === 'paquetes/reponer') return responder({ id: uuid(), ...cuerpo }, 201)
    if (datos[ruta]) return metodo === 'GET' ? listar(ruta, q) : crear(ruta, cuerpo)

    const [lista = '', id = '', accion, formato = ''] = ruta.split('/')
    if (lista === 'comprobantes' && (accion === 'xml' || accion === 'reenviar')) {
      if (accion === 'xml') return xml()
      const atascados = datos['comprobantes/atascados']!
      const i = atascados.findIndex((c) => c.id === id)
      if (i >= 0) atascados.splice(i, 1)
      return responder({ id, resultado: 'reenviado', detail: 'Reenviado. Se está consultando el resultado.' }, 202)
    }
    const clave = CLAVES[lista] ?? 'id'
    const filas = datos[lista]
    const fila = filas?.find((f) => String(f[clave]) === decodeURIComponent(id))
    if (!filas || !fila) return responder({ detail: 'No encontrado.' }, 404)
    if (accion === 'entregas') return listar('webhook-entregas', new URLSearchParams({ webhook: id }))
    if (accion) return actuar(accion, fila, cuerpo, formato)
    if (metodo === 'GET') return responder(fila)
    if (metodo === 'DELETE') {
      filas.splice(filas.indexOf(fila), 1)
      return responder(null, 204)
    }
    return responder(Object.assign(fila, completar(lista, { ...fila, ...cuerpo })))
  }

  const xml = () => new Response('<?xml version="1.0"?><Demostracion/>', { headers: { 'Content-Type': 'application/xml' } })

  function listar(ruta: string, q: URLSearchParams): Response {
    let filas = propias(ruta, datos[ruta]!)
    if (ruta === 'webhook-entregas') filas = filas.filter((e) => e.webhook === q.get('webhook'))
    if (ruta === 'pagos') filas = filas.filter((p) => p.estado === (q.get('estado') ?? 'PENDIENTE'))
    if (ruta === 'ecf-recibidos') filas = filas.filter((e) => (!q.get('respuesta') || e.respuesta === q.get('respuesta')) && (!q.get('tipo_ecf') || String(e.tipo_ecf) === q.get('tipo_ecf')))
    if (ruta === 'aprobaciones-recibidas') filas = filas.filter((a) => !q.get('estado') || a.estado === q.get('estado'))
    if (ruta === 'webhooks' && q.get('empresa')) filas = filas.filter((w) => w.empresa === q.get('empresa'))
    if (ruta === 'dgii/logs') {
      const [desde, hasta] = [q.get('fecha_desde'), q.get('fecha_hasta')]
      const iguales = { empresa_id: 'empresa', estado: 'estado_respuesta', tipo_operacion: 'tipo_operacion', comprobante_id: 'comprobante' }
      filas = filas.filter((l) => Object.entries(iguales).every(([f, campo]) => !q.get(f) || l[campo] === q.get(f)) && (!desde || String(l.creado_at) >= desde) && (!hasta || String(l.creado_at) <= hasta))
    }
    const tamano = Number(q.get('page_size') ?? 50)
    const pagina = Number(q.get('page') ?? 1)
    const fin = pagina * tamano
    return responder({ count: filas.length, next: fin < filas.length ? 'mas' : null, previous: null, results: filas.slice(fin - tamano, fin) })
  }

  /** Rellena los campos que la API real calcula. */
  function completar(lista: string, f: Fila): Fila {
    const e = f.empresa ? buscar('empresas', f.empresa) : undefined
    const mini = e ? { id: e.id, razon_social: e.razon_social, rnc: e.rnc } : null
    if (lista === 'usuarios' || lista === 'api-keys') return { ...f, password: undefined, empresa_detalle: mini }
    if (lista === 'suscripciones') return { ...f, esta_activa: f.estado === 'ACTIVA' }
    if (lista === 'paquetes') return { ...f, comprobantes_restantes: Number(f.total_comprobantes) - Number(f.comprobantes_usados ?? 0) }
    if (lista === 'pagos') {
      const s = buscar('suscripciones', f.suscripcion)
      const p = buscar('planes', f.plan)
      return { ...f, empresa_nombre: e?.razon_social, plan_nombre: p?.nombre, monto: f.monto ?? (s?.ciclo === 'ANUAL' ? p?.precio_anual : p?.precio_mensual) }
    }
    if (lista === 'municipios') return { ...f, provincia_nombre: datos.provincias!.find((p) => p.codigo === f.provincia)?.nombre }
    return f
  }

  function crear(ruta: string, cuerpo: Fila): Response {
    const ahora = new Date().toISOString()
    if (ruta === 'empresas' && datos.empresas!.some((e) => e.rnc === cuerpo.rnc)) return responder({ rnc: ['Ya existe una empresa con este RNC.'] }, 400)
    const EXTRA: Record<string, Fila> = {
      empresas: { estado: 'PENDIENTE_CERTIFICADO', ambiente: 'TesteCF', certificado_vence_at: null },
      paquetes: { comprobantes_usados: 0, estado: 'ACTIVO', fecha_compra: ahora },
      pagos: { estado: 'PENDIENTE', referencia: '', fecha_pago: ahora.slice(0, 10) },
      'api-keys': { prefix: `demo${1000 + datos['api-keys']!.length}`, revocado_at: null, ultimo_uso_at: null },
      secuenciales: { ultimo_numero: Number(cuerpo.minimo_asignado) - 1, bloqueado: false, casi_agotado: false, proximo_encf: `E${cuerpo.tipo_ecf}${String(cuerpo.minimo_asignado).padStart(10, '0')}` },
    }
    const fila = completar(ruta, { id: uuid(), creado_at: ahora, ...EXTRA[ruta], ...cuerpo })
    datos[ruta]!.unshift(fila)
    // Igual que la API real: el alta de empresa no devuelve su id.
    if (ruta === 'empresas') return responder(cuerpo, 201)
    if (ruta === 'webhooks') return responder({ ...fila, secret: 'secreto-de-demostracion-sin-valor' }, 201)
    return responder(ruta === 'api-keys' ? { ...fila, token: `${String(fila.prefix)}.clave-de-demostracion-sin-valor` } : fila, 201)
  }

  function actuar(accion: string, fila: Fila, cuerpo: Fila, formato: string): Response {
    const ahora = new Date().toISOString()
    switch (accion) {
      case 'certificado':
        return responder(Object.assign(fila, { certificado_vence_at: new Date(Date.now() + 365 * 86_400_000).toISOString(), certificado_vence_pronto: false, estado: fila.estado === 'PENDIENTE_CERTIFICADO' ? 'ACTIVA' : fila.estado }))
      case 'responder':
        datos.respuestas!.push({ id: fila.id, estado: cuerpo.estado, motivo: cuerpo.motivo ?? '', respondida_at: ahora, dgii: 'pendiente', emisor: 'pendiente' })
        return responder(Object.assign(fila, { respuesta: 'en_envio' }), 202)
      case 'respuesta':
        return formato ? (formato === 'xml' ? xml() : responder(fila, 202)) : responder(buscar('respuestas', fila.id) ?? { estado: 'aceptado', motivo: '', respondida_at: fila.recibido_at, dgii: 'enviada', emisor: 'enviada' })
      case 'xml':
      case 'acuse':
        return xml()
      case 'preview':
        return fila.bloqueado ? responder({ detail: 'La secuencia está bloqueada.' }, 409) : responder({ proximo_encf: fila.proximo_encf })
      case 'bloquear':
        return responder(Object.assign(fila, { bloqueado: true, motivo_bloqueo: cuerpo.motivo }))
      case 'desbloquear':
        return responder(Object.assign(fila, { bloqueado: false, motivo_bloqueo: '' }))
      case 'revocar':
        return responder(Object.assign(fila, { activa: false, revocado_at: ahora, revocado_motivo: cuerpo.motivo }))
      case 'rotar': {
        const { id: _, ...copia } = fila
        Object.assign(fila, { activa: false, revocado_at: ahora, revocado_motivo: 'Rotada' })
        return crear('api-keys', { ...copia, creado_at: ahora, nombre: cuerpo.nombre ?? fila.nombre })
      }
      case 'rechazar':
        return responder(Object.assign(fila, { estado: 'RECHAZADO' }))
      case 'actualizar_confirmacion': {
        Object.assign(fila, cuerpo, { estado: 'CONFIRMADO' })
        const total = Number(buscar('planes', fila.plan)?.limite_comprobantes ?? 0)
        const base = { empresa: fila.empresa, plan: fila.plan, creado_at: ahora }
        const s = buscar('suscripciones', fila.suscripcion)!
        const renueva = fila.tipo_pago !== 'ADICIONAL'
        if (renueva) {
          const inicio = String(s.fecha_renovacion)
          Object.assign(s, { fecha_inicio: inicio, fecha_renovacion: primeraRenovacion(inicio, String(s.ciclo), null), estado: 'ACTIVA' })
        }
        datos.paquetes!.unshift({ ...base, id: uuid(), suscripcion: fila.suscripcion, total_comprobantes: total, comprobantes_usados: 0, comprobantes_restantes: total, estado: 'ACTIVO', origen: renueva ? 'SUSCRIPCION' : 'COMPRA_ADICIONAL', fecha_compra: ahora, fecha_vencimiento: renueva ? `${String(s.fecha_renovacion)}T00:00:00Z` : null })
        datos['pagos/historial']!.unshift({ ...base, id: uuid(), pago: fila.id, empresa_nombre: fila.empresa_nombre, empresa_rnc: buscar('empresas', fila.empresa)?.rnc, plan_nombre: fila.plan_nombre, periodo_mes: new Date().getMonth() + 1, periodo_ano: new Date().getFullYear(), monto_pagado: fila.monto, comprobantes_asignados: total })
        return responder(fila)
      }
      case 'pdf':
        return new Response(recibo(fila, formato), { headers: { 'Content-Type': 'application/pdf' } })
      default:
        return responder({ detail: 'No encontrado.' }, 404)
    }
  }
}
