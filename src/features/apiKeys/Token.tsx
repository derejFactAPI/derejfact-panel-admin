import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import type { ApiKey } from '@/api/tipos'
import { Boton, Nota } from '@/components/basicos'
import { Dialogo } from '@/components/Dialogo'

/** El token se muestra una sola vez, así que la ventana no se cierra sin querer. */
export function Token({ apiKey, alCerrar }: { apiKey: ApiKey; alCerrar: () => void }) {
  const [copiado, setCopiado] = useState<boolean | null>(null)
  const copiar = () => navigator.clipboard.writeText(apiKey.token ?? '').then(() => setCopiado(true), () => setCopiado(false))
  return (
    <Dialogo titulo="Guarda esta clave ahora" texto={`${apiKey.nombre} · ${apiKey.empresa_detalle?.razon_social ?? ''}`} alCerrar={alCerrar} fijo>
      <p className="rounded-lg bg-campo-hondo p-4 font-mono text-[15px] break-all text-white select-all">{apiKey.token}</p>
      <div className="my-4">
        <Nota tono="aviso">Es la única vez que se muestra. Si se pierde, habrá que rotar la clave.</Nota>
      </div>
      {copiado === false && <p role="alert" className="mb-3 text-mal">El navegador no dejó copiar. Selecciona el texto y cópialo a mano.</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Boton variante="borde" onClick={alCerrar}>Ya la guardé</Boton>
        <Boton icono={copiado ? Check : Copy} onClick={copiar}>{copiado ? 'Copiada' : 'Copiar clave'}</Boton>
      </div>
    </Dialogo>
  )
}
