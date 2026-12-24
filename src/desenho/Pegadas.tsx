import type { ReactNode } from 'react'
import type { EstiloDePegada, Tinta } from '../tipos'

export const NOME_DA_PEGADA: Record<EstiloDePegada, string> = {
  pe: 'Pé descalço',
  bota: 'Bota',
  tenis: 'Tênis',
  salto: 'Salto',
  pata: 'Pata',
  ave: 'Ave',
}

export const NOME_DA_TINTA: Record<Tinta, string> = {
  sepia: 'Sépia',
  lacre: 'Lacre',
  azinhavre: 'Azinhavre',
  anil: 'Anil',
  ocre: 'Ocre',
  amora: 'Amora',
}

/** O pé direito de cada estilo, com a ponta para cima, em uma caixa de 12 × 26 no centro. */
const PE: Record<EstiloDePegada, ReactNode> = {
  pe: (
    <>
      <path d="M-3.9-3.4C-3.6-6.4 2.7-7 4.2-3.6 5.3-.8 3.2 1.6 3.1 4.4c0 2.6 1.2 7.8-1.7 8.2-3.2.4-3.4-3.4-3.3-6.2.1-3.6-2.4-6.2-2-9.8Z" />
      <ellipse cx={-3.4} cy={-9.6} rx={1.9} ry={2.5} />
      <circle cx={-0.2} cy={-10.3} r={1.4} />
      <circle cx={2.4} cy={-9.6} r={1.2} />
      <circle cx={4.4} cy={-8.2} r={1} />
      <circle cx={5.7} cy={-6.3} r={0.9} />
    </>
  ),
  bota: (
    <>
      <path d="M-4.6-6.3C-4.4-11 -1.9-13 .6-12.8 3.6-12.6 5.3-9.6 5.2-5.9 5.1-2.6 4-.4 3.7 3.2L-3.4 3.4C-3.4-.2-4.7-3-4.6-6.3Z" />
      <path d="M-3.6 6.2 3.8 6c.4 2.8.2 6.6-3.5 6.8-3.8.1-4.3-3.6-3.9-6.6Z" />
      <path d="M-3.9-7.7 4.6-7.9M-4-4.3 4.6-4.5M-3.4-.9 3.9-1.1" className="pegada__sulco" />
    </>
  ),
  tenis: (
    <>
      <path d="M-4.3-6.5C-4.2-11 -1.6-13 .9-12.8 4-12.5 5.4-9.4 5.1-5.7 4.9-2.8 3.4-1 3.5 2c.1 3.4 1.5 10.4-3.1 10.7C-4.3 13-4 6.2-3.6 2.4-3.3-1-4.4-3.3-4.3-6.5Z" />
      <path d="M-3.4-8.4l2 1.6 2-1.6 2 1.6 1.8-1.5M-3.7-4.6l2 1.6 2-1.6 2 1.6 1.8-1.5M-2.9 6.2l1.7 1.4 1.6-1.4 1.7 1.4M-2.7 9.4l1.5 1.3 1.5-1.3 1.4 1.2" className="pegada__sulco" />
    </>
  ),
  salto: (
    <>
      <path d="M.7-12.8C3.8-9.6 4.8-6.2 4.2-2.6 3.8-.2 2.5 2 .6 2.1-1.7 2.2-3.2 0-3.7-2.7-4.3-6.2-2.6-10 .7-12.8Z" />
      <path d="M-1.4 8.7c1-.9 2.7-.8 3.5.2.7 1.1.4 3-.8 3.6-1.3.6-2.8 0-3.2-1.3-.3-.9-.1-1.9.5-2.5Z" />
    </>
  ),
  pata: (
    <>
      <path d="M.2-.6C3.4-.7 5.8 2.4 5.7 5.2 5.6 8 3 7.7.1 7.8-2.7 7.9-5.2 8.2-5.4 5.4-5.5 2.6-3-.5.2-.6Z" />
      <ellipse cx={-5.1} cy={-2.6} rx={1.7} ry={2.5} transform="rotate(-24 -5.1 -2.6)" />
      <ellipse cx={-1.9} cy={-5.9} rx={1.8} ry={2.7} transform="rotate(-7 -1.9 -5.9)" />
      <ellipse cx={2.1} cy={-5.9} rx={1.8} ry={2.7} transform="rotate(7 2.1 -5.9)" />
      <ellipse cx={5.4} cy={-2.6} rx={1.7} ry={2.5} transform="rotate(24 5.4 -2.6)" />
    </>
  ),
  ave: <path d="M.1 4.8C.3-1 .1-6 .2-11.6M.1 4.6C-1.5.6-3.4-3.2-5.6-6.6M.2 4.6C1.8.6 3.7-3 6-6.2M.1 4.8c.1 2.4 0 4.6.2 6.8" className="pegada__risco" />,
}

interface Props {
  estilo: EstiloDePegada
  tinta: Tinta
  x?: number
  y?: number
  /** Altura do par, na unidade do desenho em volta. */
  tamanho: number
}

/** Um par de pegadas paradas, lado a lado: a marca de uma pessoa no mapa. */
export function Pegadas({ estilo, tinta, x = 0, y = 0, tamanho }: Props) {
  const cor = `var(--tinta-${tinta})`
  return (
    <g className="pegadas" transform={`translate(${x} ${y}) scale(${tamanho / 28})`} fill={cor} stroke={cor}>
      <g transform="translate(7.5 0) rotate(6)">{PE[estilo]}</g>
      <g transform="translate(-7.5 0) scale(-1 1) rotate(6)">{PE[estilo]}</g>
    </g>
  )
}

interface PropsDaPegada extends Omit<Props, 'tamanho'> {
  /** 1 é o pé direito; -1, o esquerdo. */
  pe: 1 | -1
  angulo: number
  /** Altura da pegada. */
  altura: number
}

/** Uma pegada só, no chão: é assim que a pessoa caminha. */
export function UmaPegada({ estilo, tinta, x = 0, y = 0, pe, angulo, altura }: PropsDaPegada) {
  const cor = `var(--tinta-${tinta})`
  const k = altura / 26
  return (
    <g className="pegadas" transform={`translate(${x} ${y}) rotate(${angulo + pe * 5}) scale(${pe * k} ${k})`} fill={cor} stroke={cor}>
      {PE[estilo]}
    </g>
  )
}

export function MarcaDaPessoa({ estilo, tinta }: Pick<Props, 'estilo' | 'tinta'>) {
  return (
    <svg className="marca" viewBox="-17 -17 34 34" aria-hidden="true">
      <Pegadas estilo={estilo} tinta={tinta} tamanho={29} />
    </svg>
  )
}
