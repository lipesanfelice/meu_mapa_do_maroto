/**
 * Os animais da casa são enfeite: ou alguém pôs em um cômodo, à mão, ou passeiam
 * por um sorteio. O sorteio sai do relógio e do id, sem passar pelo banco: todos
 * veem o mesmo passeio, e ele não diz nada sobre onde o animal está de verdade.
 */
import type { Caixa } from '../casa/geometria'
import { caixaDaEscada, caixaDoComodo, caixaDoMovel, escadasDo } from '../casa/operacoes'
import { sorteio } from '../desenho/traco'
import { nomeNoComodo } from '../planta/nome'
import { haQuanto } from '../presenca/regras'
import type { Comodo, ComodoId, DadosDaCasa, Ponto, Tinta } from '../tipos'

export const ESPECIES = ['gato', 'cachorro', 'coelho', 'passaro', 'tartaruga', 'roedor'] as const
export type Especie = (typeof ESPECIES)[number]

export const NOME_DA_ESPECIE: Record<Especie, string> = {
  gato: 'Gato', cachorro: 'Cachorro', coelho: 'Coelho', passaro: 'Pássaro', tartaruga: 'Tartaruga', roedor: 'Roedor',
}

export const TAMANHO_DO_NOME_DO_ANIMAL = 16
export const MAXIMO_DE_ANIMAIS = 8

export interface Animal {
  id: string
  nome: string
  especie: Especie
  tinta: Tinta
  /** null: passeia. */
  comodoId: ComodoId | null
  /** Quando foi posto à mão. */
  postoEm: number | null
}

export function sementeDoTexto(t: string): number {
  let h = 2166136261
  for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619)
  return h >>> 0
}

const MINUTO = 60_000
/** De quanto em quanto tempo cada um muda de lugar. */
const RITMO: Record<Especie, number> = { gato: 4, cachorro: 3, coelho: 3, passaro: 2, tartaruga: 9, roedor: 2 }

/** Em que cômodo o passeio está agora. Muda de lugar em horas diferentes para cada animal. */
export function passeio(a: Pick<Animal, 'id' | 'especie'>, comodos: Comodo[], agora: number): { comodo: Comodo; volta: number } | null {
  if (!comodos.length) return null
  const semente = sementeDoTexto(a.id)
  const ritmo = RITMO[a.especie] * MINUTO
  const volta = Math.floor((agora + (semente % ritmo)) / ritmo)
  const r = sorteio(semente ^ Math.imul(volta, 2654435761))
  // Em ordem de id: a lista pode chegar em ordens diferentes.
  const lista = [...comodos].sort((p, q) => (p.id < q.id ? -1 : 1))
  return { comodo: lista[Math.floor(r() * lista.length)]!, volta }
}

/** Onde o animal está no mapa: o cômodo em que foi posto, se ainda existe, ou o do passeio. */
export function ondeEsta(a: Animal, comodos: Comodo[], agora: number): { comodo: Comodo; volta: number; posto: boolean } | null {
  const posto = comodos.find((c) => c.id === a.comodoId)
  if (posto) return { comodo: posto, volta: 0, posto: true }
  const p = passeio(a, comodos, agora)
  return p && { ...p, posto: false }
}

const cruzam = (a: Caixa, b: Caixa) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.a && b.y < a.y + a.a

/**
 * Um canto livre do cômodo: longe dos móveis, do nome e de quem está nele. Se
 * alguém chega e para ali, o próximo canto da fila serve, e o animal sai da frente.
 */
export function cantoLivre(d: DadosDaCasa, comodo: Comodo, lado: number, semente: number, ocupados: Caixa[]): Ponto {
  const sala = caixaDoComodo(comodo)
  const moveis = [...d.moveis.filter((m) => m.andarId === comodo.andarId).map(caixaDoMovel), ...escadasDo(d, comodo.andarId).map(caixaDaEscada)]
  const nome = nomeNoComodo(comodo, 34 / (lado / 0.8), moveis).caixa
  const r = sorteio(semente)
  const folga = Math.min(lado * 0.65, sala.l * 0.4, sala.a * 0.4)
  let melhor: Ponto = { x: sala.x + sala.l / 2, y: sala.y + sala.a / 2 }
  let menor = Infinity
  for (let i = 0; i < 28; i++) {
    const p = { x: Math.round(sala.x + folga + r() * (sala.l - folga * 2)), y: Math.round(sala.y + folga + r() * (sala.a - folga * 2)) }
    const c = { x: p.x - lado / 2, y: p.y - lado / 2, l: lado, a: lado }
    const custo = ocupados.filter((o) => cruzam(o, c)).length * 5 + moveis.filter((o) => cruzam(o, c)).length * 2 + (cruzam(nome, c) ? 3 : 0)
    if (custo < menor) [melhor, menor] = [p, custo]
    if (!custo) break
  }
  return melhor
}

/** O que o mapa diz ao tocar em um animal. */
export const explicar = (a: Animal, posto: boolean, agora: number) =>
  posto && a.postoEm !== null ? `${a.nome}: posto à mão ${haQuanto(a.postoEm, agora)}` : `${a.nome} passeia de enfeite: não é a posição real`
