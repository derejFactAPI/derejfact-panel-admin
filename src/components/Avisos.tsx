import { toast } from 'sonner'

/** Aviso breve en una esquina: confirma un cambio o explica por qué falló. */
export const avisar = (texto: string, tipo: 'ok' | 'mal' = 'ok') => {
  if (tipo === 'mal') toast.error(texto, { duration: 9000 })
  else toast.success(texto)
}
