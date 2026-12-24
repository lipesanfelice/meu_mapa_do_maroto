/** Contas da planta, em centímetros. Tudo puro, sem tela nem React. */
import { LADO_DE_FORA, type Comodo, type ComodoId, type Giro, type Ponto, type Porta } from '../tipos'

export const GRADE = 25
export const LADO_MINIMO = 100
export const LARGURA_DA_PORTA = 80
/** Meia parede: o quanto ela avança para dentro do cômodo. */
export const MEIA_PAREDE = 7
/** Quanto de parede precisa sobrar de cada lado de uma porta. */
const BATENTE = 10

export interface Caixa {
  x: number
  y: number
  l: number
  a: number
}

export const naGrade = (v: number) => Math.round(v / GRADE) * GRADE

export const limitar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

export function caixaDe(pontos: Ponto[]): Caixa {
  const xs = pontos.map((p) => p.x)
  const ys = pontos.map((p) => p.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, l: Math.max(...xs) - x, a: Math.max(...ys) - y }
}

export const contornoDe = ({ x, y, l, a }: Caixa): Ponto[] => [
  { x, y },
  { x: x + l, y },
  { x: x + l, y: y + a },
  { x, y: y + a },
]

export const uniao = (caixas: Caixa[]): Caixa | null =>
  caixas.length ? caixaDe(caixas.flatMap(contornoDe)) : null

export const centroDe = (c: Caixa): Ponto => ({ x: c.x + c.l / 2, y: c.y + c.a / 2 })

export const contem = (c: Caixa, p: Ponto, folga = 0) =>
  p.x >= c.x - folga && p.x <= c.x + c.l + folga && p.y >= c.y - folga && p.y <= c.y + c.a + folga

/** Encostar parede com parede não é sobrepor. */
export const sobrepoe = (a: Caixa, b: Caixa) =>
  a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.a && b.y < a.y + a.a

/** Caixa ocupada por algo de `l` × `a` centrado em um ponto, já girado. */
export function caixaGirada(centro: Ponto, l: number, a: number, giro: Giro): Caixa {
  const [largura, altura] = giro % 180 === 0 ? [l, a] : [a, l]
  return { x: centro.x - largura / 2, y: centro.y - altura / 2, l: largura, a: altura }
}

/* ---- Encaixe ---- */

/** Prende o valor à linha mais próxima (parede vizinha) ou, sem nenhuma perto, à grade. */
export function encaixar(valor: number, linhas: number[], tolerancia: number): number {
  let melhor: number | null = null
  for (const linha of linhas) {
    const distancia = Math.abs(linha - valor)
    if (distancia <= tolerancia && (melhor === null || distancia < Math.abs(melhor - valor))) melhor = linha
  }
  return melhor ?? naGrade(valor)
}

/** Como `encaixar`, mas para algo com duas bordas: devolve a nova posição da primeira. */
export function encaixarBordas(inicio: number, tamanho: number, linhas: number[], tolerancia: number): number {
  const a = encaixar(inicio, linhas, tolerancia)
  const b = encaixar(inicio + tamanho, linhas, tolerancia) - tamanho
  const presoA = linhas.includes(a)
  const presoB = linhas.includes(b + tamanho)
  if (presoA && presoB) return Math.abs(a - inicio) <= Math.abs(b - inicio) ? a : b
  return presoB ? b : a
}

/**
 * Vai de `ultimo` na direção de `alvo` e para onde esbarrar. Se o alvo for
 * válido, chega lá direto (dá para passar por cima de um cômodo e soltar do
 * outro lado); se não for, anda de grade em grade, um eixo de cada vez.
 */
export function aproximar(ultimo: Ponto, alvo: Ponto, valido: (p: Ponto) => boolean): Ponto {
  if (valido(alvo)) return alvo
  let atual = ultimo
  const passo = (de: number, ate: number) => (Math.abs(ate - de) <= GRADE ? ate : de + Math.sign(ate - de) * GRADE)
  for (;;) {
    const emX = { x: passo(atual.x, alvo.x), y: atual.y }
    const andouX = emX.x !== atual.x && valido(emX)
    if (andouX) atual = emX
    const emY = { x: atual.x, y: passo(atual.y, alvo.y) }
    const andouY = emY.y !== atual.y && valido(emY)
    if (andouY) atual = emY
    if (!andouX && !andouY) return atual
  }
}

/* ---- Paredes ---- */

export interface Parede {
  /** true: vertical, com x fixo. false: horizontal, com y fixo. */
  emPe: boolean
  fixo: number
  de: number
  ate: number
  /** Um cômodo: parede de fora. Dois: parede entre eles. */
  lados: [ComodoId] | [ComodoId, ComodoId]
}

/** Todas as paredes, sem repetir as compartilhadas e quebradas onde o vizinho muda. */
export function paredesDe(comodos: Comodo[]): Parede[] {
  const linhas = new Map<string, { emPe: boolean; fixo: number; lados: { id: ComodoId; de: number; ate: number }[] }>()
  for (const { id, contorno } of comodos) {
    contorno.forEach((p, i) => {
      const q = contorno[(i + 1) % contorno.length]!
      const emPe = p.x === q.x
      const fixo = emPe ? p.x : p.y
      const [a, b] = emPe ? [p.y, q.y] : [p.x, q.x]
      const chave = `${emPe}:${fixo}`
      const linha = linhas.get(chave) ?? { emPe, fixo, lados: [] }
      linha.lados.push({ id, de: Math.min(a, b), ate: Math.max(a, b) })
      linhas.set(chave, linha)
    })
  }
  const paredes: Parede[] = []
  for (const { emPe, fixo, lados } of linhas.values()) {
    const cortes = [...new Set(lados.flatMap((l) => [l.de, l.ate]))].sort((a, b) => a - b)
    let anterior: Parede | null = null
    for (let i = 0; i < cortes.length - 1; i++) {
      const [de, ate] = [cortes[i]!, cortes[i + 1]!]
      const ids = lados.filter((l) => l.de <= de && l.ate >= ate).map((l) => l.id)
      if (!ids.length) {
        anterior = null
      } else if (anterior && anterior.lados.join() === ids.join()) {
        anterior.ate = ate
      } else {
        anterior = { emPe, fixo, de, ate, lados: ids.slice(0, 2) as Parede['lados'] }
        paredes.push(anterior)
      }
    }
  }
  return paredes
}

/* ---- Portas ---- */

export interface EncaixeDePorta {
  centro: Ponto
  angulo: 0 | 90
  liga: Porta['liga']
  distancia: number
}

interface OpcoesDeEncaixe {
  largura?: number
  /** Só paredes deste cômodo, que continua sendo o primeiro em `liga`. */
  dono?: ComodoId
  /** Portas que já estão lá: não dá para abrir uma em cima da outra. */
  ocupadas?: Pick<Porta, 'centro' | 'angulo' | 'largura'>[]
}

/** O melhor lugar para uma porta perto de `ponto`, ou null se não couber em nenhuma parede. */
export function encaixarPorta(
  paredes: Parede[],
  ponto: Ponto,
  { largura = LARGURA_DA_PORTA, dono, ocupadas = [] }: OpcoesDeEncaixe = {},
): EncaixeDePorta | null {
  let melhor: EncaixeDePorta | null = null
  const folga = largura / 2 + BATENTE
  for (const { emPe, fixo, de, ate, lados } of paredes) {
    if (ate - de < folga * 2) continue
    if (dono && !lados.includes(dono)) continue
    const [ao, fora] = emPe ? [ponto.y, ponto.x] : [ponto.x, ponto.y]
    const meio = (de + ate) / 2
    const s = Math.abs(ao - meio) < 14 ? meio : limitar(Math.round(ao / 5) * 5, de + folga, ate - folga)
    const batida = ocupadas.some(
      (p) =>
        (p.angulo === 90) === emPe &&
        (emPe ? p.centro.x : p.centro.y) === fixo &&
        Math.abs((emPe ? p.centro.y : p.centro.x) - s) < (p.largura + largura) / 2 + 4,
    )
    if (batida) continue
    const distancia = Math.hypot(s - ao, fixo - fora)
    if (melhor && distancia >= melhor.distancia) continue
    const primeiro = dono ?? lados[0]
    melhor = {
      centro: emPe ? { x: fixo, y: s } : { x: s, y: fixo },
      angulo: emPe ? 90 : 0,
      liga: [primeiro, lados.find((id) => id !== primeiro) ?? LADO_DE_FORA],
      distancia,
    }
  }
  return melhor
}
