/**
 * A "pena" do mapa: funções puras que devolvem o atributo `d` de um <path>.
 * O tremor vem de uma semente, então o mesmo desenho sai sempre igual.
 */
import type { Ponto } from '../tipos'

export type Sorteio = () => number

/** Gerador pseudoaleatório (mulberry32): mesma semente, mesma sequência. */
export function sorteio(semente: number): Sorteio {
  let s = semente >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const n = (v: number) => Math.round(v * 10) / 10

/** Curva suave que passa pelo meio de cada par de pontos vizinhos. */
export function curvaFechada(pontos: Ponto[]): string {
  const total = pontos.length
  const meio = (i: number) => {
    const a = pontos[i % total]!
    const b = pontos[(i + 1) % total]!
    return `${n((a.x + b.x) / 2)} ${n((a.y + b.y) / 2)}`
  }
  let d = `M${meio(total - 1)}`
  for (let i = 0; i < total; i++) {
    d += `Q${n(pontos[i]!.x)} ${n(pontos[i]!.y)} ${meio(i)}`
  }
  return `${d}Z`
}

export function curvaAberta(pontos: Ponto[]): string {
  const [primeiro, ...resto] = pontos
  if (!primeiro) return ''
  let d = `M${n(primeiro.x)} ${n(primeiro.y)}`
  resto.forEach((p, i) => {
    const proximo = resto[i + 1]
    d += proximo
      ? `Q${n(p.x)} ${n(p.y)} ${n((p.x + proximo.x) / 2)} ${n((p.y + proximo.y) / 2)}`
      : `L${n(p.x)} ${n(p.y)}`
  })
  return d
}

interface OpcoesDeLinha {
  /** Desvio máximo da mão, em unidades do desenho. */
  tremor?: number
  /** Quanto a linha passa das pontas, como num esboço a régua. */
  sobra?: number
  /** Distância entre um desvio e outro. */
  passo?: number
}

/** Uma reta feita à mão, de `a` até `b`. */
export function linha(
  a: Ponto,
  b: Ponto,
  r: Sorteio,
  { tremor = 1.2, sobra = 0, passo = 34 }: OpcoesDeLinha = {},
): string {
  const comprimento = Math.hypot(b.x - a.x, b.y - a.y) || 1
  const ux = (b.x - a.x) / comprimento
  const uy = (b.y - a.y) / comprimento
  const antes = sobra * r()
  const depois = sobra * r()
  const partes = Math.max(2, Math.round(comprimento / passo))
  const pontos: Ponto[] = []
  for (let i = 0; i <= partes; i++) {
    const s = -antes + ((comprimento + antes + depois) * i) / partes
    const desvio = (r() - 0.5) * 2 * tremor * (i === 0 || i === partes ? 0.4 : 1)
    pontos.push({ x: a.x + ux * s - uy * desvio, y: a.y + uy * s + ux * desvio })
  }
  return curvaAberta(pontos)
}

/** Linhas ligando os pontos; cada lado é um risco separado. */
export function poligono(pontos: Ponto[], r: Sorteio, opcoes?: OpcoesDeLinha, fechar = true): string {
  const lados = fechar ? pontos.length : pontos.length - 1
  let d = ''
  for (let i = 0; i < lados; i++) {
    d += linha(pontos[i]!, pontos[(i + 1) % pontos.length]!, r, opcoes)
  }
  return d
}

export function cantos(x: number, y: number, largura: number, altura: number): Ponto[] {
  return [
    { x, y },
    { x: x + largura, y },
    { x: x + largura, y: y + altura },
    { x, y: y + altura },
  ]
}

export function retangulo(
  x: number,
  y: number,
  largura: number,
  altura: number,
  r: Sorteio,
  opcoes?: OpcoesDeLinha,
): string {
  return poligono(cantos(x, y, largura, altura), r, opcoes)
}

/** Contorno fechado e irregular: manchas, copas de árvore, selos. */
export function mancha(
  cx: number,
  cy: number,
  raio: number,
  r: Sorteio,
  irregularidade = 0.12,
  pontas = 14,
  achatamento = 1,
): string {
  const giro = r() * Math.PI
  return curvaFechada(
    Array.from({ length: pontas }, (_, i) => {
      const angulo = giro + (i / pontas) * Math.PI * 2
      const k = raio * (1 + (r() - 0.5) * 2 * irregularidade)
      return { x: cx + Math.cos(angulo) * k, y: cy + Math.sin(angulo) * k * achatamento }
    }),
  )
}

/** Arco de círculo à mão; ângulos em graus, 0 à direita, crescendo no sentido horário. */
export function arco(
  cx: number,
  cy: number,
  raio: number,
  de: number,
  ate: number,
  r: Sorteio,
  tremor = 0.6,
): string {
  const volta = Math.abs(ate - de)
  const partes = Math.max(3, Math.ceil(volta / 32), Math.round((volta * Math.PI * raio) / 180 / 14))
  return curvaAberta(
    Array.from({ length: partes + 1 }, (_, i) => {
      const angulo = ((de + ((ate - de) * i) / partes) * Math.PI) / 180
      const k = raio + (r() - 0.5) * 2 * tremor
      return { x: cx + Math.cos(angulo) * k, y: cy + Math.sin(angulo) * k }
    }),
  )
}
