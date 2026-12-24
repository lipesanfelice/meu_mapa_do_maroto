import { centroDe, type Caixa } from '../casa/geometria'
import { caixaDoComodo, comodosDo } from '../casa/operacoes'
import type { AndarId, DadosDaCasa, Ponto } from '../tipos'
import { Sinete } from './desenhos'
import type { Selo } from './regras'

export interface SeloNoLugar {
  selo: Selo
  /** Em cm. Um em cada porta do cômodo; sem porta, no alto dele. */
  ponto: Ponto
  chave: string
}

export function lugaresDosSelos(d: DadosDaCasa, andarId: AndarId, selos: Selo[]): SeloNoLugar[] {
  return comodosDo(d, andarId).flatMap((c) => {
    const selo = selos.find((s) => s.comodoId === c.id)
    if (!selo) return []
    const portas = d.portas.filter((p) => p.liga.includes(c.id))
    if (portas.length) return portas.map((p) => ({ selo, ponto: p.centro, chave: `${c.id}-${p.id}` }))
    const caixa = caixaDoComodo(c)
    return [{ selo, ponto: { x: centroDe(caixa).x, y: caixa.y }, chave: c.id }]
  })
}

/** Raio do selo na tela, em pixels. */
export const RAIO_DO_SELO = 14

/** As faixas com os nomes desviam dos selos. */
export const caixaDoSelo = ({ ponto }: SeloNoLugar, paraTela: (p: Ponto) => Ponto): Caixa => {
  const p = paraTela(ponto)
  return { x: p.x - RAIO_DO_SELO, y: p.y - RAIO_DO_SELO, l: RAIO_DO_SELO * 2, a: RAIO_DO_SELO * 2 }
}

export const SelosNoMapa = ({ lugares, escala }: { lugares: SeloNoLugar[]; escala: number }) => (
  <g className="selos" aria-hidden="true">
    {lugares.map(({ selo, ponto, chave }) => (
      <g key={`${chave}-${selo.tipo}`} transform={`translate(${ponto.x} ${ponto.y})`} data-selo={selo.tipo}>
        <g className="selos__carimbo"><Sinete tipo={selo.tipo} raio={RAIO_DO_SELO / escala} semente={selo.tipo.length} /></g>
      </g>
    ))}
  </g>
)
