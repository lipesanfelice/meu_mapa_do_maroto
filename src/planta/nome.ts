/** Onde escrever o nome de cada cômodo. */
import type { Caixa } from '../casa/geometria'
import { caixaDoComodo } from '../casa/operacoes'
import type { Comodo } from '../tipos'

/** Largura média de uma letra na IM Fell itálica, em relação ao corpo. */
const LETRA = 0.5

/** Tamanho de um par de pegadas na tela, em pixels, com a casa toda à vista. */
export const PEGADA_NA_TELA = 34

/** Uma linha ou duas: a quebra no espaço que deixa as duas mais parecidas. */
function quebrar(nome: string): string[] | null {
  const espacos = [...nome.matchAll(/ /g)].map((m) => m.index)
  const maior = (i: number) => Math.max(i, nome.length - i - 1)
  const onde = espacos.sort((a, b) => maior(a) - maior(b))[0]
  return onde === undefined ? null : [nome.slice(0, onde), nome.slice(onde + 1)]
}

export const ENTRELINHA = 1.02

export function nomeNoComodo(comodo: Comodo, escala: number, obstaculos: Caixa[]): { tamanho: number; caixa: Caixa; linhas: string[] } {
  const sala = caixaDoComodo(comodo)
  const querido = Math.min(sala.a * 0.4, Math.max(36, 15 / escala))
  const cabeEm = (letras: number) => (sala.l - 24) / (letras * LETRA)
  let linhas = [comodo.nome]
  let tamanho = Math.min(cabeEm(comodo.nome.length), querido)
  // Só quebra o nome que ficaria miúdo em uma linha.
  const duas = tamanho < querido * 0.75 && quebrar(comodo.nome)
  if (duas) {
    const maior = Math.min(cabeEm(Math.max(duas[0]!.length, duas[1]!.length)), sala.a * 0.24, querido)
    if (maior > tamanho * 1.15) [linhas, tamanho] = [duas, maior]
  }
  const letras = Math.max(...linhas.map((t) => t.length))
  const a = tamanho * (1 + (linhas.length - 1) * ENTRELINHA)
  // No pé do cômodo costumam ficar as pegadas de quem está nele; o nome deixa esse lugar livre.
  const pe = Math.min(PEGADA_NA_TELA / escala, sala.a * 0.42, sala.l * 0.8)
  const pegadas = { x: sala.x + (sala.l - pe) / 2, y: sala.y + sala.a - 12 - pe, l: pe, a: pe }
  const l = letras * LETRA * tamanho + 12
  const { x, y } = lugarDoNome(sala, obstaculos, pegadas, l, a)
  return { tamanho, linhas, caixa: { x: x - l / 2, y: y - a / 2, l, a } }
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
