import { useQueryClient } from '@tanstack/react-query'
import { Component, useState, type ErrorInfo, type ReactNode } from 'react'
import { Nota } from './basicos'
import { Button } from './ui/button'

interface LimiteProps { children: ReactNode; fallo: (error: Error, reintentar: () => void) => ReactNode }

/** React solo permite capturar errores de dibujado con una clase. */
class Limite extends Component<LimiteProps, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError = (error: Error) => ({ error })
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Fallo aislado:', error, info.componentStack)
  }
  render() {
    return this.state.error ? this.props.fallo(this.state.error, () => this.setState({ error: null })) : this.props.children
  }
}

/** Tras subir una versión nueva, los archivos de la anterior dejan de existir: eso solo lo arregla recargar. */
const faltaArchivo = (e: Error) => /dynamically imported module|importing a module script|unable to preload/i.test(e.message)

interface Props {
  children: ReactNode
  /** Qué falló, para el aviso: «esta pantalla», «la gráfica». */
  que?: string
  /** Lo que se enseña en lugar del aviso, donde no cabe. */
  alFallar?: ReactNode
}

/** Si algo de dentro falla, solo esa parte muestra el error: el resto del panel sigue funcionando. */
export function Aislar({ children, que = 'esta parte', alFallar }: Props) {
  return (
    <Limite fallo={(error, reintentar) => (alFallar !== undefined ? alFallar : <Aviso error={error} que={que} reintentar={reintentar} />)}>
      {children}
    </Limite>
  )
}

function Aviso({ error, que, reintentar }: { error: Error; que: string; reintentar: () => void }) {
  const cache = useQueryClient()
  const [pidiendo, setPidiendo] = useState(false)
  const falta = faltaArchivo(error)
  const pulsar = async () => {
    if (falta) return window.location.reload()
    setPidiendo(true)
    // Los datos guardados pueden ser la causa: se piden otra vez antes de volver a dibujar.
    cache.removeQueries({ type: 'inactive' })
    await cache.invalidateQueries()
    reintentar()
  }
  return (
    <Nota tono="mal" titulo={falta ? 'Hay una versión nueva del panel' : `No se pudo mostrar ${que}`}>
      <p>{falta ? 'Recarga la página para usarla.' : 'El resto del panel sigue funcionando.'}</p>
      <Button type="button" variant="link" disabled={pidiendo} onClick={() => void pulsar()} className="mt-1 h-auto p-0 text-current underline">
        {falta ? 'Recargar' : pidiendo ? 'Intentando…' : 'Volver a intentar'}
      </Button>
    </Nota>
  )
}
