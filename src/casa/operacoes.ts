/**
 * Tudo o que se pode fazer com uma casa. Cada função recebe os dados e devolve
 * dados novos, sem mexer nos antigos: é isso que faz o desfazer ser simples.
 */
import type {
  Andar,
  AndarId,
  Comodo,
  ComodoId,
  DadosDaCasa,
  Escada,
  EscadaId,
  Giro,
  Movel,
  MovelId,
  Ponto,
  Porta,
  PortaId,
  TipoDeComodo,
  TipoDeMovel,
} from '../tipos'
import { ESCADA, MOVEIS, NOME_DO_COMODO, nomeDoAndar, type Modelo } from './catalogo'
import {
  GRADE,
  LARGURA_DA_PORTA,
  MEIA_PAREDE,
  caixaDe,
  caixaGirada,
  centroDe,
  contem,
  contornoDe,
  encaixarPorta,
  limitar,
  naGrade,
  paredesDe,
  sobrepoe,
  uniao,
  type Caixa,
} from './geometria'

/** `crypto.randomUUID` não existe em http na rede local, onde se testa pelo celular. */
export function novoId<T extends string>(): T {
  const sorteados = crypto.getRandomValues(new Uint32Array(3))
  return Array.from(sorteados, (n) => n.toString(36)).join('') as T
}

export function casaNova(): DadosDaCasa {
  const agora = new Date().toISOString()
  const casa = { id: novoId<DadosDaCasa['casa']['id']>(), nome: 'Minha casa', criadaEm: agora, atualizadaEm: agora }
  return {
    casa,
    andares: [{ id: novoId<AndarId>(), casaId: casa.id, nome: nomeDoAndar(0), nivel: 0 }],
    comodos: [],
    portas: [],
    escadas: [],
    moveis: [],
    moradores: [],
    presencas: [],
  }
}

/* ---- Consultas ---- */

export const comodosDo = (d: DadosDaCasa, andarId: AndarId) => d.comodos.filter((c) => c.andarId === andarId)
export const caixaDoComodo = (c: Comodo) => caixaDe(c.contorno)
export const caixaDoMovel = (m: Pick<Movel, 'tipo' | 'centro' | 'giro'>) =>
  caixaGirada(m.centro, MOVEIS[m.tipo].l, MOVEIS[m.tipo].a, m.giro)
export const caixaDaEscada = (e: Pick<Escada, 'centro' | 'giro'>) => caixaGirada(e.centro, ESCADA.l, ESCADA.a, e.giro)

export function andarVizinho(d: DadosDaCasa, andarId: AndarId, passo: 1 | -1): Andar | undefined {
  const atual = d.andares.find((a) => a.id === andarId)
  return atual && d.andares.find((a) => a.nivel === atual.nivel + passo)
}

/** As escadas que saem deste andar e as que chegam nele. */
export function escadasDo(d: DadosDaCasa, andarId: AndarId): Escada[] {
  const abaixo = andarVizinho(d, andarId, -1)?.id
  return d.escadas.filter((e) => e.andarId === andarId || e.andarId === abaixo)
}

export function comodoEm(d: DadosDaCasa, andarId: AndarId, p: Ponto): Comodo | undefined {
  return comodosDo(d, andarId).find((c) => contem(caixaDoComodo(c), p))
}

/** true se a caixa não invade nenhum outro cômodo do andar. */
export function cabe(d: DadosDaCasa, andarId: AndarId, caixa: Caixa, menos?: ComodoId): boolean {
  return !d.comodos.some((c) => c.andarId === andarId && c.id !== menos && sobrepoe(caixaDoComodo(c), caixa))
}

function nomeLivre(d: DadosDaCasa, base: string, menos?: ComodoId): string {
  const usados = new Set(d.comodos.filter((c) => c.id !== menos).map((c) => c.nome))
  if (!usados.has(base)) return base
  let n = 2
  while (usados.has(`${base} ${n}`)) n++
  return `${base} ${n}`
}

/* ---- Portas acompanham as paredes ---- */

/** Uma porta não salta para o outro lado do cômodo: além disto, ela some. */
const SALTO_MAXIMO = 150

/** Recoloca as portas do andar nas paredes atuais. Duas que caiam no mesmo vão viram uma só. */
function acertarPortas(d: DadosDaCasa, andarId: AndarId): DadosDaCasa {
  if (!d.portas.some((p) => p.andarId === andarId)) return d
  const paredes = paredesDe(comodosDo(d, andarId))
  const prontas: Porta[] = []
  const portas = d.portas.flatMap((porta) => {
    if (porta.andarId !== andarId) return [porta]
    const novo = encaixarPorta(paredes, porta.centro, { largura: porta.largura, dono: porta.liga[0] })
    if (!novo || novo.distancia > SALTO_MAXIMO) return []
    const { centro, angulo, liga } = novo
    const igual =
      centro.x === porta.centro.x && centro.y === porta.centro.y && angulo === porta.angulo && liga[1] === porta.liga[1]
    const repetida = prontas.some(
      (p) => p.angulo === angulo && Math.hypot(p.centro.x - centro.x, p.centro.y - centro.y) < porta.largura,
    )
    if (repetida) return []
    const certa = igual ? porta : { ...porta, centro, angulo, liga }
    prontas.push(certa)
    return [certa]
  })
  return { ...d, portas }
}

/* ---- Cômodos ---- */

export function criarComodo(
  d: DadosDaCasa,
  andarId: AndarId,
  caixa: Caixa,
  tipo: TipoDeComodo = 'outro',
  id = novoId<ComodoId>(),
): { dados: DadosDaCasa; id: ComodoId } {
  const comodo: Comodo = { id, andarId, nome: nomeLivre(d, NOME_DO_COMODO[tipo]), tipo, contorno: contornoDe(caixa) }
  return { dados: acertarPortas({ ...d, comodos: [...d.comodos, comodo] }, andarId), id }
}

export function criarDoModelo(d: DadosDaCasa, andarId: AndarId, modelo: Modelo, perto: Ponto) {
  const canto = lugarParaComodo(d, andarId, modelo.l, modelo.a, perto)
  const criado = criarComodo(d, andarId, { ...canto, l: modelo.l, a: modelo.a }, modelo.tipo)
  const moveis = modelo.moveis.map(
    ({ tipo, x, y, giro }): Movel => ({ id: novoId<MovelId>(), andarId, tipo, giro, centro: { x: canto.x + x, y: canto.y + y } }),
  )
  return { ...criado, dados: { ...criado.dados, moveis: [...criado.dados.moveis, ...moveis] } }
}

/**
 * Acha onde encaixar um cômodo novo: encostado nos que já existem, de modo que
 * a casa fique compacta. O primeiro vai para o meio da vista.
 */
export function lugarParaComodo(d: DadosDaCasa, andarId: AndarId, l: number, a: number, perto: Ponto): Ponto {
  const caixas = comodosDo(d, andarId).map(caixaDoComodo)
  const abaixo = andarVizinho(d, andarId, -1) ?? andarVizinho(d, andarId, 1)
  const casa = uniao(caixas)
  const apoio = abaixo && uniao(comodosDo(d, abaixo.id).map(caixaDoComodo))
  // Andar novo: começa alinhado ao canto do andar vizinho.
  if (!casa) return apoio ? { x: apoio.x, y: apoio.y } : { x: naGrade(perto.x - l / 2), y: naGrade(perto.y - a / 2) }

  const base = apoio ? uniao([casa, apoio])! : casa
  let melhor: { custo: number; p: Ponto } | null = null
  for (let x = casa.x - l; x <= casa.x + casa.l; x += GRADE) {
    for (let y = casa.y - a; y <= casa.y + casa.a; y += GRADE) {
      const caixa = { x, y, l, a }
      if (caixas.some((c) => sobrepoe(c, caixa))) continue
      let encosto = 0
      for (const c of caixas) {
        const emX = Math.min(c.x + c.l, x + l) - Math.max(c.x, x)
        const emY = Math.min(c.y + c.a, y + a) - Math.max(c.y, y)
        if (emX === 0 && emY > 0) encosto = Math.max(encosto, emY)
        if (emY === 0 && emX > 0) encosto = Math.max(encosto, emX)
      }
      // Precisa de uma parede em comum onde caiba uma porta.
      if (encosto < 100) continue
      const fim = uniao([base, caixa])!
      // Metros quadrados do retângulo em volta, com o lado maior pesando mais:
      // a casa tende ao quadrado e os vãos se preenchem primeiro.
      const custo =
        (fim.l * fim.a + Math.max(fim.l, fim.a) ** 2 * 1.5) / 10000 -
        encosto / 60 +
        Math.hypot(x + l / 2 - centroDe(casa).x, y + a / 2 - centroDe(casa).y) / 100
      if (!melhor || custo < melhor.custo) melhor = { custo, p: { x, y } }
    }
  }
  return melhor?.p ?? { x: casa.x + casa.l, y: casa.y }
}

const andar = <T extends { centro: Ponto }>(coisa: T, dx: number, dy: number): T => ({
  ...coisa,
  centro: { x: coisa.centro.x + dx, y: coisa.centro.y + dy },
})

/** Leva junto o que está dentro dele: móveis, escadas e as portas de que é dono. */
export function moverComodo(d: DadosDaCasa, id: ComodoId, dx: number, dy: number): DadosDaCasa {
  const comodo = d.comodos.find((c) => c.id === id)
  if (!comodo || (!dx && !dy)) return d
  const antes = caixaDoComodo(comodo)
  const dentro = (c: { andarId: AndarId; centro: Ponto }) => c.andarId === comodo.andarId && contem(antes, c.centro)
  return acertarPortas(
    {
      ...d,
      comodos: d.comodos.map((c) =>
        c.id === id ? { ...c, contorno: c.contorno.map((p) => ({ x: p.x + dx, y: p.y + dy })) } : c,
      ),
      moveis: d.moveis.map((m) => (dentro(m) ? andar(m, dx, dy) : m)),
      escadas: d.escadas.map((e) => (dentro(e) ? andar(e, dx, dy) : e)),
      portas: d.portas.map((p) => (p.liga[0] === id ? andar(p, dx, dy) : p)),
    },
    comodo.andarId,
  )
}

export function redimensionarComodo(d: DadosDaCasa, id: ComodoId, caixa: Caixa): DadosDaCasa {
  const comodo = d.comodos.find((c) => c.id === id)
  if (!comodo) return d
  const antes = caixaDoComodo(comodo)
  const dentro = (c: { andarId: AndarId; centro: Ponto }) => c.andarId === comodo.andarId && contem(antes, c.centro)
  // As portas seguem a parede em que estavam, que pode ter mudado de lugar.
  const seguir = (v: number, i0: number, f0: number, i1: number, f1: number) =>
    v === i0 ? i1 : v === f0 ? f1 : limitar(v, i1, f1)
  return acertarPortas(
    {
      ...d,
      comodos: d.comodos.map((c) => (c.id === id ? { ...c, contorno: contornoDe(caixa) } : c)),
      moveis: d.moveis.map((m) => (dentro(m) ? { ...m, centro: caberDentro(caixa, caixaDoMovel(m)) } : m)),
      escadas: d.escadas.map((e) => (dentro(e) ? { ...e, centro: caberDentro(caixa, caixaDaEscada(e)) } : e)),
      portas: d.portas.map((p) =>
        p.liga[0] !== id
          ? p
          : {
              ...p,
              centro: {
                x: seguir(p.centro.x, antes.x, antes.x + antes.l, caixa.x, caixa.x + caixa.l),
                y: seguir(p.centro.y, antes.y, antes.y + antes.a, caixa.y, caixa.y + caixa.a),
              },
            },
      ),
    },
    comodo.andarId,
  )
}

export function renomearComodo(d: DadosDaCasa, id: ComodoId, nome: string, tipo?: TipoDeComodo): DadosDaCasa {
  const limpo = nome.trim()
  if (!limpo) return d
  return {
    ...d,
    comodos: d.comodos.map((c) => (c.id === id ? { ...c, nome: nomeLivre(d, limpo, id), tipo: tipo ?? c.tipo } : c)),
  }
}

/** Apaga o cômodo com os móveis, as escadas e as portas que só serviam a ele. */
export function apagarComodo(d: DadosDaCasa, id: ComodoId): DadosDaCasa {
  const comodo = d.comodos.find((c) => c.id === id)
  if (!comodo) return d
  const caixa = caixaDoComodo(comodo)
  const fora = (c: { andarId: AndarId; centro: Ponto }) => c.andarId !== comodo.andarId || !contem(caixa, c.centro)
  return acertarPortas(
    {
      ...d,
      comodos: d.comodos.filter((c) => c.id !== id),
      moveis: d.moveis.filter(fora),
      escadas: d.escadas.filter(fora),
      portas: d.portas.flatMap((p): Porta[] => {
        if (p.liga[0] !== id) return [p]
        // O vizinho herda a porta; sem vizinho, ela some junto.
        return p.liga[1] === 'fora' ? [] : [{ ...p, liga: [p.liga[1], 'fora'] }]
      }),
      presencas: d.presencas.map((p) =>
        p.situacao === 'em_casa' && p.comodoId === id ? { ...p, comodoId: null } : p,
      ),
    },
    comodo.andarId,
  )
}

/* ---- Portas ---- */

/** null quando não há parede por perto onde a porta caiba. */
export function criarPorta(d: DadosDaCasa, andarId: AndarId, perto: Ponto, alcance: number) {
  const ocupadas = d.portas.filter((p) => p.andarId === andarId)
  const lugar = encaixarPorta(paredesDe(comodosDo(d, andarId)), perto, { ocupadas })
  if (!lugar || lugar.distancia > alcance) return null
  const { centro, angulo, liga } = lugar
  const porta: Porta = {
    id: novoId<PortaId>(), andarId, centro, angulo, liga, largura: LARGURA_DA_PORTA, tipo: 'porta', abertura: 0,
  }
  return { dados: { ...d, portas: [...d.portas, porta] }, id: porta.id }
}

export function moverPorta(d: DadosDaCasa, id: PortaId, perto: Ponto): DadosDaCasa {
  const porta = d.portas.find((p) => p.id === id)
  if (!porta) return d
  const ocupadas = d.portas.filter((p) => p.andarId === porta.andarId && p.id !== id)
  const lugar = encaixarPorta(paredesDe(comodosDo(d, porta.andarId)), perto, { largura: porta.largura, ocupadas })
  if (!lugar) return d
  const { centro, angulo, liga } = lugar
  return mudarPorta(d, id, { centro, angulo, liga })
}

export const mudarPorta = (d: DadosDaCasa, id: PortaId, mudanca: Partial<Omit<Porta, 'id' | 'andarId'>>): DadosDaCasa => ({
  ...d,
  portas: d.portas.map((p) => (p.id === id ? { ...p, ...mudanca } : p)),
})

export const virarPorta = (d: DadosDaCasa, id: PortaId): DadosDaCasa => ({
  ...d,
  portas: d.portas.map((p) => (p.id === id ? { ...p, abertura: ((p.abertura + 1) % 4) as Porta['abertura'] } : p)),
})

export const apagarPorta = (d: DadosDaCasa, id: PortaId): DadosDaCasa => ({
  ...d,
  portas: d.portas.filter((p) => p.id !== id),
})

/* ---- Móveis e escadas ---- */

/** Centro corrigido para a coisa ficar inteira dentro do cômodo (ou no meio, se não couber). */
export function caberDentro(comodo: Caixa, coisa: Caixa): Ponto {
  const eixo = (inicio: number, tamanho: number, pos: number, t: number) => {
    const min = inicio + MEIA_PAREDE + 1
    const max = inicio + tamanho - MEIA_PAREDE - 1 - t
    return (min > max ? inicio + (tamanho - t) / 2 : limitar(pos, min, max)) + t / 2
  }
  return { x: eixo(comodo.x, comodo.l, coisa.x, coisa.l), y: eixo(comodo.y, comodo.a, coisa.y, coisa.a) }
}

/** Onde soltar um móvel: preso a passos de 5 cm e, dentro de um cômodo, encostando na parede próxima. */
export function pousar(d: DadosDaCasa, andarId: AndarId, centro: Ponto, l: number, a: number, giro: Giro, ima = 12): Ponto {
  const solto = { x: Math.round(centro.x / 5) * 5, y: Math.round(centro.y / 5) * 5 }
  const comodo = comodoEm(d, andarId, centro)
  if (!comodo) return solto
  const sala = caixaDoComodo(comodo)
  const c = caixaGirada(solto, l, a, giro)
  const grudar = (pos: number, t: number, inicio: number, tamanho: number) => {
    if (Math.abs(pos - (inicio + MEIA_PAREDE + 1)) <= ima) return -Infinity
    return Math.abs(pos + t - (inicio + tamanho - MEIA_PAREDE - 1)) <= ima ? Infinity : pos
  }
  return caberDentro(sala, { ...c, x: grudar(c.x, c.l, sala.x, sala.l), y: grudar(c.y, c.a, sala.y, sala.a) })
}

/** Procura uma parede livre no cômodo para encostar algo de `l` × `a`. */
export function lugarNoComodo(d: DadosDaCasa, comodo: Comodo, l: number, a: number): { centro: Ponto; giro: Giro } {
  const sala = caixaDoComodo(comodo)
  const ocupado = [
    ...d.moveis.filter((m) => m.andarId === comodo.andarId).map(caixaDoMovel),
    ...escadasDo(d, comodo.andarId).map(caixaDaEscada),
    // Espaço para passar pelas portas.
    ...d.portas.filter((p) => p.andarId === comodo.andarId).map((p) => caixaGirada(p.centro, p.largura, p.largura * 1.6, 0)),
  ]
  for (const giro of [0, 270, 90, 180] as const) {
    const c = caixaGirada({ x: 0, y: 0 }, l, a, giro)
    const deitado = giro % 180 === 0
    const vao = deitado ? sala.l - c.l : sala.a - c.a
    if (vao < 2 * MEIA_PAREDE || (deitado ? sala.a - c.a : sala.l - c.l) < 2 * MEIA_PAREDE) continue
    for (let s = 0; s <= vao; s += GRADE / 5) {
      const centro = caberDentro(sala, {
        ...c,
        x: deitado ? sala.x + s : giro === 270 ? sala.x : sala.x + sala.l,
        y: deitado ? (giro === 0 ? sala.y : sala.y + sala.a) : sala.y + s,
      })
      const caixa = caixaGirada(centro, l, a, giro)
      if (!ocupado.some((o) => sobrepoe(o, caixa))) return { centro, giro }
    }
  }
  return { centro: caberDentro(sala, caixaGirada(centroDe(sala), l, a, 0)), giro: 0 }
}

export function criarMovel(d: DadosDaCasa, andarId: AndarId, tipo: TipoDeMovel, comodo: Comodo | undefined, perto: Ponto) {
  const { l, a } = MOVEIS[tipo]
  const lugar = comodo ? lugarNoComodo(d, comodo, l, a) : { centro: pousar(d, andarId, perto, l, a, 0), giro: 0 as const }
  const movel: Movel = { id: novoId<MovelId>(), andarId, tipo, ...lugar }
  return { dados: { ...d, moveis: [...d.moveis, movel] }, id: movel.id }
}

export function criarEscada(d: DadosDaCasa, andarId: AndarId, comodo: Comodo | undefined, perto: Ponto) {
  const { l, a } = ESCADA
  const lugar = comodo ? lugarNoComodo(d, comodo, l, a) : { centro: pousar(d, andarId, perto, l, a, 0), giro: 0 as const }
  const escada: Escada = { id: novoId<EscadaId>(), andarId, ...lugar }
  return { dados: { ...d, escadas: [...d.escadas, escada] }, id: escada.id }
}

export function moverMovel(d: DadosDaCasa, id: MovelId, centro: Ponto, ima?: number): DadosDaCasa {
  return {
    ...d,
    moveis: d.moveis.map((m) =>
      m.id === id ? { ...m, centro: pousar(d, m.andarId, centro, MOVEIS[m.tipo].l, MOVEIS[m.tipo].a, m.giro, ima) } : m,
    ),
  }
}

export function moverEscada(d: DadosDaCasa, id: EscadaId, centro: Ponto, ima?: number): DadosDaCasa {
  return {
    ...d,
    escadas: d.escadas.map((e) =>
      e.id === id ? { ...e, centro: pousar(d, e.andarId, centro, ESCADA.l, ESCADA.a, e.giro, ima) } : e,
    ),
  }
}

const virar = (giro: Giro) => ((giro + 90) % 360) as Giro

export function girarMovel(d: DadosDaCasa, id: MovelId): DadosDaCasa {
  const moveis = d.moveis.map((m) => (m.id === id ? { ...m, giro: virar(m.giro) } : m))
  const movel = moveis.find((m) => m.id === id)
  return movel ? moverMovel({ ...d, moveis }, id, movel.centro) : d
}

export function girarEscada(d: DadosDaCasa, id: EscadaId): DadosDaCasa {
  const escadas = d.escadas.map((e) => (e.id === id ? { ...e, giro: virar(e.giro) } : e))
  const escada = escadas.find((e) => e.id === id)
  return escada ? moverEscada({ ...d, escadas }, id, escada.centro) : d
}

export const apagarMovel = (d: DadosDaCasa, id: MovelId): DadosDaCasa => ({ ...d, moveis: d.moveis.filter((m) => m.id !== id) })
export const apagarEscada = (d: DadosDaCasa, id: EscadaId): DadosDaCasa => ({ ...d, escadas: d.escadas.filter((e) => e.id !== id) })

/* ---- Andares ---- */

/** Andar novo no alto (1) ou no fundo (-1) da casa. */
export function criarAndar(d: DadosDaCasa, onde: 1 | -1) {
  const niveis = d.andares.map((a) => a.nivel)
  const nivel = onde === 1 ? Math.max(...niveis) + 1 : Math.min(...niveis) - 1
  const novo: Andar = { id: novoId<AndarId>(), casaId: d.casa.id, nome: nomeDoAndar(nivel), nivel }
  return { dados: { ...d, andares: [...d.andares, novo] }, id: novo.id }
}

export function renomearAndar(d: DadosDaCasa, id: AndarId, nome: string): DadosDaCasa {
  const limpo = nome.trim()
  return limpo ? { ...d, andares: d.andares.map((a) => (a.id === id ? { ...a, nome: limpo } : a)) } : d
}

/** Apaga o andar com tudo o que há nele e fecha o buraco: a casa nunca fica sem térreo nem sem andar. */
export function apagarAndar(d: DadosDaCasa, id: AndarId): DadosDaCasa {
  const alvo = d.andares.find((a) => a.id === id)
  if (!alvo || d.andares.length === 1) return d
  const temAcima = d.andares.some((a) => a.nivel > alvo.nivel)
  const desceOsDeCima = alvo.nivel > 0 || (alvo.nivel === 0 && temAcima)
  const mover = (nivel: number) =>
    desceOsDeCima ? (nivel > alvo.nivel ? nivel - 1 : nivel) : nivel < alvo.nivel ? nivel + 1 : nivel
  const sumidos = new Set(d.comodos.filter((c) => c.andarId === id).map((c) => c.id))
  const fica = (c: { andarId: AndarId }) => c.andarId !== id
  return {
    ...d,
    andares: d.andares.filter((a) => a.id !== id).map((a) => {
      const nivel = mover(a.nivel)
      // Só troca o nome que veio de fábrica; o que a pessoa escreveu fica.
      return nivel === a.nivel ? a : { ...a, nivel, nome: a.nome === nomeDoAndar(a.nivel) ? nomeDoAndar(nivel) : a.nome }
    }),
    comodos: d.comodos.filter(fica),
    portas: d.portas.filter(fica),
    escadas: d.escadas.filter(fica),
    moveis: d.moveis.filter(fica),
    presencas: d.presencas.map((p) =>
      p.situacao === 'em_casa' && p.comodoId && sumidos.has(p.comodoId) ? { ...p, comodoId: null } : p,
    ),
  }
}
