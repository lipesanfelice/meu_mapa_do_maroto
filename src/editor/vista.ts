/** Que pedaço da planta aparece na tela, e de que tamanho. */
import type { Ponto } from '../tipos'
import { limitar, type Caixa } from '../casa/geometria'

export interface Vista {
  /** Ponto da planta (cm) no canto de cima à esquerda da tela. */
  x: number
  y: number
  /** Pixels por centímetro. */
  escala: number
}

export const ESCALA_MIN = 0.06
export const ESCALA_MAX = 3

export const paraPlanta = (v: Vista, p: Ponto): Ponto => ({ x: v.x + p.x / v.escala, y: v.y + p.y / v.escala })
export const paraTela = (v: Vista, p: Ponto): Ponto => ({ x: (p.x - v.x) * v.escala, y: (p.y - v.y) * v.escala })

/** Muda a escala deixando o ponto `cm` da planta exatamente sob o ponto `px` da tela. */
export function ancorar(cm: Ponto, px: Ponto, escala: number): Vista {
  const e = limitar(escala, ESCALA_MIN, ESCALA_MAX)
  return { x: cm.x - px.x / e, y: cm.y - px.y / e, escala: e }
}

export interface Margens {
  cima: number
  baixo: number
  lados: number
}

/** Mostra a caixa inteira, centrada no espaço livre entre as margens. */
export function enquadrar(caixa: Caixa, largura: number, altura: number, m: Margens, maxima = 0.9): Vista {
  const util = { l: Math.max(60, largura - m.lados * 2), a: Math.max(60, altura - m.cima - m.baixo) }
  const escala = limitar(Math.min(util.l / caixa.l, util.a / caixa.a), ESCALA_MIN, maxima)
  return ancorar(
    { x: caixa.x + caixa.l / 2, y: caixa.y + caixa.a / 2 },
    { x: largura / 2, y: m.cima + util.a / 2 },
    escala,
  )
}
