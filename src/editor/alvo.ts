/** O que está debaixo do dedo. As folgas chegam em centímetros. */
import { contem, type Caixa } from '../casa/geometria'
import { caixaDaEscada, caixaDoComodo, caixaDoMovel, comodosDo, escadasDo } from '../casa/operacoes'
import type { AndarId, ComodoId, DadosDaCasa, EscadaId, MovelId, Ponto, PortaId } from '../tipos'

export type Selecao =
  | { tipo: 'comodo'; id: ComodoId }
  | { tipo: 'porta'; id: PortaId }
  | { tipo: 'movel'; id: MovelId }
  | { tipo: 'escada'; id: EscadaId }

/** Lados que a alça puxa: -1 esquerda/cima, 0 nenhum, 1 direita/baixo. */
export interface Alca {
  h: -1 | 0 | 1
  v: -1 | 0 | 1
}

/**
 * Uma alça por lado e nenhuma nos cantos: é do canto de um cômodo que quase
 * sempre se começa a riscar o vizinho, e a alça roubaria esse gesto.
 */
const ALCAS: Alca[] = [{ h: 0, v: -1 }, { h: 1, v: 0 }, { h: 0, v: 1 }, { h: -1, v: 0 }]

/** Pontos das alças, um pouco para fora do cômodo para o dedo não tapar as paredes. */
export function alcasDe(caixa: Caixa, escala: number): { alca: Alca; em: Ponto }[] {
  const fora = 15 / escala
  return ALCAS.map((alca) => ({
    alca,
    em: {
      x: caixa.x + (caixa.l * (alca.h + 1)) / 2 + alca.h * fora,
      y: caixa.y + (caixa.a * (alca.v + 1)) / 2 + alca.v * fora,
    },
  }))
}

export function alcaEm(caixa: Caixa, escala: number, p: Ponto, raio: number): Alca | null {
  let melhor: Alca | null = null
  let menor = raio
  for (const { alca, em } of alcasDe(caixa, escala)) {
    const d = Math.hypot(em.x - p.x, em.y - p.y)
    if (d < menor) {
      menor = d
      melhor = alca
    }
  }
  return melhor
}

export function alvoEm(
  d: DadosDaCasa,
  andarId: AndarId,
  p: Ponto,
  folga: number,
  selecao: Selecao | null,
): Selecao | null {
  const portas = d.portas
    .filter((q) => q.andarId === andarId)
    .map((q) => ({ id: q.id, distancia: Math.hypot(q.centro.x - p.x, q.centro.y - p.y) - q.largura * 0.3 }))
    .sort((a, b) => a.distancia - b.distancia)
  if (portas[0] && portas[0].distancia <= folga) return { tipo: 'porta', id: portas[0].id }

  // O que já está escolhido ganha uma folga maior; o resto, só um pouco.
  const candidatos = [
    ...d.moveis
      .filter((m) => m.andarId === andarId)
      .map((m) => ({ alvo: { tipo: 'movel', id: m.id } as Selecao, caixa: caixaDoMovel(m) })),
    ...escadasDo(d, andarId).map((e) => ({ alvo: { tipo: 'escada', id: e.id } as Selecao, caixa: caixaDaEscada(e) })),
  ].reverse()
  const escolhido = candidatos.find((c) => c.alvo.id === selecao?.id && contem(c.caixa, p, folga))
  if (escolhido) return escolhido.alvo
  const coisa = candidatos.find((c) => contem(c.caixa, p)) ?? candidatos.find((c) => contem(c.caixa, p, folga * 0.3))
  if (coisa) return coisa.alvo

  const comodo = comodosDo(d, andarId).find((c) => contem(caixaDoComodo(c), p))
  return comodo ? { tipo: 'comodo', id: comodo.id } : null
}
