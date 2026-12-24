/**
 * Onde fica a faixa com o nome de cada pessoa. Tudo em pixels da tela, porque a
 * letra não cresce com o zoom. Garantia: duas faixas nunca se sobrepõem.
 */
import type { Caixa } from '../casa/geometria'
import type { Ponto } from '../tipos'

export interface Faixa {
  id: string
  /** Meio das pegadas da pessoa. */
  ancora: Ponto
  /** Raio que as pegadas ocupam em volta da âncora. */
  raio: number
  l: number
  a: number
  andando: boolean
  /** Caminha para o pé da tela: a faixa vai à frente, para não cobrir as pegadas. */
  desce?: boolean
}

/** Canto de cima à esquerda da faixa, contado a partir da âncora. */
export type Lugares = Map<string, Ponto>

const FOLGA = 3

const bate = (x: number, y: number, l: number, a: number, o: Caixa) =>
  x < o.x + o.l + FOLGA && x + l + FOLGA > o.x && y < o.y + o.a + FOLGA && y + a + FOLGA > o.y

/**
 * O ponto livre mais perto do ideal. Com caixas alinhadas, ele está sempre na
 * reta do ideal ou encostado na borda de algum obstáculo: basta testar esses.
 */
export function livreMaisPerto(ideal: Ponto, l: number, a: number, ocupados: Caixa[], area: Caixa | null): Ponto {
  const [x0, x1, y0, y1] = area ? [area.x, area.x + area.l - l, area.y, area.y + area.a - a] : [-Infinity, Infinity, -Infinity, Infinity]
  const alvo = { x: Math.max(x0, Math.min(x1, ideal.x)), y: Math.max(y0, Math.min(y1, ideal.y)) }
  if (!ocupados.some((o) => bate(alvo.x, alvo.y, l, a, o))) return alvo
  const xs = [alvo.x, ...ocupados.flatMap((o) => [o.x - l - FOLGA, o.x + o.l + FOLGA])].filter((x) => x >= x0 && x <= x1)
  const ys = [alvo.y, ...ocupados.flatMap((o) => [o.y - a - FOLGA, o.y + o.a + FOLGA])].filter((y) => y >= y0 && y <= y1)
  let melhor: Ponto | null = null
  let menor = Infinity
  for (const x of xs) {
    for (const y of ys) {
      const longe = (x - alvo.x) ** 2 + (y - alvo.y) ** 2
      if (longe >= menor || ocupados.some((o) => bate(x, y, l, a, o))) continue
      menor = longe
      melhor = { x, y }
    }
  }
  // Tela cheia: melhor passar da beirada do que cobrir outro nome.
  return melhor ?? livreMaisPerto(ideal, l, a, ocupados, null)
}

const caixaDas = ({ ancora, raio }: Faixa): Caixa => ({ x: ancora.x - raio, y: ancora.y - raio, l: raio * 2, a: raio * 2 })

interface Entorno {
  area: Caixa
  /** Botões por cima do mapa. */
  tapados: Caixa[]
  /** Nomes dos cômodos: melhor não cobrir, mas pode. */
  nomes: Caixa[]
}

/** Quem vem antes na lista escolhe primeiro; quem anda dá a vez a quem está parado. */
function emOrdem(faixas: Faixa[]) {
  return [...faixas.filter((f) => !f.andando), ...faixas.filter((f) => f.andando)]
}

/** O lugar de descanso de cada faixa: em cima, embaixo ou ao lado das pegadas. */
export function arrumar(faixas: Faixa[], { area, tapados, nomes }: Entorno): Lugares {
  const lugares: Lugares = new Map()
  const pes = faixas.map(caixaDas)
  const postas: Caixa[] = []
  for (const f of emOrdem(faixas)) {
    const { ancora: p, raio: r, l, a } = f
    const cima = { x: p.x - l / 2, y: p.y - r - a - FOLGA }
    const opcoes = [cima, { x: p.x - l / 2, y: p.y + r + FOLGA }, { x: p.x + r + FOLGA, y: p.y - a / 2 }, { x: p.x - r - l - FOLGA, y: p.y - a / 2 }]
    const ocupados = [...pes, ...tapados, ...postas]
    const cabe = (q: Ponto) =>
      q.x >= area.x && q.y >= area.y && q.x + l <= area.x + area.l && q.y + a <= area.y + area.a && !ocupados.some((o) => bate(q.x, q.y, l, a, o))
    const livre = f.andando ? undefined : opcoes.find((q) => cabe(q) && !nomes.some((o) => bate(q.x, q.y, l, a, o)))
    const q = livre ?? livreMaisPerto(f.desce ? opcoes[1]! : cima, l, a, ocupados, area)
    postas.push({ x: q.x, y: q.y, l, a })
    lugares.set(f.id, { x: q.x - p.x, y: q.y - p.y })
  }
  return lugares
}

/**
 * Um quadro do deslize entre onde as faixas estão e onde devem ficar. No caminho
 * elas se contornam em vez de se atravessar.
 */
export function deslizar(faixas: Faixa[], antes: Lugares, destino: Lugares, ms: number, area: Caixa): { lugares: Lugares; parou: boolean } {
  const k = 1 - Math.exp(-ms / 90)
  const lugares: Lugares = new Map()
  const postas: Caixa[] = []
  let parou = true
  for (const f of emOrdem(faixas)) {
    const alvo = destino.get(f.id)!
    const de = antes.get(f.id) ?? alvo
    const { ancora: p, l, a } = f
    const perto = Math.hypot(alvo.x - de.x, alvo.y - de.y) < 0.7
    const q = perto ? alvo : { x: de.x + (alvo.x - de.x) * k, y: de.y + (alvo.y - de.y) * k }
    let r = livreMaisPerto({ x: p.x + q.x, y: p.y + q.y }, l, a, postas, null)
    // Presa atrás de outra faixa: vai direto para o lugar dela.
    if (!perto && ms > 0 && Math.hypot(r.x - p.x - de.x, r.y - p.y - de.y) < 0.15) r = livreMaisPerto({ x: p.x + alvo.x, y: p.y + alvo.y }, l, a, postas, area)
    postas.push({ x: r.x, y: r.y, l, a })
    const lugar = { x: r.x - p.x, y: r.y - p.y }
    if (Math.hypot(alvo.x - lugar.x, alvo.y - lugar.y) >= 0.7) parou = false
    lugares.set(f.id, lugar)
  }
  return { lugares, parou }
}
