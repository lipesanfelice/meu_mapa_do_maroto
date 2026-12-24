/** Onde escrever o nome de cada cômodo. */
import type { Caixa } from '../casa/geometria'
import { caixaDoComodo } from '../casa/operacoes'
import type { Comodo } from '../tipos'

/** Largura média de uma letra na IM Fell itálica, em relação ao corpo. */
const LETRA = 0.5

/** Tamanho de um par de pegadas na tela, em pixels, com a casa toda à vista. */
export const PEGADA_NA_TELA = 34

export function nomeNoComodo(comodo: Comodo, escala: number, obstaculos: Caixa[]): { tamanho: number; caixa: Caixa } {
  const sala = caixaDoComodo(comodo)
  const cabeEm = (sala.l - 24) / (comodo.nome.length * LETRA)
  const tamanho = Math.min(cabeEm, sala.a * 0.4, Math.max(36, 15 / escala))
  // No pé do cômodo costumam ficar as pegadas de quem está nele; o nome deixa esse lugar livre.
  const pe = Math.min(PEGADA_NA_TELA / escala, sala.a * 0.42, sala.l * 0.8)
  const pegadas = { x: sala.x + (sala.l - pe) / 2, y: sala.y + sala.a - 12 - pe, l: pe, a: pe }
  const l = comodo.nome.length * LETRA * tamanho + 12
  const { x, y } = lugarDoNome(sala, obstaculos, pegadas, l, tamanho)
  return { tamanho, caixa: { x: x - l / 2, y: y - tamanho / 2, l, a: tamanho } }
}

/** Procura no cômodo um lugar para o nome que atrapalhe menos os móveis. */
function lugarDoNome(sala: Caixa, obstaculos: Caixa[], pegadas: Caixa, l: number, a: number) {
  const perto = obstaculos.filter((o) => o.x < sala.x + sala.l && o.x + o.l > sala.x && o.y < sala.y + sala.a && o.y + o.a > sala.y)
  const meio = { x: sala.x + sala.l / 2, y: sala.y + sala.a / 2 }
  let melhor = meio
  if (!perto.length) return melhor
  // Cobrir um móvel atrapalha sempre; cobrir o lugar das pegadas, só com gente no cômodo.
  const pesos: [Caixa, number][] = [...perto.map((o): [Caixa, number] => [o, 1]), [pegadas, 0.3]]
  let menor = Infinity
  const folgaX = Math.max(0, sala.l / 2 - l / 2 - 14)
  const folgaY = Math.max(0, sala.a / 2 - a / 2 - 14)
  for (let i = -4; i <= 4; i++) {
    for (let j = -6; j <= 6; j++) {
      const p = { x: meio.x + (folgaX * i) / 4, y: meio.y + (folgaY * j) / 6 }
      let custo = Math.hypot(p.x - meio.x, p.y - meio.y) * 0.25
      for (const [o, peso] of pesos) {
        const emX = Math.min(o.x + o.l, p.x + l / 2) - Math.max(o.x, p.x - l / 2)
        const emY = Math.min(o.y + o.a, p.y + a / 2) - Math.max(o.y, p.y - a / 2)
        if (emX > 0 && emY > 0) custo += (peso * emX * emY) / 8
      }
      if (custo < menor) {
        menor = custo
        melhor = p
      }
    }
  }
  return melhor
}
