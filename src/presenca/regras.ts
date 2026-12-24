/** As regras da presença, sem tela, banco ou GPS. */
import type { ComodoId, Presenca } from '../tipos'
import type { Leitura } from './leitura'

const MINUTO = 60_000

/** Sem notícia há mais tempo que isto, a presença vira "visto por último". */
export const VALIDADE = 30 * MINUTO
/** De quanto em quanto tempo um sensor confirma ao banco que nada mudou. */
export const CONFIRMAR_A_CADA = 5 * MINUTO
/** Por quanto tempo o que a pessoa disse vale mais do que um sensor que discorda. */
export const PALAVRA_DA_PESSOA = 10 * MINUTO

/* ---- Frescor ---- */

export interface Retrato {
  situacao: 'em_casa' | 'fora' | 'desconhecida'
  comodoId: ComodoId | null
  /** A situação ainda vale agora? */
  atual: boolean
  /** E o cômodo? O GPS confirma a casa, mas não o cômodo. */
  comodoAtual: boolean
  /** De quando é a notícia que ficou velha, para o "visto por último". */
  desde: number | null
}

export function retratar(p: Presenca | undefined, agora: number): Retrato {
  if (!p || p.situacao === 'desconhecida') {
    return { situacao: 'desconhecida', comodoId: null, atual: false, comodoAtual: false, desde: null }
  }
  const nova = (em: number | null) => em !== null && agora - em < VALIDADE
  const comodoId = p.situacao === 'em_casa' ? p.comodoId : null
  const comodoEm = p.situacao === 'em_casa' ? p.comodoEm : null
  const atual = nova(p.vistoEm)
  const comodoAtual = atual && comodoId !== null && nova(comodoEm)
  return {
    situacao: p.situacao,
    comodoId,
    atual,
    comodoAtual,
    desde: comodoId !== null && !comodoAtual ? comodoEm : atual ? null : p.vistoEm,
  }
}

export function haQuanto(em: number, agora: number): string {
  const min = Math.max(0, Math.floor((agora - em) / MINUTO))
  if (min < 1) return 'agora há pouco'
  if (min < 60) return `há ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `há ${h} h`
  const dias = Math.floor(h / 24)
  return dias === 1 ? 'há 1 dia' : `há ${dias} dias`
}

export function descrever(p: Presenca | undefined, nomeDoComodo: (id: ComodoId) => string | undefined, agora: number): string {
  const r = retratar(p, agora)
  if (r.situacao === 'desconhecida') return 'sem informação'
  // O cômodo pode ter sido apagado da planta: sobra só "em casa".
  const comodo = r.comodoId ? nomeDoComodo(r.comodoId) : undefined
  if (r.atual && (!comodo || r.comodoAtual)) return comodo ?? (r.situacao === 'fora' ? 'fora de casa' : 'em casa')
  const onde = comodo ?? (r.situacao === 'fora' ? 'fora de casa' : 'em casa')
  const velho = `visto por último ${haQuanto(r.desde ?? p!.vistoEm, agora)}: ${onde}`
  return r.atual ? `em casa, ${velho}` : velho
}

/* ---- Leituras ---- */

const emCasa = (l: Leitura) => l.onde !== 'fora'

/** Uma leitura de sensor que contradiz o que a pessoa disse há pouco é ignorada. */
export function contradiz(nova: Leitura, daPessoa: Leitura | null): boolean {
  if (nova.certeza === 'pessoa' || !daPessoa || nova.em - daPessoa.em >= PALAVRA_DA_PESSOA) return false
  return emCasa(nova) !== emCasa(daPessoa)
}

/**
 * Só uma leitura espera a internet, nunca uma lista: guardar todas seria um
 * histórico. A nova substitui a antiga, salvo se ela souber menos.
 */
export function juntar(esperando: Leitura | null, nova: Leitura): Leitura {
  const sabeMenos = nova.certeza === 'sensor' && nova.onde === 'em_casa'
  return esperando && sabeMenos && emCasa(esperando) ? esperando : nova
}

/** Mostra na presença, neste aparelho, o que ainda não chegou ao banco. */
export function aplicar(p: Presenca, l: Leitura | null): Presenca {
  if (!l || l.onde === 'etiqueta') return p
  const base = { moradorId: p.moradorId, vistoEm: l.em }
  if (l.onde === 'fora') return { ...base, situacao: 'fora' }
  if (l.onde === 'comodo') return { ...base, situacao: 'em_casa', comodoId: l.comodoId, comodoEm: l.em }
  const mantem = l.certeza === 'sensor' && p.situacao === 'em_casa'
  return { ...base, situacao: 'em_casa', comodoId: mantem ? p.comodoId : null, comodoEm: mantem ? p.comodoEm : null }
}
