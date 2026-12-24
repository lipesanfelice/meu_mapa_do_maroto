/**
 * O caminho mais curto de um lugar a outro da casa, passando pelas portas e
 * escadas e desviando dos móveis. É um desenho: ninguém sabe por onde a pessoa
 * andou de verdade, só de onde saiu e aonde chegou.
 */
import { contem, limitar, type Caixa } from '../casa/geometria'
import { ESCADA } from '../casa/catalogo'
import { andarVizinho, caixaDaEscada, caixaDoComodo, caixaDoMovel, comodoEm } from '../casa/operacoes'
import { LADO_DE_FORA, type AndarId, type Comodo, type ComodoId, type DadosDaCasa, type Ponto } from '../tipos'

export interface Lugar {
  andarId: AndarId
  comodoId: ComodoId
  ponto: Ponto
}

/** Um pedaço do caminho, todo no mesmo andar. */
export interface Trecho {
  andarId: AndarId
  pontos: Ponto[]
}

const distancia = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y)

/* ---- Portas e escadas como um grafo ---- */

type Sala = ComodoId | typeof LADO_DE_FORA

interface Lado {
  sala: Sala
  andarId: AndarId
  /** Por onde se passa deste lado, da borda até o meio da passagem. */
  pontos: Ponto[]
}

interface Passagem {
  lados: [Lado, Lado]
  custo: number
}

/** Quanto a pessoa entra no cômodo antes de virar, para não raspar na parede. */
const RECUO = 32

function passagensDe(d: DadosDaCasa): Passagem[] {
  const passagens: Passagem[] = []
  for (const p of d.portas) {
    const dono = d.comodos.find((c) => c.id === p.liga[0])
    if (!dono) continue
    const c = caixaDoComodo(dono)
    const n = p.angulo === 90 ? { x: Math.sign(c.x + c.l / 2 - p.centro.x), y: 0 } : { x: 0, y: Math.sign(c.y + c.a / 2 - p.centro.y) }
    const ate = (k: number) => ({ x: p.centro.x + n.x * k, y: p.centro.y + n.y * k })
    const fora = p.liga[1] === LADO_DE_FORA
    passagens.push({
      custo: 0,
      lados: [
        { sala: p.liga[0], andarId: p.andarId, pontos: [ate(RECUO), p.centro] },
        { sala: p.liga[1], andarId: p.andarId, pontos: [ate(fora ? -110 : -RECUO), p.centro] },
      ],
    })
  }
  for (const e of d.escadas) {
    const acima = andarVizinho(d, e.andarId, 1)
    const embaixo = comodoEm(d, e.andarId, e.centro)
    const emCima = acima && comodoEm(d, acima.id, e.centro)
    if (!embaixo || !emCima) continue
    const g = (e.giro * Math.PI) / 180
    // Com giro 0, sobe para o alto da planta.
    const noLance = (k: number, comodo: Comodo) =>
      dentroDe(caixaDoComodo(comodo), { x: e.centro.x + Math.sin(g) * k, y: e.centro.y - Math.cos(g) * k })
    const meio = ESCADA.a / 2 + 14
    passagens.push({
      custo: 250,
      lados: [
        { sala: embaixo.id, andarId: e.andarId, pontos: [noLance(-meio, embaixo), noLance(meio * 0.4, embaixo)] },
        { sala: emCima.id, andarId: acima.id, pontos: [noLance(meio, emCima), noLance(-meio * 0.4, emCima)] },
      ],
    })
  }
  return passagens
}

const dentroDe = (c: Caixa, p: Ponto, folga = 22): Ponto => ({
  x: limitar(p.x, c.x + folga, c.x + c.l - folga),
  y: limitar(p.y, c.y + folga, c.y + c.a - folga),
})

/** Uma passagem já com o sentido: entra por um lado e sai pelo outro. */
interface Travessia {
  de: Lado
  para: Lado
  custo: number
}

/** Dijkstra pelas passagens. Casas têm poucas dezenas: a busca simples basta. */
function escolherPassagens(d: DadosDaCasa, de: Lugar, para: Lugar | typeof LADO_DE_FORA): Travessia[] | null {
  const travessias = passagensDe(d).flatMap(({ lados: [a, b], custo }): Travessia[] => [
    { de: a, para: b, custo },
    { de: b, para: a, custo },
  ])
  const custos = travessias.map((t) => (t.de.sala === de.comodoId ? distancia(de.ponto, t.de.pontos[0]!) + t.custo : Infinity))
  const anterior = travessias.map(() => -1)
  const visto = travessias.map(() => false)
  for (;;) {
    let i = -1
    custos.forEach((c, k) => {
      if (!visto[k] && c < Infinity && (i < 0 || c < custos[i]!)) i = k
    })
    if (i < 0) break
    visto[i] = true
    const { para: chegada } = travessias[i]!
    // Quem sai de casa não volta a entrar no meio do caminho.
    if (chegada.sala === LADO_DE_FORA) continue
    travessias.forEach((t, k) => {
      if (visto[k] || t.de.sala !== chegada.sala || t.de.pontos[1] === chegada.pontos[1]) return
      const c = custos[i]! + distancia(chegada.pontos[0]!, t.de.pontos[0]!) + t.custo
      if (c < custos[k]!) {
        custos[k] = c
        anterior[k] = i
      }
    })
  }
  const destino = para === LADO_DE_FORA ? LADO_DE_FORA : para.comodoId
  let fim = -1
  let menor = Infinity
  travessias.forEach((t, k) => {
    if (t.para.sala !== destino) return
    const c = custos[k]! + (para === LADO_DE_FORA ? 0 : distancia(t.para.pontos[0]!, para.ponto))
    if (c < menor) [fim, menor] = [k, c]
  })
  if (fim < 0) return null
  const lista: Travessia[] = []
  for (let k = fim; k >= 0; k = anterior[k]!) lista.unshift(travessias[k]!)
  return lista
}

/** null quando não há por onde passar: nenhuma porta liga os dois lugares. */
export function tracarRota(d: DadosDaCasa, de: Lugar, para: Lugar | typeof LADO_DE_FORA): Trecho[] | null {
  if (para !== LADO_DE_FORA && de.comodoId === para.comodoId) {
    return [{ andarId: de.andarId, pontos: suavizar(porDentro(d, de.comodoId, de.ponto, para.ponto)) }]
  }
  const passagens = escolherPassagens(d, de, para)
  if (!passagens) return null
  const trechos: Trecho[] = [{ andarId: de.andarId, pontos: [de.ponto] }]
  let sala: Sala = de.comodoId
  for (const t of passagens) {
    const atual = trechos.at(-1)!
    atual.pontos.push(...porDentro(d, sala as ComodoId, atual.pontos.at(-1)!, t.de.pontos[0]!).slice(1), t.de.pontos[1]!)
    const saida = [...t.para.pontos].reverse()
    // Na porta os dois lados têm o mesmo meio; na escada, muda o andar.
    if (t.de.andarId === t.para.andarId) atual.pontos.push(saida[1]!)
    else trechos.push({ andarId: t.para.andarId, pontos: saida })
    sala = t.para.sala
  }
  if (para !== LADO_DE_FORA) {
    const ultimo = trechos.at(-1)!
    ultimo.pontos.push(...porDentro(d, para.comodoId, ultimo.pontos.at(-1)!, para.ponto).slice(1))
  }
  return trechos.map((t) => ({ ...t, pontos: suavizar(t.pontos) }))
}

export const inverter = (trechos: Trecho[]): Trecho[] =>
  [...trechos].reverse().map((t) => ({ ...t, pontos: [...t.pontos].reverse() }))

/* ---- Dentro de um cômodo, em volta dos móveis ---- */

/** Passar por cima de um móvel não é proibido, só bem mais longo. Assim sempre há caminho. */
const PESO_DO_MOVEL = 7

function porDentro(d: DadosDaCasa, id: ComodoId, a: Ponto, b: Ponto): Ponto[] {
  const comodo = d.comodos.find((c) => c.id === id)
  if (!comodo) return [a, b]
  const sala = caixaDoComodo(comodo)
  const folga = 12
  const moveis = [
    ...d.moveis.filter((m) => m.andarId === comodo.andarId).map(caixaDoMovel),
    ...d.escadas.filter((e) => e.andarId === comodo.andarId).map(caixaDaEscada),
  ]
    .filter((c) => c.x < sala.x + sala.l && c.x + c.l > sala.x && c.y < sala.y + sala.a && c.y + c.a > sala.y)
    .map((c) => ({ x: c.x - folga, y: c.y - folga, l: c.l + folga * 2, a: c.a + folga * 2 }))
  const peso = (p: Ponto) => (moveis.some((m) => contem(m, p)) ? PESO_DO_MOVEL : 1)
  const custo = (p: Ponto, q: Ponto) => {
    const total = distancia(p, q)
    const partes = Math.max(1, Math.ceil(total / 8))
    let soma = 0
    for (let i = 0; i < partes; i++) {
      const k = (i + 0.5) / partes
      soma += peso({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k })
    }
    return (soma * total) / partes
  }
  if (custo(a, b) <= distancia(a, b) + 0.01) return [a, b]

  // Malha: os cantos dos móveis bastam para dar a volta neles.
  const cantos = moveis.flatMap((m) => [
    { x: m.x - 2, y: m.y - 2 },
    { x: m.x + m.l + 2, y: m.y - 2 },
    { x: m.x - 2, y: m.y + m.a + 2 },
    { x: m.x + m.l + 2, y: m.y + m.a + 2 },
  ])
  const nos = [a, b, ...cantos.filter((p) => contem(sala, p, -14))]
  const custos = nos.map((_, i) => (i ? Infinity : 0))
  const anterior = nos.map(() => 0)
  const visto = nos.map(() => false)
  for (;;) {
    let i = -1
    custos.forEach((c, k) => {
      if (!visto[k] && c < Infinity && (i < 0 || c < custos[i]!)) i = k
    })
    if (i < 0 || i === 1) break
    visto[i] = true
    nos.forEach((p, k) => {
      if (visto[k]) return
      const c = custos[i]! + custo(nos[i]!, p)
      if (c < custos[k]!) {
        custos[k] = c
        anterior[k] = i
      }
    })
  }
  const caminho: Ponto[] = []
  for (let k = 1; k !== 0; k = anterior[k]!) caminho.unshift(nos[k]!)
  return [a, ...caminho]
}

/** Arredonda as quinas: gente não vira em ângulo reto. */
function suavizar(pontos: Ponto[]): Ponto[] {
  const limpos = pontos.filter((p, i) => i === 0 || distancia(p, pontos[i - 1]!) > 1)
  if (limpos.length < 3) return limpos
  const saida = [limpos[0]!]
  for (let i = 1; i < limpos.length - 1; i++) {
    const [antes, p, depois] = [limpos[i - 1]!, limpos[i]!, limpos[i + 1]!]
    const perto = (q: Ponto) => {
      const k = Math.min(0.5, 24 / distancia(p, q))
      return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k }
    }
    const [e, s] = [perto(antes), perto(depois)]
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const u = 1 - t
      saida.push({ x: u * u * e.x + 2 * u * t * p.x + t * t * s.x, y: u * u * e.y + 2 * u * t * p.y + t * t * s.y })
    }
  }
  saida.push(limpos.at(-1)!)
  return saida
}
