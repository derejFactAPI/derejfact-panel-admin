import { Building2, type LucideIcon } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useEmpresas } from '@/api/consultas'
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { documento } from '@/lib/mascaras'

interface Props {
  paginas: [string, string, LucideIcon][]
  abierta: boolean
  alCambiar: (abierta: boolean) => void
  /** Solo el superadministrador busca entre empresas. */
  conEmpresas: boolean
}

/** Buscador general. Ctrl+K lo abre desde cualquier pantalla. */
export function Paleta({ paginas, abierta, alCambiar, conEmpresas }: Props) {
  const ir = useNavigate()
  const empresas = useEmpresas(conEmpresas)
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      // Sobre otra ventana taparía un formulario a medio escribir.
      if (abierta || !document.querySelector('[role=dialog], [role=alertdialog]')) alCambiar(!abierta)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [abierta, alCambiar])
  const abrir = (ruta: string) => {
    alCambiar(false)
    void ir(ruta)
  }
  return (
    <CommandDialog open={abierta} onOpenChange={alCambiar} title="Buscar" description={conEmpresas ? 'Escribe el nombre de una empresa, su RNC o una pantalla.' : 'Escribe el nombre de una pantalla.'} className="top-[30%] translate-y-[-30%]" showCloseButton={false}>
      <CommandInput placeholder={conEmpresas ? 'Empresa, RNC o pantalla' : 'Pantalla'} />
      <CommandList>
        <CommandEmpty>Nada coincide.</CommandEmpty>
        <CommandGroup heading="Pantallas">
          {paginas.map(([ruta, texto, Icono]) => <CommandItem key={ruta} value={texto} onSelect={() => abrir(ruta)}><Icono />{texto}</CommandItem>)}
        </CommandGroup>
        {conEmpresas && (
          <CommandGroup heading="Empresas">
            {empresas.data?.map((e) => (
              <CommandItem key={e.id} value={e.id} keywords={[e.razon_social, e.nombre_comercial, e.rnc, documento(e.rnc)]} onSelect={() => abrir(`/empresas?ver=${e.id}`)}>
                <Building2 />
                {e.razon_social}
                <span className="ml-auto text-[13px] text-muted-foreground">{documento(e.rnc)}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  )
}
