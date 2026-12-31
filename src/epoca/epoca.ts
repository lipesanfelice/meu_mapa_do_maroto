/**
 * Temas de época. Para criar outro, acrescente-o a EPOCAS, desenhe-o em Festa.tsx
 * e inclua o nome dele na tabela `epocas` do banco. Só funções puras.
 */
import { MEIA_PAREDE, paredesDe } from '../casa/geometria'
import { caixaDoComodo, caixaDoMovel, comodosDo } from '../casa/operacoes'
import { sorteio } from '../desenho/traco'
import { vagasDoComodo } from '../mapa/vagas'
import { trechosCheios } from '../planta/PlantaDoAndar'
import { nomeNoComodo } from '../planta/nome'
import { LADO_DE_FORA, type AndarId, type DadosDaCasa, type Ponto, type TipoDeComodo } from '../tipos'
import { cantoLivre } from '../vivo/animais'
import type { Tempo } from '../vivo/ceu'

export const TEMAS = ['natal'] as const
export type Tema = (typeof TEMAS)[number]
/** O que o dono escolheu para a casa. null: seguir o calendário. */
export type EscolhaDeTema = Tema | 'nenhum' | null

interface Epoca {
  nome: string
  /** Mês e dia, os dois incluídos. Pode atravessar o ano. */
  de: [number, number]
  ate: [number, number]
}

export const EPOCAS: Record<Tema, Epoca> = {
  natal: { nome: 'Natal', de: [12, 1], ate: [1, 6] },
}

const numero = ([mes, dia]: [number, number]) => mes * 100 + dia

/** O tema do dia, pelo calendário do aparelho. */
export function temaDoDia(agora: number): Tema | null {
  const d = new Date(agora)
  const hoje = numero([d.getMonth() + 1, d.getDate()])
  return TEMAS.find((t) => {
    const [de, ate] = [numero(EPOCAS[t].de), numero(EPOCAS[t].ate)]
    return de <= ate ? hoje >= de && hoje <= ate : hoje >= de || hoje <= ate
  }) ?? null
}

export const temaDaCasa = (escolha: EscolhaDeTema, agora: number): Tema | null =>
  escolha === 'nenhum' ? null : escolha ?? temaDoDia(agora)

const COM_AGUA = new Set<Tempo | null>(['garoa', 'chuva', 'trovoada', 'neve'])
/** Com chuva ou neve de verdade no céu, a de enfeite não cai. */
export const nevaDeEnfeite = (tema: Tema | null, tempo: Tempo | null) => tema === 'natal' && !COM_AGUA.has(tempo)

/* ---- Onde vão as luzes, a neve, a guirlanda e a árvore ---- */

export interface Lampada extends Ponto {
  /** Para onde ela aponta, em graus: sempre para fora da casa. */
  angulo: number
  cor: number
}

export interface Enfeite {
  fio: string
  lampadas: Lampada[]
  /** Montinhos de neve no alto das paredes de cima. */
  neve: string[]
  guirlandas: Ponto[]
}

/** Tudo em cm, na planta. `tamanho`: o lado das pegadas, para os enfeites não sumirem de longe. */
export function enfeitar(d: DadosDaCasa, andarId: AndarId, tamanho: number): Enfeite {
  const comodos = comodosDo(d, andarId)
  const portas = d.portas.filter((p) => p.andarId === andarId)
  const caixas = new Map(comodos.map((c) => [c.id, caixaDoComodo(c)]))
  const passo = tamanho * 1.15
  const recuo = MEIA_PAREDE + tamanho * 0.1
  const barriga = tamanho * 0.18
  const n = (v: number) => v.toFixed(1)
  const lampadas: Lampada[] = []
  const neve: string[] = []
  let fio = ''

  for (const parede of paredesDe(comodos)) {
    if (parede.lados.length !== 1) continue
    const sala = caixas.get(parede.lados[0])!
    const { emPe, fixo } = parede
    const lado = fixo <= (emPe ? sala.x : sala.y) ? -1 : 1
    const em = (s: number, longe: number): Ponto => (emPe ? { x: fixo + lado * longe, y: s } : { x: s, y: fixo + lado * longe })
    const angulo = emPe ? (lado === 1 ? 90 : -90) : lado === 1 ? 180 : 0
    for (const [de, ate] of trechosCheios(parede, portas)) {
      const comprimento = ate - de
      if (comprimento < passo * 0.6) continue
      const voltas = Math.max(1, Math.round(comprimento / passo))
      const k = comprimento / voltas
      const comeco = em(de, recuo)
      fio += `M${n(comeco.x)} ${n(comeco.y)}`
      for (let i = 0; i < voltas; i++) {
        const [meio, fim] = [em(de + (i + 0.5) * k, recuo + barriga * 2), em(de + (i + 1) * k, recuo)]
        fio += `Q${n(meio.x)} ${n(meio.y)} ${n(fim.x)} ${n(fim.y)}`
        lampadas.push({ ...em(de + (i + 0.5) * k, recuo + barriga), angulo, cor: lampadas.length % 4 })
      }
      if (!emPe && lado === -1) neve.push(montinho(de, ate, fixo - MEIA_PAREDE + 2, tamanho))
    }
  }

  const guirlandas = portas.filter((p) => p.liga[1] === LADO_DE_FORA).map((p) => {
    const sala = caixas.get(p.liga[0])
    const longe = tamanho * 0.42
    if (!sala) return p.centro
    return p.angulo === 90
      ? { x: p.centro.x + (p.centro.x <= sala.x ? -longe : longe), y: p.centro.y }
      : { x: p.centro.x, y: p.centro.y + (p.centro.y <= sala.y ? -longe : longe) }
  })
  return { fio, lampadas, neve, guirlandas }
}

/** Uma árvore por casa, na primeira sala. */
export const lugarDaArvore = (d: DadosDaCasa, andarId: AndarId, tamanho: number) => lugarNoComodo(d, andarId, tamanho, 'sala', 24)
/** E, no Ano Novo, um par de taças na primeira cozinha. */
export const lugarDasTacas = (d: DadosDaCasa, andarId: AndarId, tamanho: number) => lugarNoComodo(d, andarId, tamanho, 'cozinha', 31)

/** Um canto livre do primeiro cômodo desse tipo, fora do lugar de quem chega primeiro. */
function lugarNoComodo(d: DadosDaCasa, andarId: AndarId, tamanho: number, tipo: TipoDeComodo, semente: number): Ponto | null {
  const sala = d.comodos.find((c) => c.tipo === tipo)
  if (sala?.andarId !== andarId) return null
  const moveis = d.moveis.filter((m) => m.andarId === andarId).map(caixaDoMovel)
  const portas = d.portas.filter((p) => p.liga.includes(sala.id)).map(({ centro: c, largura: v }) => ({ x: c.x - v * 0.8, y: c.y - v * 0.8, l: v * 1.6, a: v * 1.6 }))
  const { lado, pontos } = vagasDoComodo(caixaDoComodo(sala), 1, tamanho, moveis, nomeNoComodo(sala, 34 / tamanho, moveis).caixa, portas)
  const pessoa = { x: pontos[0]!.x - lado / 2, y: pontos[0]!.y - lado / 2, l: lado, a: lado }
  return cantoLivre(d, sala, tamanho * 1.2, semente, [pessoa, ...portas])
}

/** Neve acumulada sobre uma parede, de `de` a `ate`. */
function montinho(de: number, ate: number, y: number, tamanho: number): string {
  const r = sorteio(Math.round(de * 7 + ate * 3 + y))
  const n = Math.max(2, Math.round((ate - de) / (tamanho * 0.9)))
  const k = (ate - de) / n
  let d = `M${de} ${y}`
  for (let i = 0; i < n; i++) {
    const alto = tamanho * (0.12 + r() * 0.12)
    d += `Q${(de + (i + 0.5) * k).toFixed(1)} ${(y - alto * 2).toFixed(1)} ${(de + (i + 1) * k).toFixed(1)} ${(y - (i === n - 1 ? 0 : tamanho * 0.03)).toFixed(1)}`
  }
  return `${d}Z`
}
