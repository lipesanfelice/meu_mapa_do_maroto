import { useEffect, useRef, type ReactNode } from 'react'
import { Moldura } from '../desenho/Moldura'

interface Props {
  titulo: string
  aoFechar: () => void
  children: ReactNode
}

/** Folha que sobe por cima da planta. Não trava o resto: dá para continuar desenhando. */
export function Gaveta({ titulo, aoFechar, children }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const antes = document.activeElement
    ref.current?.focus({ preventScroll: true })
    return () => {
      // Só devolve o foco se ele não foi levado para outro lugar.
      if (document.activeElement === document.body && antes instanceof HTMLElement) antes.focus({ preventScroll: true })
    }
  }, [])

  return (
    <div
      ref={ref}
      className="gaveta com-moldura"
      role="dialog"
      aria-label={titulo}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        aoFechar()
      }}
    >
      <Moldura estilo="dupla" semente={titulo.length} />
      <header className="gaveta__topo">
        <h2>{titulo}</h2>
        <button type="button" className="ligacao" onClick={aoFechar}>Fechar</button>
      </header>
      <div className="gaveta__miolo">{children}</div>
    </div>
  )
}
