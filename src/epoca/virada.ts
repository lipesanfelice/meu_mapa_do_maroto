/**
 * O Ano Novo, que se soma ao tema da época em 31 de dezembro e 1º de janeiro.
 * Vale o relógio do aparelho. Só funções puras, e o relógio que as chama.
 */
import { useEffect, useState } from 'react'
import type { Tema } from './epoca'

const SEGUNDO = 1000
const MINUTO = 60 * SEGUNDO
/** Logo depois da meia-noite há mais fogos, e o mapa não descansa. */
const AUGE = 10 * MINUTO

export interface Virada {
  /** O ano que chega, ou que acabou de chegar. */
  ano: number
  /** Milissegundos até a meia-noite; negativo depois dela. */
  falta: number
  /** 10, 9, 8… nos últimos segundos. */
  contagem: number | null
  /** Os primeiros segundos do ano. */
  brinde: boolean
  /** Quantos fogos há no céu ao mesmo tempo. */
  fogos: number
  /** Muda enquanto a virada merece a tela acordada. */
  pulso: string
}

export function viradaEm(agora: number): Virada | null {
  const d = new Date(agora)
  const [mes, dia] = [d.getMonth(), d.getDate()]
  const vespera = mes === 11 && dia === 31
  if (!vespera && !(mes === 0 && dia === 1)) return null
  const ano = d.getFullYear() + (vespera ? 1 : 0)
  const falta = new Date(ano, 0, 1).getTime() - agora
  const auge = falta <= MINUTO && falta > -AUGE
  return {
    ano,
    falta,
    contagem: falta > 0 && falta <= 10 * SEGUNDO ? Math.ceil(falta / SEGUNDO) : null,
    brinde: falta <= 0 && falta > -12 * SEGUNDO,
    fogos: falta <= 0 && auge ? 10 : d.getHours() >= 18 || d.getHours() < 6 ? 6 : 4,
    pulso: auge ? String(Math.floor(falta / (MINUTO / 2))) : '',
  }
}

/** "Faltam 4 h 28 min para 2027" ou "Feliz 2027!". */
export function dizerVirada({ ano, falta }: Virada): string {
  if (falta <= 0) return `Feliz ${ano}!`
  const minutos = Math.ceil(falta / MINUTO)
  const [h, m] = [Math.floor(minutos / 60), minutos % 60]
  return `${minutos === 1 || (h === 1 && !m) ? 'Falta' : 'Faltam'} ${[h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ')} para ${ano}`
}

/** Quanto esperar até a próxima mudança: segundos perto da meia-noite, minutos no resto. */
export function esperaDaVirada(agora: number): number {
  const v = viradaEm(agora)
  const passo = v && v.falta <= 70 * SEGUNDO && v.falta > -14 * SEGUNDO ? SEGUNDO : MINUTO
  return passo - (agora % passo) + 5
}

export function useVirada(tema: Tema | null): Virada | null {
  const [agora, setAgora] = useState(Date.now)
  useEffect(() => {
    if (!tema) return
    let relogio: ReturnType<typeof setTimeout>
    const bater = () => {
      clearTimeout(relogio)
      setAgora(Date.now())
      relogio = setTimeout(bater, esperaDaVirada(Date.now()))
    }
    bater()
    // Com a tela apagada o relógio atrasa: ao voltar, acerta na hora.
    document.addEventListener('visibilitychange', bater)
    return () => {
      clearTimeout(relogio)
      document.removeEventListener('visibilitychange', bater)
    }
  }, [tema])
  return tema && viradaEm(agora)
}
