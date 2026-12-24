/**
 * Como a tinta corre pelo papel na abertura. Tudo aqui é cálculo puro: quem
 * desenha é Abertura.tsx. O tempo vai de 0 (toque) a 1 (folha toda revelada).
 */
import { curvaAberta, curvaFechada, sorteio, type Sorteio } from '../desenho/traco'
import type { Ponto } from '../tipos'

const PONTAS = 88

export interface Gota {
  centro: Ponto
  inicio: number
  raioFinal: number
  /** O papel absorve mais depressa em algumas direções: um fator por ponta. */
  fibras: number[]
}

export interface Veio {
  d: string
  espessura: number
  /** Distância percorrida até o começo e o fim do veio, de 0 a 1 do alcance. */
  de: number
  ate: number
}

function sortearFibras(r: Sorteio): number[] {
  const ondas = [
    [2, 0.07],
    [3, 0.08],
    [5, 0.07],
    [9, 0.05],
    [14, 0.04],
    [23, 0.025],
  ].map(([frequencia, forca]) => ({ frequencia: frequencia!, forca: forca!, fase: r() * Math.PI * 2 }))
  return Array.from({ length: PONTAS }, (_, i) => {
    const angulo = (i / PONTAS) * Math.PI * 2
    return ondas.reduce((soma, o) => soma + o.forca * Math.sin(angulo * o.frequencia + o.fase), 1)
  })
}

/** A gota cai (salto curto) e depois se alastra cada vez mais depressa. */
export function avanco(t: number): number {
  const queda = 1 - (1 - Math.min(1, t * 7)) ** 3
  return 0.075 * queda + 0.925 * Math.max(0, (t - 0.1) / 0.9) ** 1.7
}

/** Distância do ponto ao canto mais longe da folha. */
export function alcanceAte(origem: Ponto, largura: number, altura: number): number {
  return Math.hypot(Math.max(origem.x, largura - origem.x), Math.max(origem.y, altura - origem.y))
}

/** Momento em que a mancha principal chega a uma certa fração do alcance. */
export function momentoDaChegada(fracao: number): number {
  for (let t = 0; t < 1; t += 0.01) if (avanco(t) >= fracao) return t
  return 1
}

/** A primeira gota é a do toque e cobre a folha toda; as outras são respingos. */
export function criarGotas(origem: Ponto, largura: number, altura: number, semente: number): Gota[] {
  const r = sorteio(semente)
  const alcance = alcanceAte(origem, largura, altura)
  const fibras = sortearFibras(r)
  // A suavização da curva encurta as pontas um pouco: 6% de folga garante os cantos.
  const gotas: Gota[] = [
    { centro: origem, inicio: 0, raioFinal: (alcance / Math.min(...fibras)) * 1.06, fibras },
  ]
  for (let i = 0; i < 11; i++) {
    const centro = { x: r() * largura, y: r() * altura }
    const distancia = Math.hypot(centro.x - origem.x, centro.y - origem.y)
    if (distancia < 90) continue
    gotas.push({
      centro,
      // Até 0.5, para o respingo ter tempo de secar antes do fim.
      inicio: Math.min(0.5, Math.max(0.12, momentoDaChegada(distancia / alcance) - 0.2 - r() * 0.12)),
      raioFinal: 40 + r() * 90,
      fibras: sortearFibras(r),
    })
  }
  return gotas
}

export function raioDaGota(gota: Gota, indice: number, t: number): number {
  if (indice === 0) return gota.raioFinal * avanco(t)
  const idade = Math.max(0, Math.min(1, (t - gota.inicio) / 0.4))
  return gota.raioFinal * (1 - (1 - idade) ** 2)
}

export function contornoDaGota({ centro, fibras }: Gota, raio: number): string {
  return curvaFechada(
    fibras.map((fibra, i) => {
      const angulo = (i / PONTAS) * Math.PI * 2
      return { x: centro.x + Math.cos(angulo) * raio * fibra, y: centro.y + Math.sin(angulo) * raio * fibra }
    }),
  )
}

/** Fios de tinta que correm pelas fibras à frente da mancha, ramificando. */
export function criarVeios(origem: Ponto, alcance: number, semente: number): Veio[] {
  const r = sorteio(semente)
  const veios: Veio[] = []
  const passo = Math.max(16, alcance / 44)

  const correr = (inicio: Ponto, angulo: number, percorrido: number, espessura: number, limite: number) => {
    const pontos = [inicio]
    let { x, y } = inicio
    let distancia = percorrido
    let direcao = angulo
    while (distancia < limite) {
      direcao += (r() - 0.5) * 1.05
      // Puxa de volta para fora, senão o fio se enrola.
      direcao += Math.sin(angulo - direcao) * 0.25
      x += Math.cos(direcao) * passo
      y += Math.sin(direcao) * passo
      distancia += passo
      pontos.push({ x, y })
      if (espessura > 0.45 && r() < 0.2 && veios.length < 90) {
        const lado = r() < 0.5 ? -1 : 1
        const resto = limite - distancia
        correr({ x, y }, direcao + lado * (0.45 + r() * 0.5), distancia, espessura * 0.6, distancia + resto * (0.2 + r() * 0.5))
      }
    }
    if (pontos.length > 2) {
      veios.push({ d: curvaAberta(pontos), espessura, de: percorrido / alcance, ate: distancia / alcance })
    }
  }

  const principais = 15
  for (let i = 0; i < principais; i++) {
    const angulo = ((i + r() * 0.8) / principais) * Math.PI * 2
    correr(origem, angulo, 0, 0.9 + r() * 0.8, alcance * (0.25 + r() * 0.5))
  }
  return veios
}
