/** Corujas, sino e selos: o que são e como se descrevem. Só funções puras. */
import { haQuanto } from '../presenca/regras'
import type { ComodoId, MoradorId } from '../tipos'

export interface Recado {
  id: string
  de: MoradorId
  para: MoradorId
  texto: string
  /** Só faz sentido para quem recebeu. */
  aberto: boolean
  enviadoEm: number
  /** Só vêm para quem mandou. Vazios também quando a pessoa está invisível. */
  entregueEm: number | null
  lidoEm: number | null
}

export interface Aviso {
  id: string
  /** null: quem tocou está, ou estava, invisível. */
  de: MoradorId | null
  texto: string
  tocadoEm: number
}

export const TIPOS_DE_SELO = ['dormindo', 'reuniao', 'nao_perturbe'] as const
export type TipoDeSelo = (typeof TIPOS_DE_SELO)[number]

export interface Selo {
  comodoId: ComodoId
  tipo: TipoDeSelo
  de: MoradorId | null
  expiraEm: number
}

export interface Correspondencia {
  recados: Recado[]
  avisos: Aviso[]
  selos: Selo[]
}

export const NOME_DO_SELO: Record<TipoDeSelo, string> = {
  dormindo: 'Dormindo',
  reuniao: 'Em reunião',
  nao_perturbe: 'Não perturbe',
}

/** Os mesmos limites do banco. */
export const TAMANHO_DO_RECADO = 140
export const TAMANHO_DO_AVISO = 80

export const PRAZOS_DO_SELO = [
  { minutos: 30, nome: '30 min' },
  { minutos: 60, nome: '1 hora' },
  { minutos: 120, nome: '2 horas' },
  { minutos: 480, nome: '8 horas' },
]

export const AVISOS_PRONTOS = [
  'O jantar está na mesa',
  'O café está pronto',
  'Vamos sair em 10 minutos',
  'Chegou uma encomenda',
  'Preciso de uma ajuda aqui',
  'Hora de dormir',
]

/** Depois disto, um toque de sino não salta mais na tela; fica só no correio. */
export const SINO_ECOA = 30 * 60_000

const relogio = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
export const hora = (ms: number) => relogio.format(ms)

export type EstadoDaCoruja = 'enviada' | 'entregue' | 'lida'

export const estadoDa = (r: Recado): EstadoDaCoruja => (r.lidoEm ? 'lida' : r.entregueEm ? 'entregue' : 'enviada')

/** O que quem mandou vê embaixo do recado. */
export function andamento(r: Recado, agora: number): string {
  if (r.lidoEm) return `Lida ${haQuanto(r.lidoEm, agora)}`
  if (r.entregueEm) return `Entregue ${haQuanto(r.entregueEm, agora)}, ainda fechada`
  return 'A caminho'
}

/** As corujas que mudaram para melhor desde a última leitura, para contar a quem mandou. */
export function progressos(antes: Recado[], depois: Recado[], eu: MoradorId): Recado[] {
  return depois.filter((r) => {
    const velho = antes.find((q) => q.id === r.id)
    return r.de === eu && velho && estadoDa(velho) !== estadoDa(r)
  })
}

export const fechadas = (recados: Recado[], eu: MoradorId | undefined) => recados.filter((r) => r.para === eu && !r.aberto)

export const seloDe = (selos: Selo[], comodoId: ComodoId | undefined, agora: number) =>
  selos.find((s) => s.comodoId === comodoId && s.expiraEm > agora)
