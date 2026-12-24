import { useMemo } from 'react'
import { cantos, curvaFechada, retangulo, sorteio } from './traco'
import { Traco } from './DesenhoDoTraco'
import { useTamanho } from './useTamanho'

interface Props {
  /** simples: um risco. dupla: dois riscos. cheia: fundo de tinta. */
  estilo?: 'simples' | 'dupla' | 'cheia'
  /** Muda o tremor, para duas molduras vizinhas não saírem idênticas. */
  semente?: number
}

/**
 * Borda à mão que acompanha o tamanho do elemento em volta sem esticar o traço.
 * O elemento pai precisa da classe `com-moldura`.
 */
export function Moldura({ estilo = 'simples', semente = 1 }: Props) {
  const [ref, { largura: l, altura: a }] = useTamanho<SVGSVGElement>()

  const { fora, dentro, fundo } = useMemo(() => {
    if (!l || !a) return { fora: '', dentro: '', fundo: '' }
    const r = sorteio(semente * 7919)
    const borda = cantos(1.5, 1.5, l - 3, a - 3)
    const irregular = borda.flatMap((p, i) => {
      const q = borda[(i + 1) % 4]!
      const partes = Math.max(3, Math.round(Math.hypot(q.x - p.x, q.y - p.y) / 26))
      return Array.from({ length: partes }, (_, k) => ({
        x: p.x + ((q.x - p.x) * k) / partes + (r() - 0.5) * 2.4,
        y: p.y + ((q.y - p.y) * k) / partes + (r() - 0.5) * 2.4,
      })).flatMap((ponto, k) => (k === 0 ? [ponto, ponto] : [ponto]))
    })
    return {
      fora: retangulo(1.5, 1.5, l - 3, a - 3, r, { tremor: 1, sobra: 4 }),
      dentro: retangulo(7, 7, l - 14, a - 14, r, { tremor: 0.9, sobra: 2 }),
      fundo: curvaFechada(irregular),
    }
  }, [l, a, semente])

  return (
    <svg ref={ref} className="moldura" aria-hidden="true">
      {estilo === 'cheia' ? (
        <path d={fundo} fill="currentColor" />
      ) : (
        <Traco d={fora} strokeWidth={1.6} />
      )}
      {estilo === 'dupla' && <Traco d={dentro} strokeWidth={0.9} opacity={0.75} />}
    </svg>
  )
}
