/** Velas e reações: em que canto do cômodo ficam e qual combina com ele. Só funções puras. */
import { contem, type Caixa } from '../casa/geometria'
import { caixaDaEscada, caixaDoComodo, caixaDoMovel, escadasDo } from '../casa/operacoes'
import { vagasDoComodo } from '../mapa/vagas'
import { nomeNoComodo } from '../planta/nome'
import type { Comodo, DadosDaCasa, Ponto, TipoDeComodo, TipoDeMovel } from '../tipos'
import type { Fase } from './ceu'

export type Reacao = 'vapor' | 'estrelas' | 'bolhas' | 'notas' | 'papeis' | 'fumaca' | 'folhas' | 'vagalumes' | 'brilho'

/** Quem está dormindo vê estrelas em qualquer cômodo. */
export function reacaoDo(tipo: TipoDeComodo, fase: Fase, dormindo: boolean): Reacao {
  if (dormindo) return 'estrelas'
  switch (tipo) {
    case 'cozinha': return 'vapor'
    case 'quarto': return 'estrelas'
    case 'banheiro': case 'lavanderia': return 'bolhas'
    case 'sala': return 'notas'
    case 'escritorio': return 'papeis'
    case 'garagem': return 'fumaca'
    case 'area_externa': return fase === 'noite' ? 'vagalumes' : 'folhas'
    default: return 'brilho'
  }
}

const DE_ONDE_SAI: Partial<Record<Reacao, TipoDeMovel[]>> = {
  vapor: ['fogao', 'pia_cozinha', 'mesa'],
  estrelas: ['cama_casal', 'cama_solteiro'],
  bolhas: ['chuveiro', 'lavatorio'],
  notas: ['estante', 'mesa_centro', 'sofa'],
  papeis: ['escrivaninha', 'estante'],
}

/** O fogão para o vapor, a cama para as estrelas. Sem o móvel, o meio do cômodo. */
export function fonteDa(d: DadosDaCasa, comodo: Comodo, qual: Reacao): Ponto {
  const sala = caixaDoComodo(comodo)
  const dentro = d.moveis.filter((m) => m.andarId === comodo.andarId && contem(sala, m.centro))
  for (const tipo of DE_ONDE_SAI[qual] ?? []) {
    const movel = dentro.find((m) => m.tipo === tipo)
    if (movel) return movel.centro
  }
  return { x: sala.x + sala.l / 2, y: sala.y + sala.a / 2 }
}

const tapado = (c: Caixa, por: Caixa) => {
  const l = Math.min(c.x + c.l, por.x + por.l) - Math.max(c.x, por.x)
  const a = Math.min(c.y + c.a, por.y + por.a) - Math.max(c.y, por.y)
  return l > 0 && a > 0 ? (l * a) / (c.l * c.a) : 0
}

/** A vela vai para o canto mais livre. Devolve a caixa dela, em cm. */
export function lugarDaVela(d: DadosDaCasa, comodo: Comodo, altura: number, tamanho: number): Caixa {
  const sala = caixaDoComodo(comodo)
  const a = Math.min(altura, sala.a * 0.3)
  const l = a * 0.6
  const moveis = [...d.moveis.filter((m) => m.andarId === comodo.andarId).map(caixaDoMovel), ...escadasDo(d, comodo.andarId).map(caixaDaEscada)]
  const nome = nomeNoComodo(comodo, 34 / tamanho, moveis).caixa
  const portas = d.portas.filter((p) => p.liga.includes(comodo.id)).map(({ centro: c, largura: v }) => ({ x: c.x - v * 0.8, y: c.y - v * 0.8, l: v * 1.6, a: v * 1.6 }))
  // Onde fica a primeira pessoa que chega, na mesma conta do palco.
  const { lado, pontos } = vagasDoComodo(sala, 1, tamanho, moveis, nome, portas)
  const pessoa = { x: pontos[0]!.x - lado / 2, y: pontos[0]!.y - lado / 2, l: lado, a: lado }
  const beira = 12
  let melhor: Caixa | null = null
  let menor = Infinity
  for (const [i, x] of [sala.x + sala.l - beira - l, sala.x + beira, sala.x + (sala.l - l) / 2].entries()) {
    for (const [j, y] of [sala.y + beira, sala.y + sala.a - beira - a, sala.y + (sala.a - a) / 2].entries()) {
      // O meio do cômodo é de quem está nele.
      if (i === 2 && j === 2) continue
      const c = { x, y, l, a }
      const custo = moveis.reduce((s, m) => s + tapado(c, m), 0) * 4 + tapado(c, nome) * 6 + tapado(c, pessoa) * 6 + portas.reduce((s, p) => s + tapado(c, p), 0) * 3 + (i + j) * 0.1 + (i === 2 && j === 1 ? 3 : 0)
      if (custo < menor) [melhor, menor] = [c, custo]
    }
  }
  return melhor!
}
