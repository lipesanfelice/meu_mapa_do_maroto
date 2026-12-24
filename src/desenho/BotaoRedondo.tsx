import type { ReactNode } from 'react'

interface Props {
  nome: string
  desligado?: boolean
  aberto?: boolean
  aoTocar: () => void
  children: ReactNode
}

/** Botão só com ícone. O nome aparece ao passar o cursor e é lido em voz alta. */
export function BotaoRedondo({ nome, desligado, aberto, aoTocar, children }: Props) {
  return (
    <button type="button" className="redondo" aria-label={nome} title={nome} disabled={desligado} aria-expanded={aberto} onClick={aoTocar}>
      {children}
    </button>
  )
}
