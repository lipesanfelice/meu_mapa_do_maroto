import { useMemo } from 'react'
import { linha, retangulo, sorteio } from './traco'
import { Traco } from './DesenhoDoTraco'
import { useTamanho } from './useTamanho'

/** Moldura de carta antiga: dois riscos e uma régua de trechos claros e escuros. */
export function BordaDoMapa() {
  const [ref, { largura: l, altura: a }] = useTamanho<SVGSVGElement>()
  const faixa = l < 700 ? 5 : 8

  const d = useMemo(() => {
    if (!l || !a) return null
    const r = sorteio(1500)
    const trechos: string[] = []
    const regua = (comprimento: number, ponto: (s: number) => { x: number; y: number }) => {
      // Número ímpar de trechos: os quatro cantos ficam iguais.
      const total = Math.max(3, Math.round(comprimento / 46) | 1)
      const passo = comprimento / total
      for (let i = 0; i < total; i += 2) {
        trechos.push(linha(ponto(i * passo), ponto((i + 1) * passo), r, { tremor: 0.4 }))
      }
    }
    const m = faixa / 2 + 1
    const fim = faixa + 1
    regua(l - 2 * fim, (s) => ({ x: fim + s, y: m }))
    regua(a - 2 * fim, (s) => ({ x: l - m, y: fim + s }))
    regua(l - 2 * fim, (s) => ({ x: fim + s, y: a - m }))
    regua(a - 2 * fim, (s) => ({ x: m, y: fim + s }))
    return {
      fora: retangulo(1, 1, l - 2, a - 2, r, { tremor: 0.8, sobra: 3, passo: 60 }),
      dentro: retangulo(fim, fim, l - 2 * fim, a - 2 * fim, r, { tremor: 0.7, sobra: 3, passo: 60 }),
      trechos,
    }
  }, [l, a, faixa])

  return (
    <svg ref={ref} className="borda-do-mapa" aria-hidden="true">
      {d && (
        <>
          <Traco d={d.fora} strokeWidth={1.4} />
          <Traco d={d.dentro} strokeWidth={1.1} />
          {d.trechos.map((t) => (
            <Traco key={t} d={t} strokeWidth={faixa - 1.6} strokeLinecap="butt" opacity={0.85} />
          ))}
        </>
      )}
    </svg>
  )
}
