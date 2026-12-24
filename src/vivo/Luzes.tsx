import { memo, useMemo } from 'react'
import { centroDe } from '../casa/geometria'
import { caixaDoComodo, comodosDo } from '../casa/operacoes'
import type { AndarId, ComodoId, DadosDaCasa } from '../tipos'
import type { Fase } from './ceu'
import { REACOES, Vela } from './desenhos'
import { fonteDa, lugarDaVela, reacaoDo } from './reacoes'

interface DaCasa {
  dados: DadosDaCasa
  andarId: AndarId
  /** Cômodos com alguém que o mapa já mostra neles, e com notícia recente. */
  acesos: ComodoId[]
  fase: Fase
  /** Lado das pegadas, em cm: velas e reações seguem o mesmo tamanho. */
  tamanho: number
}

const velasDo = ({ dados, andarId, acesos, tamanho }: Omit<DaCasa, 'fase'>) =>
  comodosDo(dados, andarId).filter((c) => acesos.includes(c.id)).map((c) => ({ c, sala: caixaDoComodo(c), caixa: lugarDaVela(dados, c, tamanho * 0.85, tamanho) }))

/**
 * A luz das velas e, de noite, a sombra dos cômodos vazios. Quem está invisível
 * não chega até aqui: a vela não conta nada que as pegadas já não contem.
 */
export const Clarao = memo(function Clarao({ dados, andarId, acesos, fase, tamanho }: DaCasa) {
  const velas = useMemo(() => velasDo({ dados, andarId, acesos, tamanho }), [dados, andarId, acesos, tamanho])
  const escuro = fase === 'noite'
  return (
    <g data-fase={fase}>
      <defs>
        <radialGradient id="luz-de-vela">
          <stop offset="0" stopColor="#ffc24a" stopOpacity={0.7} />
          <stop offset="0.5" stopColor="#ffb63d" stopOpacity={0.27} />
          <stop offset="1" stopColor="#ffb63d" stopOpacity={0} />
        </radialGradient>
      </defs>
      {escuro && comodosDo(dados, andarId).filter((c) => !acesos.includes(c.id)).map((c) => {
        const { x, y, l, a } = caixaDoComodo(c)
        return <rect key={c.id} className="luzes__sombra" x={x} y={y} width={l} height={a} />
      })}
      {velas.map(({ c, sala, caixa }) => (
        <g key={c.id}>
          <clipPath id={`sala-${c.id}`}><rect x={sala.x} y={sala.y} width={sala.l} height={sala.a} /></clipPath>
          {/* Alcança o cômodo todo, e o recorte para na parede. */}
          <g clipPath={`url(#sala-${c.id})`}>
            <circle className="luzes__clarao" cx={caixa.x + caixa.l / 2} cy={caixa.y + caixa.a * 0.2} r={Math.max(sala.l, sala.a) * 0.95} fill="url(#luz-de-vela)" opacity={escuro ? 1 : fase === 'dia' ? 0.5 : 0.8} />
          </g>
        </g>
      ))}
    </g>
  )
})

interface Props extends DaCasa {
  /** O cômodo tocado também reage, mesmo vazio. */
  comodoId?: ComodoId
  dormindo: ComodoId[]
}

/** Velas nos cômodos ocupados, e o que cada cômodo faz. */
export const Luzes = memo(function Luzes({ dados, andarId, acesos, comodoId, dormindo, fase, tamanho }: Props) {
  const comodos = comodosDo(dados, andarId)
  const velas = useMemo(() => velasDo({ dados, andarId, acesos, tamanho }), [dados, andarId, acesos, tamanho])
  return (
    <g className="luzes" aria-hidden="true">
      {velas.map(({ c, caixa }) => (
        <g key={c.id} data-vela={c.id} transform={`translate(${caixa.x} ${caixa.y}) scale(${caixa.a / 20})`}><Vela /></g>
      ))}
      {comodos.filter((c) => acesos.includes(c.id) || c.id === comodoId || dormindo.includes(c.id)).map((c) => {
        const qual = reacaoDo(c.tipo, fase, dormindo.includes(c.id))
        const { modo, partes } = REACOES[qual]
        const fonte = fonteDa(dados, c, qual)
        const sala = caixaDoComodo(c)
        const k = Math.min(tamanho / 46, sala.l / 100, sala.a / 100)
        // Estrelas e brilhos se espalham em volta do meio; o resto sai do móvel.
        const p = modo === 'pisca' && qual !== 'estrelas' ? centroDe(sala) : fonte
        return (
          <g key={c.id} transform={`translate(${p.x} ${p.y}) scale(${k.toFixed(3)})`} data-reacao={qual}>
            {partes.map((q, i) => (
              <g key={i} transform={`translate(${q.x} ${q.y})`}>
                <g className={`reacao reacao--${modo}`} style={{ animationDelay: `${(-i * 1.37).toFixed(2)}s` }}>{q.o}</g>
              </g>
            ))}
          </g>
        )
      })}
    </g>
  )
})
