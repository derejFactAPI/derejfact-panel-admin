const LOCAL = 'es-DO'
/** Una fecha o un importe no se parte en dos líneas. */
const unido = (s: string) => s.replace(/ /g, '\u00a0')

/** Fechas sin hora (AAAA-MM-DD). Nunca pasan por UTC: se leen por partes. */
export function fecha(valor?: string | null): string {
  if (!valor) return '—'
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor)
  const d = soloFecha
    ? new Date(Number(soloFecha[1]), Number(soloFecha[2]) - 1, Number(soloFecha[3]))
    : new Date(valor)
  if (Number.isNaN(d.getTime())) return '—'
  return unido(d.toLocaleDateString(LOCAL, { day: '2-digit', month: '2-digit', year: 'numeric' }))
}

export function fechaHora(valor?: string | null): string {
  if (!valor) return '—'
  const d = new Date(valor)
  if (Number.isNaN(d.getTime())) return '—'
  return `${fecha(aFechaInput(d))}, ${unido(d.toLocaleTimeString(LOCAL, { hour: 'numeric', minute: '2-digit' }))}`
}

export function periodo(mes: number, ano: number): string {
  return new Date(ano, mes - 1, 1).toLocaleDateString(LOCAL, { month: 'long', year: 'numeric' })
}

export function numero(valor?: number | null): string {
  return valor == null ? '—' : valor.toLocaleString(LOCAL)
}

export function dinero(valor?: string | number | null, moneda = 'DOP'): string {
  if (valor == null || valor === '') return '—'
  const n = Number(valor)
  if (Number.isNaN(n)) return '—'
  const cifra = n.toLocaleString(LOCAL, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return unido(`${moneda === 'USD' ? 'US$' : 'RD$'} ${cifra}`)
}

const dos = (n: number) => String(n).padStart(2, '0')

/** Fecha local de hoy, o desplazada, en AAAA-MM-DD. */
export function aFechaInput(d: Date): string {
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
}

/** ISO de la API → valor de <input type="datetime-local"> en hora local. */
export function aHoraInput(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${aFechaInput(d)}T${dos(d.getHours())}:${dos(d.getMinutes())}`
}

/** Valor de <input type="datetime-local"> (hora local) → ISO en UTC. */
export function deHoraInput(valor: string): string | null {
  return valor ? new Date(valor).toISOString() : null
}

/** Suma meses sin saltarse el fin de mes: 31 ene + 1 = 28 o 29 feb. */
export function sumarMeses(fechaISO: string, meses: number): string {
  const [a, m, d] = fechaISO.split('-').map(Number)
  if (!a || !m || !d) return ''
  const ultimo = new Date(a, m - 1 + meses + 1, 0).getDate()
  return aFechaInput(new Date(a, m - 1 + meses, Math.min(d, ultimo)))
}

/** Igual que la API: avanza los meses y cae en el día de cobro, o en el último del mes si es más corto. */
export function siguienteCorte(desde: string, diaCobro: number, meses: number): string {
  const [a, m] = desde.split('-').map(Number) as [number, number]
  const ultimo = new Date(a, m - 1 + meses + 1, 0).getDate()
  return aFechaInput(new Date(a, m - 1 + meses, Math.min(diaCobro, ultimo)))
}

/** Hasta cuándo dura el primer periodo de una suscripción: un ciclo entero, o hasta el primer día de cobro si tiene uno fijo. */
export function primeraRenovacion(inicio: string, ciclo: string, diaCobro: number | null): string {
  const meses = ciclo === 'ANUAL' ? 12 : 1
  if (!diaCobro) return sumarMeses(inicio, meses)
  const esteMes = siguienteCorte(inicio, diaCobro, 0)
  return inicio < esteMes ? esteMes : siguienteCorte(inicio, diaCobro, inicio === esteMes ? meses : 1)
}

/** Primer o último instante de un día local (AAAA-MM-DD), en UTC para los filtros de la API. */
export function bordeDelDia(dia: string, final = false): string {
  const d = new Date(`${dia}T${final ? '23:59:59.999' : '00:00:00'}`)
  return Number.isNaN(d.getTime()) ? '' : d.toISOString()
}

/** Para buscar sin que importen las tildes ni las mayúsculas. */
export const sinAcentos = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Texto escrito en un buscador, por palabras. Un RNC o un teléfono se encuentra con guiones o sin ellos. */
export const palabras = (s: string) => sinAcentos(s).split(/\s+/).filter(Boolean).map((p) => (/^[\d-]*\d[\d-]*$/.test(p) ? p.replace(/-/g, '') : p))
