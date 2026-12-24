/** Onde cada pessoa fica parada dentro de um cômodo. */
import type { Caixa } from '../casa/geometria'
import type { Ponto } from '../tipos'

export interface Vagas {
  /** Lado do quadrado de cada pessoa, em cm. Encolhe quando o cômodo enche. */
  lado: number
  /** Do melhor lugar para o pior. */
  pontos: Ponto[]
}

const BEIRA = 10

const tapado = (c: Caixa, por: Caixa) => {
  const l = Math.min(c.x + c.l, por.x + por.l) - Math.max(c.x, por.x)
  const a = Math.min(c.y + c.a, por.y + por.a) - Math.max(c.y, por.y)
  return l > 0 && a > 0 ? (l * a) / (c.l * c.a) : 0
}

/**
 * Divide o cômodo em quadrados e põe na frente os que ficam no chão livre, perto
 * do pé do cômodo, longe do nome e sem barrar as portas. O primeiro lugar não muda quando chega mais
 * gente: quem já estava não sai de onde está, a menos que falte espaço.
 */
export function vagasDoComodo(sala: Caixa, gente: number, tamanho: number, moveis: Caixa[], nome: Caixa | null, portas: Caixa[] = []): Vagas {
  const util = { l: sala.l - BEIRA * 2, a: sala.a - BEIRA * 2 }
  let lado = Math.min(tamanho, sala.a * 0.42, sala.l * 0.8)
  const cabem = () => Math.floor(util.l / lado) * Math.floor(util.a / lado)
  while (cabem() < Math.max(1, gente)) lado *= 0.92
  const colunas = Math.floor(util.l / lado)
  const linhas = Math.floor(util.a / lado)
  const vagas: { ponto: Ponto; custo: number }[] = []
  for (let i = 0; i < colunas; i++) {
    for (let j = 0; j < linhas; j++) {
      const ponto = {
        x: sala.x + BEIRA + (i + 0.5) * (util.l / colunas),
        y: sala.y + sala.a - BEIRA - (j + 0.5) * lado,
      }
      const quadro = { x: ponto.x - lado / 2, y: ponto.y - lado / 2, l: lado, a: lado }
      const longe = Math.hypot(ponto.x - sala.x - sala.l / 2, sala.y + sala.a - BEIRA - lado / 2 - ponto.y) / lado
      const emMovel = moveis.reduce((soma, m) => soma + tapado(quadro, m), 0)
      const naPorta = portas.reduce((soma, p) => soma + tapado(quadro, p), 0)
      vagas.push({ ponto, custo: longe * 0.6 + emMovel * 6 + naPorta * 4 + (nome ? tapado(quadro, nome) * 9 : 0) })
    }
  }
  return { lado, pontos: vagas.sort((a, b) => a.custo - b.custo).map((v) => v.ponto) }
}
