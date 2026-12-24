/** Pedaços que o mapa da casa, o da visita e o do quadro têm em comum. */
import { comodosDo } from '../casa/operacoes'
import { nevaDeEnfeite, type Tema } from '../epoca/epoca'
import type { Pessoa } from '../mapa/Gente'
import type { PessoaNoMapa } from '../portaria/regras'
import { descrever, retratar, type Retrato } from '../presenca/regras'
import type { Andar, AndarId, ComodoId, DadosDaCasa, Morador, Presenca } from '../tipos'
import { descreverCeu } from '../vivo/ceu'
import { CREDITO } from '../vivo/clima'
import type { Ceu } from '../vivo/vivo'

export interface NaLista {
  morador: Morador
  retrato: Retrato
  /** "Cozinha", "fora de casa", "visto por último há 40 min: Sala"… */
  texto: string
  visita: boolean
}

export function naLista({ morador, presenca, visita = false }: Omit<PessoaNoMapa, 'presenca'> & { presenca: Presenca | undefined }, nomeDo: (id: ComodoId) => string | undefined, agora: number): NaLista {
  return { morador, visita, retrato: retratar(presenca, agora), texto: `${visita ? 'visita, ' : ''}${descrever(presenca, nomeDo, agora)}` }
}

export const paraOMapa = ({ morador, retrato: r, visita }: NaLista): Pessoa => ({
  morador,
  alvo: { id: morador.id, onde: r.situacao === 'fora' ? 'fora' : r.comodoId, atual: r.comodoId ? r.comodoAtual : r.atual },
  vistoEm: r.desde,
  ...(visita && { nota: 'visita' }),
})

export function Andares({ andares, atual, dados, lista, aoIr }: { andares: Andar[]; atual: AndarId; dados: DadosDaCasa; lista: NaLista[]; aoIr: (id: AndarId) => void }) {
  if (andares.length < 2) return null
  return (
    <div className="etiquetas mapa__andares sobre-o-mapa" role="group" aria-label="Andar">
      {andares.map((a) => {
        const n = comodosDo(dados, a.id).flatMap((c) => lista.filter((q) => q.retrato.comodoId === c.id)).filter((g) => g.retrato.comodoAtual).length
        return (
          <button key={a.id} type="button" className="etiqueta" aria-pressed={a.id === atual} onClick={() => aoIr(a.id)}>
            {a.nome}
            {n > 0 && <span className="mapa__conta"><span aria-hidden="true">{n}</span><span className="so-leitor">, {n === 1 ? '1 pessoa' : `${n} pessoas`}</span></span>}
          </button>
        )
      })}
    </div>
  )
}

/** O tempo e o crédito a quem o informa, que a licença exige. */
export function Clima({ ceu, tema }: { ceu: Ceu; tema: Tema | null }) {
  if (!ceu.cidade || !ceu.tempo) return null
  return (
    <p className="clima">
      <span>{descreverCeu(ceu.cidade.nome, ceu.tempo, ceu.graus)}</span> <a href={CREDITO} target="_blank" rel="noreferrer">Open-Meteo.com</a>
      {nevaDeEnfeite(tema, ceu.tempo) && <i className="so-com-altura">A neve é enfeite de Natal.</i>}
    </p>
  )
}
