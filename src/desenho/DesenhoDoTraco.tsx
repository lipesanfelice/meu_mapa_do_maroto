import type { SVGProps } from 'react'

/**
 * Um risco de pena. Na abertura ele se desenha sozinho (ver `.traco` em
 * base.css), por isso não serve para linhas pontilhadas: nessas, use <path>.
 */
export function Traco({ className = '', ...props }: SVGProps<SVGPathElement>) {
  return <path className={`traco ${className}`} pathLength={1} {...props} />
}
