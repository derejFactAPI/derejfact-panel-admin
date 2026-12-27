/** Arma el e-NCF completo: tipo 31 y número 1 es E310000000001. */
export const armarEncf = (tipo: string, numero: string) => `E${tipo}${numero.trim().padStart(10, '0')}`
