import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'
import { Moldura } from './Moldura'

interface Aparencia {
  estilo?: 'cheio' | 'contorno'
  semente?: number
  children: ReactNode
}

function Recheio({ estilo, semente, children }: Aparencia) {
  return (
    <>
      <Moldura estilo={estilo === 'cheio' ? 'cheia' : 'dupla'} semente={semente} />
      <span>{children}</span>
    </>
  )
}

const classe = (estilo: Aparencia['estilo']) => `botao com-moldura botao--${estilo}`

export function Botao({
  estilo = 'contorno',
  semente = 3,
  children,
  ...props
}: Aparencia & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={classe(estilo)} {...props}>
      <Recheio estilo={estilo} semente={semente}>{children}</Recheio>
    </button>
  )
}

export function BotaoLink({ estilo = 'contorno', semente = 3, para, children }: Aparencia & { para: string }) {
  return (
    <Link to={para} className={classe(estilo)}>
      <Recheio estilo={estilo} semente={semente}>{children}</Recheio>
    </Link>
  )
}
