/** Separa un e-NCF en tipo y número: E310000000001 es tipo 31, número 1. */
export function leerRango(encf: string): { tipo: number; numero: number } | null {
  const m = /^E(\d{2})(\d{10})$/.exec(encf.trim().toUpperCase())
  return m ? { tipo: Number(m[1]), numero: Number(m[2]) } : null
}
