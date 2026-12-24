/** Transforma um caminho em pegadas alternadas, viradas para onde a pessoa vai. */
import { limitar } from '../casa/geometria'
import type { Ponto } from '../tipos'
import type { Trecho } from './rota'

/** Um caminho com a distância acumulada em cada ponto, através dos andares. */
export interface Caminho {
  trechos: (Trecho & { marcos: number[]; de: number; ate: number })[]
  total: number
}

export function medirCaminho(trechos: Trecho[]): Caminho {
  let total = 0
  const medidos = trechos.map((t) => {
    const de = total
    const marcos = t.pontos.map((p, i) => {
      const q = t.pontos[i - 1]
      if (q) total += Math.hypot(p.x - q.x, p.y - q.y)
      return total
    })
    return { ...t, marcos, de, ate: total }
  })
  return { trechos: medidos, total }
}

export interface Posicao extends Ponto {
  andarId: Trecho['andarId']
  /** Graus, no sentido horário: 0 aponta para o alto da planta. */
  angulo: number
}

function noTrecho(t: Caminho['trechos'][number], s: number): Ponto {
  let i = 1
  while (i < t.marcos.length - 1 && t.marcos[i]! < s) i++
  const [a, b] = [t.pontos[i - 1]!, t.pontos[i] ?? t.pontos[i - 1]!]
  const [de, ate] = [t.marcos[i - 1]!, t.marcos[i] ?? t.marcos[i - 1]!]
  const k = ate > de ? limitar((s - de) / (ate - de), 0, 1) : 0
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }
}

/** Onde a pessoa está depois de andar `s` centímetros. */
export function posicaoEm(c: Caminho, s: number): Posicao {
  const aqui = limitar(s, 0, c.total)
  const t = c.trechos.find((q) => aqui <= q.ate) ?? c.trechos.at(-1)!
  const p = noTrecho(t, aqui)
  // Olha um pouco para trás e para a frente: a pegada gira aos poucos na curva.
  const a = noTrecho(t, Math.max(t.de, aqui - 14))
  const b = noTrecho(t, Math.min(t.ate, aqui + 14))
  return { ...p, andarId: t.andarId, angulo: (Math.atan2(b.x - a.x, a.y - b.y) * 180) / Math.PI }
}

export interface Pisada extends Posicao {
  /** 1 é o pé direito; -1, o esquerdo. */
  pe: 1 | -1
}

/** A pegada de número `n`. `abertura` é a distância de cada pé até a linha do caminho. */
export function pisadaEm(c: Caminho, n: number, passo: number, abertura: number): Pisada {
  const p = posicaoEm(c, n * passo)
  const pe = n % 2 ? 1 : -1
  const g = (p.angulo * Math.PI) / 180
  return { ...p, pe, x: p.x + Math.cos(g) * abertura * pe, y: p.y + Math.sin(g) * abertura * pe }
}
