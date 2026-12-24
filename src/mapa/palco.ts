/**
 * Quem está no mapa e o que está fazendo: parado, caminhando, surgindo ou
 * sumindo. Compara o que chega do banco com o que já estava desenhado. Não
 * guarda por onde ninguém passou: terminada a caminhada, sobra só o lugar.
 */
import { limitar, type Caixa } from '../casa/geometria'
import { caixaDoComodo, caixaDoMovel, comodosDo, escadasDo, caixaDaEscada } from '../casa/operacoes'
import { nomeNoComodo } from '../planta/nome'
import { LADO_DE_FORA, type AndarId, type ComodoId, type DadosDaCasa, type MoradorId, type Ponto } from '../tipos'
import { inverter, tracarRota, type Lugar } from './rota'
import { medirCaminho, pisadaEm, posicaoEm, type Caminho, type Pisada } from './passos'
import { vagasDoComodo } from './vagas'

export interface Alvo {
  id: MoradorId
  /** null: não se sabe em que cômodo está. */
  onde: ComodoId | typeof LADO_DE_FORA | null
  /** false: visto por último aqui. */
  atual: boolean
}

/** Tempo entre uma pegada e a seguinte, em ms. */
const CADENCIA = 300
const CAMINHADA_MAXIMA = 9000
/** Quanto cada pegada dura no papel. */
export const PEGADA_FICA = 2600
export const SURGIR = 900

interface Caminhada {
  caminho: Caminho
  comeco: number
  duracao: number
  passo: number
  lado: number
}

interface Ator {
  id: MoradorId
  alvo: Alvo['onde']
  atual: boolean
  /** null: fora de casa ou sem cômodo conhecido. */
  lugar: Lugar | null
  vaga: number
  lado: number
  angulo: number
  surgiu: number
  caminhada: Caminhada | null
}

interface Fantasma {
  id: MoradorId
  lugar: Lugar
  lado: number
  angulo: number
  em: number
}

export interface Figura {
  id: MoradorId
  andarId: AndarId
  ponto: Ponto
  angulo: number
  lado: number
  atual: boolean
  andando: boolean
  /** 0 a 1, enquanto a tinta aparece ou seca. */
  tinta: number
}

export interface Rastro extends Pisada {
  id: MoradorId
  chave: string
  numero: number
  lado: number
  /** Idade em ms. */
  idade: number
}

export interface Cena {
  figuras: Figura[]
  rastros: Rastro[]
}

export function criarPalco() {
  let atores: Ator[] = []
  let fantasmas: Fantasma[] = []
  let estreou = false

  /** Posição agora, mesmo no meio de uma caminhada. */
  function ondeEsta(a: Ator, d: DadosDaCasa, agora: number): Lugar | null {
    const c = a.caminhada
    if (!c || agora >= c.comeco + c.duracao) return a.lugar
    const p = posicaoEm(c.caminho, (c.caminho.total * (agora - c.comeco)) / c.duracao)
    const comodo = comodosDo(d, p.andarId)
      .map((q) => ({ q, c: caixaDoComodo(q) }))
      .find(({ c }) => p.x >= c.x && p.x <= c.x + c.l && p.y >= c.y && p.y <= c.y + c.a)?.q
    return comodo ? { andarId: p.andarId, comodoId: comodo.id, ponto: { x: p.x, y: p.y } } : null
  }

  /**
   * `tamanho`: lado das pegadas em cm. `animar`: false para reduzir movimento ou
   * quando a planta mudou debaixo das pessoas.
   */
  function receber(d: DadosDaCasa, alvos: Alvo[], tamanho: number, agora: number, animar: boolean) {
    const novos: Ator[] = []
    for (const alvo of alvos) {
      const comodo = d.comodos.find((c) => c.id === alvo.onde)
      const onde = alvo.onde === LADO_DE_FORA ? LADO_DE_FORA : (comodo?.id ?? null)
      const antes = atores.find((a) => a.id === alvo.id)
      if (antes && antes.alvo === onde) {
        novos.push({ ...antes, atual: alvo.atual })
        continue
      }
      novos.push({
        id: alvo.id,
        alvo: onde,
        atual: alvo.atual,
        lugar: comodo ? { andarId: comodo.andarId, comodoId: comodo.id, ponto: { x: 0, y: 0 } } : null,
        vaga: -1,
        lado: tamanho,
        angulo: 0,
        surgiu: agora,
        caminhada: null,
      })
    }

    // Lugares em cada cômodo: quem já tinha o seu fica com ele.
    for (const comodo of d.comodos) {
      const gente = novos.filter((a) => a.lugar?.comodoId === comodo.id)
      if (!gente.length) continue
      const moveis: Caixa[] = [
        ...d.moveis.filter((m) => m.andarId === comodo.andarId).map(caixaDoMovel),
        ...escadasDo(d, comodo.andarId).map(caixaDaEscada),
      ]
      // O vão e o tanto que a folha varre.
      const portas = d.portas.filter((p) => p.liga.includes(comodo.id)).map(({ centro, largura: l }) => ({ x: centro.x - l * 0.8, y: centro.y - l * 0.8, l: l * 1.6, a: l * 1.6 }))
      const { lado, pontos } = vagasDoComodo(caixaDoComodo(comodo), gente.length, tamanho, moveis, nomeNoComodo(comodo, 34 / tamanho, moveis).caixa, portas)
      const tomadas = new Set<number>()
      for (const a of gente) {
        if (a.vaga >= pontos.length || tomadas.has(a.vaga)) a.vaga = -1
        if (a.vaga >= 0) tomadas.add(a.vaga)
      }
      for (const a of gente) {
        if (a.vaga < 0) {
          a.vaga = pontos.findIndex((_, i) => !tomadas.has(i))
          tomadas.add(a.vaga)
        }
        a.lugar = { andarId: comodo.andarId, comodoId: comodo.id, ponto: pontos[a.vaga]! }
        a.lado = lado
      }
    }

    for (const a of novos) {
      const antes = atores.find((b) => b.id === a.id)
      if (antes && antes.alvo === a.alvo) continue
      const de = antes ? ondeEsta(antes, d, agora) : null
      const vinhaDeFora = !de && antes?.alvo === LADO_DE_FORA
      // Só caminha quem mudou de lugar agora; uma notícia velha apenas aparece.
      const rota = !estreou || !animar || !a.atual ? null
        : de && a.lugar ? tracarRota(d, de, a.lugar)
        : de && a.alvo === LADO_DE_FORA ? tracarRota(d, de, LADO_DE_FORA)
        : vinhaDeFora && a.lugar ? inverterOuNada(tracarRota(d, a.lugar, LADO_DE_FORA))
        : null
      if (rota) {
        const caminho = medirCaminho(rota)
        const passo = a.lado * 0.66
        const duracao = limitar((caminho.total / passo) * CADENCIA, 700, CAMINHADA_MAXIMA)
        a.caminhada = { caminho, comeco: agora, duracao, passo, lado: a.lado }
        a.angulo = a.lugar ? posicaoEm(caminho, caminho.total).angulo : 0
        a.surgiu = 0
      } else if (de && antes) {
        fantasmas = [...fantasmas, { id: a.id, lugar: de, lado: antes.lado, angulo: antes.angulo, em: agora }]
      }
    }
    for (const a of atores) {
      if (novos.some((b) => b.id === a.id)) continue
      const de = ondeEsta(a, d, agora)
      if (de) fantasmas = [...fantasmas, { id: a.id, lugar: de, lado: a.lado, angulo: a.angulo, em: agora }]
    }
    atores = novos
    estreou = true
  }

  /** O que desenhar neste instante, em todos os andares. */
  function cena(agora: number, animar: boolean): Cena {
    const figuras: Figura[] = []
    const rastros: Rastro[] = []
    for (const a of atores) {
      const c = a.caminhada
      if (c && animar) {
        const idade = agora - c.comeco
        const passos = Math.floor(c.caminho.total / c.passo)
        const porPasso = (c.duracao * c.passo) / c.caminho.total
        const ultimo = Math.min(passos, Math.floor(idade / porPasso))
        for (let n = Math.max(0, Math.ceil((idade - PEGADA_FICA) / porPasso)); n <= ultimo; n++) {
          rastros.push({ ...pisadaEm(c.caminho, n, c.passo, c.lado * 0.17), id: a.id, chave: `${a.id}-${c.comeco}-${n}`, numero: n, lado: c.lado, idade: idade - n * porPasso })
        }
        if (idade < c.duracao) {
          const p = posicaoEm(c.caminho, (c.caminho.total * idade) / c.duracao)
          // Ao sair de casa, a faixa some junto com os últimos passos.
          const tinta = a.lugar ? 1 : limitar((c.duracao - idade) / 700, 0, 1)
          figuras.push({ id: a.id, andarId: p.andarId, ponto: p, angulo: p.angulo, lado: c.lado, atual: a.atual, andando: true, tinta })
          continue
        }
      }
      if (!a.lugar) continue
      const tinta = animar ? limitar((agora - a.surgiu) / SURGIR, 0, 1) : 1
      figuras.push({ id: a.id, andarId: a.lugar.andarId, ponto: a.lugar.ponto, angulo: a.angulo, lado: a.lado, atual: a.atual, andando: false, tinta })
    }
    return { figuras, rastros }
  }

  /** Pegadas que ficaram para trás quando não havia caminho até o lugar novo. */
  const secando = (agora: number) =>
    fantasmas.filter((f) => agora - f.em < SURGIR).map((f) => ({ ...f, tinta: 1 - (agora - f.em) / SURGIR }))

  /** Enquanto for verdade, a cena muda a cada quadro. */
  function mexendo(agora: number): boolean {
    fantasmas = fantasmas.filter((f) => agora - f.em < SURGIR)
    for (const a of atores) if (a.caminhada && agora > a.caminhada.comeco + a.caminhada.duracao + PEGADA_FICA) a.caminhada = null
    return fantasmas.length > 0 || atores.some((a) => a.caminhada || (a.lugar && agora - a.surgiu < SURGIR))
  }

  return { receber, cena, secando, mexendo }
}

const inverterOuNada = (r: ReturnType<typeof tracarRota>) => r && inverter(r)

export type Palco = ReturnType<typeof criarPalco>
