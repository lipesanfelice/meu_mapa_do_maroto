/** O céu do mapa: que hora é na cidade da casa e que tempo faz. Só funções puras. */

export const MINUTO = 60_000
export const DIA = 24 * 60 * MINUTO

export type Fase = 'noite' | 'amanhecer' | 'dia' | 'entardecer'
export type Tempo = 'limpo' | 'nuvens' | 'nublado' | 'neblina' | 'garoa' | 'chuva' | 'trovoada' | 'neve'

export interface Sol {
  /** Em ms. Valem para qualquer dia: `faseDo` leva ao dia certo. */
  nascer: number
  por: number
}

/** Quanto dura cada passagem, antes e depois de o sol cruzar o horizonte. */
const PASSAGEM = 35 * MINUTO

/** Sem cidade, vale o relógio do aparelho: claro das 6 às 18. */
export function solDoRelogio(agora: number): Sol {
  const as = (hora: number) => new Date(agora).setHours(hora, 0, 0, 0)
  return { nascer: as(6), por: as(18) }
}

/** Uma leitura de ontem ainda serve: o sol muda pouco de um dia para o outro. */
export function faseDo(agora: number, { nascer, por }: Sol): Fase {
  const dias = Math.round((agora - (nascer + por) / 2) / DIA) * DIA
  const [n, p] = [nascer + dias, por + dias]
  if (Math.abs(agora - n) < PASSAGEM) return 'amanhecer'
  if (Math.abs(agora - p) < PASSAGEM) return 'entardecer'
  return agora > n && agora < p ? 'dia' : 'noite'
}

/** Traduz o código de tempo da Organização Meteorológica Mundial (WMO 4677), que o Open-Meteo usa. */
export function tempoDo(codigo: number): Tempo {
  if (codigo >= 95) return 'trovoada'
  if ((codigo >= 71 && codigo <= 77) || codigo === 85 || codigo === 86) return 'neve'
  if (codigo >= 51 && codigo <= 57) return 'garoa'
  if (codigo >= 58 && codigo <= 82) return 'chuva'
  if (codigo === 45 || codigo === 48) return 'neblina'
  if (codigo === 3) return 'nublado'
  return codigo === 2 ? 'nuvens' : 'limpo'
}

const DO_TEMPO: Record<Tempo, string> = {
  limpo: 'Céu limpo', nuvens: 'Algumas nuvens', nublado: 'Nublado', neblina: 'Neblina', garoa: 'Garoa', chuva: 'Chuva', trovoada: 'Trovoada', neve: 'Neve',
}

/** "Chuva em Recife, 24°" */
export const descreverCeu = (cidade: string, tempo: Tempo, graus: number) => `${DO_TEMPO[tempo]} em ${cidade}, ${Math.round(graus) || 0}°`

/** Idade da lua, de 0 (nova) a 1, com 0,5 na cheia. Erra por algumas horas, o que não se vê no desenho. */
export function lua(agora: number): number {
  const NOVA = Date.UTC(2000, 0, 6, 18, 14)
  const CICLO = 29.530588853 * DIA
  const f = ((agora - NOVA) % CICLO) / CICLO
  return f < 0 ? f + 1 : f
}
