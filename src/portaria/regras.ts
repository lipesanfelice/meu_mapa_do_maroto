/**
 * Quem olha a casa de fora: visitas, com hora para acabar, e quadros na parede.
 * Nenhum dos dois é morador. Só tipos e funções puras.
 */
import type { Selo } from '../correio/regras'
import type { EscolhaDeTema } from '../epoca/epoca'
import type { CasaId, ComodoId, DadosDaCasa, EstiloDePegada, Morador, MoradorId, Presenca, Tinta } from '../tipos'
import type { Animal } from '../vivo/animais'
import type { Cidade } from '../vivo/vivo'

export type TipoDeOlhar = 'quadro' | 'visita'

export interface Visita {
  id: string
  nome: string
  tinta: Tinta
  pegada: EstiloDePegada
  /** Onde a própria visita disse que está. */
  comodoId: ComodoId | null
  comodoEm: number | null
  /** null: quem lê não precisa saber. */
  acabaEm: number | null
}

export interface Quadro {
  id: string
  nome: string
  vistoEm: number
}

export interface LinkDeFora {
  id: string
  tipo: TipoDeOlhar
  nome: string | null
  acabaEm: number
}

/** O que os moradores sabem. `links`, só o dono. */
export interface Portaria {
  tema: EscolhaDeTema
  visitas: Visita[]
  quadros: Quadro[]
  links: LinkDeFora[]
}

export interface LinkAberto {
  tipo: TipoDeOlhar
  casa: string
  nome: string | null
  acabaEm: number
}

export interface PessoaNoMapa {
  morador: Morador
  presenca: Presenca
  visita?: boolean
}

/** Tudo o que o banco conta a quem olha de fora. */
export interface Vista {
  eu: { id: string; tipo: TipoDeOlhar; nome: string; acabaEm: number | null }
  casa: string
  versao: number
  dados: DadosDaCasa
  pessoas: PessoaNoMapa[]
  visitas: Visita[]
  selos: Selo[]
  cidade: Cidade | null
  animais: Animal[]
  tema: EscolhaDeTema
}

/** No mapa, a visita é desenhada como uma pessoa. Quem ainda não marcou um cômodo não aparece. */
export function visitasNoMapa(visitas: Visita[], agora: number): PessoaNoMapa[] {
  return visitas.flatMap((v) => {
    if (!v.comodoId || !v.comodoEm || (v.acabaEm !== null && v.acabaEm <= agora)) return []
    const id = v.id as MoradorId
    return [{
      morador: { id, casaId: 'de-fora' as CasaId, nome: v.nome, tinta: v.tinta, pegada: v.pegada, papel: 'morador' },
      presenca: { moradorId: id, situacao: 'em_casa', comodoId: v.comodoId, comodoEm: v.comodoEm, vistoEm: v.comodoEm },
      visita: true,
    }]
  })
}

/** Acha o convite em um link colado inteiro. O código sozinho vale para quem o pediu. */
export function lerLink(texto: string, padrao: TipoDeOlhar): { tipo: TipoDeOlhar; segredo: string } | null {
  const [, tipo, segredo] = /(?:#\/(quadro|visita)\/)?([0-9a-f]{64})\s*$/i.exec(texto) ?? []
  return segredo ? { tipo: (tipo?.toLowerCase() as TipoDeOlhar) ?? padrao, segredo: segredo.toLowerCase() } : null
}

/** Segundos até tentar de novo: logo no começo, e depois sem martelar o servidor. */
export const ESPERAS = [3, 6, 12, 25, 60]
export const esperaDa = (falhas: number) => ESPERAS[Math.min(falhas, ESPERAS.length) - 1]! * 1000

/** "até 18:00", "até sábado, 18:00" ou "até 3 de jan., 18:00". */
export function ateQuando(em: number, agora: number): string {
  const d = new Date(em)
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  if (d.toDateString() === new Date(agora).toDateString()) return `até ${hora}`
  const perto = em - agora < 6 * 86_400_000
  return `até ${d.toLocaleDateString('pt-BR', perto ? { weekday: 'long' } : { day: 'numeric', month: 'short' })}, ${hora}`
}
