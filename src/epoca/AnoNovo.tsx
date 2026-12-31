import { memo, useEffect, useMemo, useRef } from 'react'
import { limitar } from '../casa/geometria'
import { sorteio } from '../desenho/traco'
import { tocar } from '../som/sons'
import type { AndarId, DadosDaCasa } from '../tipos'
import { lugarDasTacas, type Tema } from './epoca'
import { dizerVirada, useVirada, type Virada } from './virada'

/* Onde estouram, em partes da folha: pelas beiras, que a casa fica no meio. */
const LUGARES = [[0.12, 0.24], [0.88, 0.52], [0.17, 0.8], [0.8, 0.86], [0.07, 0.53], [0.93, 0.3], [0.5, 0.93], [0.3, 0.12], [0.66, 0.1], [0.95, 0.72]] as const

const raios = (n: number, de: number, ate: number, giro: number, semente: number) => {
  const r = sorteio(semente)
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + giro) / n) * Math.PI * 2
    const [x, y] = [Math.cos(a), Math.sin(a)]
    const fim = ate * (0.88 + r() * 0.24)
    return { risco: `M${(x * de).toFixed(1)} ${(y * de).toFixed(1)}L${(x * fim).toFixed(1)} ${(y * fim).toFixed(1)}`, x: x * (fim + 6), y: y * (fim + 6) }
  })
}
const FORA = raios(14, 30, 48, 0, 5)
const DENTRO = raios(9, 9, 24, 0.5, 8)

/** Fogos de artifício e confete, atrás da planta como a neve. */
export const FogosDeAnoNovo = memo(function FogosDeAnoNovo({ largura, altura, quantos, noite }: { largura: number; altura: number; quantos: number; noite: boolean }) {
  const k = limitar(Math.min(largura, altura) / 460, 0.55, 1.35)
  return (
    <div className="fogos" data-noite={noite} data-ano-novo="" aria-hidden="true">
      <i className="fogos__confete" />
      <svg width={largura} height={altura}>
        {LUGARES.slice(0, quantos).map(([x, y], i) => (
          <g key={i} transform={`translate(${(x * largura).toFixed(0)} ${(y * altura).toFixed(0)}) scale(${(k * (0.8 + ((i * 7) % 5) * 0.11)).toFixed(2)})`} className={`fogo fogo--${i % 4}`} style={{ '--espera': `${-((i * 37) % 52) / 10}s` } as React.CSSProperties}>
            <path className="fogo__subida" d="M0 74C2 54-2 34 0 12" />
            <g className="fogo__estouro">
              {FORA.map((f) => <path key={f.risco} d={f.risco} />)}
              {FORA.map((f) => <circle key={f.risco} cx={f.x} cy={f.y} r={2.4} />)}
              <g className="fogo__miolo">{DENTRO.map((f) => <path key={f.risco} d={f.risco} />)}</g>
            </g>
          </g>
        ))}
      </svg>
    </div>
  )
})

/** Os últimos segundos do ano e o brinde, por cima do mapa. Não atrapalham o toque. */
export function Contagem({ virada }: { virada: Virada }) {
  const { contagem, brinde, ano } = virada
  const contou = useRef(false)
  useEffect(() => {
    if (contagem !== null) contou.current = true
    if (brinde && contou.current) {
      contou.current = false
      tocar('fogos')
    }
  }, [contagem, brinde])
  return (
    <div className="contagem" role="status">
      {contagem !== null && <strong key={contagem} className="contagem__numero">{contagem}</strong>}
      {brinde && <strong className="contagem__brinde">Feliz {ano}!</strong>}
    </div>
  )
}

/** A linha ao lado do mapa: quanto falta, ou os votos. */
export function AvisoDeAnoNovo({ tema }: { tema: Tema | null }) {
  const virada = useVirada(tema)
  return virada && <p className="ano-novo so-com-altura">{dizerVirada(virada)}</p>
}

/** Duas taças que se tocam, na cozinha. */
export const Tacas = memo(function Tacas({ dados, andarId, tamanho }: { dados: DadosDaCasa; andarId: AndarId; tamanho: number }) {
  const p = useMemo(() => lugarDasTacas(dados, andarId, tamanho), [dados, andarId, tamanho])
  return p && (
    <g className="festa" data-tacas="" transform={`translate(${p.x} ${p.y}) scale(${tamanho / 82})`} strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx={0} cy={32} rx={27} ry={4.5} fill="var(--queimado)" opacity={0.2} />
      {[-1, 1].map((lado) => (
        <g key={lado} transform={`translate(${lado * 13} 0) scale(${lado} 1) rotate(-9)`}>
          <path d="M-8.5-24H8.5C9-8 5.5 3 0 5-5.5 3-9-8-8.5-24Z" fill="var(--papel-claro)" />
          <path d="M-8.3-14C-3-12 3-16 8.2-14 7.5-3 4.5 3 0 5-4.5 3-7.5-3-8.3-14Z" fill="#e9b93a" />
          <path d="M-8.5-24H8.5C9-8 5.5 3 0 5-5.5 3-9-8-8.5-24ZM0 5V27M-8 29C-4 26.5 4 26.5 8 29Z" stroke="var(--tinta)" strokeWidth={1.8} />
          <path d="M-4.5-9V-8M0-6V-5M3.5-10V-9" stroke="#fff6dc" strokeWidth={2} />
        </g>
      ))}
      <path className="festa__estrela" d="M0-42V-34M-10-39-6-32M10-39 6-32" stroke="#b3341c" strokeWidth={2.2} />
    </g>
  )
})
