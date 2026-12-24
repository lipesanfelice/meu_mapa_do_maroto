/** Preferências deste aparelho: movimento, contraste, sons e o que aparece no mapa. Valem para o app todo. */
import { useSyncExternalStore } from 'react'
import { armazemDoAparelho } from '../casa/loja'

const CHAVE = 'mapa-da-casa:ajustes'

export interface Ajustes {
  /** Sem animações. Enquanto a pessoa não escolhe, vale o que o aparelho pede. */
  parado: boolean
  /** Papel liso e tinta mais escura. */
  contraste: boolean
  /** Desligados até a pessoa ligar. */
  sons: boolean
  /** Céu, velas, reações e animais. */
  vivo: boolean
  /** Mostra os nomes mágicos no lugar dos comuns, no mapa. */
  nomesMagicos: boolean
  /** Neve e luzes no Natal, e o que vier em outras épocas. */
  epoca: boolean
}

type Escolhas = Partial<Ajustes>

const pede = (consulta: string) => window.matchMedia(consulta)
const menosMovimento = pede('(prefers-reduced-motion: reduce)')
const maisContraste = pede('(prefers-contrast: more)')

const armazem = armazemDoAparelho()

function carregar(): Escolhas {
  try {
    const lido: unknown = JSON.parse(armazem?.getItem(CHAVE) ?? '{}')
    return lido && typeof lido === 'object' ? lido : {}
  } catch {
    return {}
  }
}

let escolhas = carregar()

const juntar = (): Ajustes => ({
  parado: escolhas.parado ?? menosMovimento.matches,
  contraste: escolhas.contraste ?? maisContraste.matches,
  sons: escolhas.sons ?? false,
  vivo: escolhas.vivo ?? true,
  nomesMagicos: escolhas.nomesMagicos ?? true,
  epoca: escolhas.epoca ?? true,
})

let estado = juntar()
const ouvintes = new Set<() => void>()

function aplicar() {
  estado = juntar()
  const { dataset } = document.documentElement
  dataset.movimento = estado.parado ? 'parado' : 'livre'
  dataset.contraste = estado.contraste ? 'forte' : 'normal'
  ouvintes.forEach((f) => f())
}

aplicar()
menosMovimento.addEventListener('change', aplicar)
maisContraste.addEventListener('change', aplicar)

export function ajustar(mudanca: Escolhas) {
  escolhas = { ...escolhas, ...mudanca }
  try {
    armazem?.setItem(CHAVE, JSON.stringify(escolhas))
  } catch {
    /* sem armazenamento: vale enquanto o app estiver aberto */
  }
  aplicar()
}

export const ajustes = {
  ler: () => estado,
  ouvir(f: () => void) {
    ouvintes.add(f)
    return () => void ouvintes.delete(f)
  },
}

export const useAjustes = () => useSyncExternalStore(ajustes.ouvir, ajustes.ler)

/* ---- A folha de ajustes, que abre de mais de uma tela ---- */

let aberta = false
const daFolha = new Set<() => void>()

export function abrirAjustes(sim: boolean) {
  aberta = sim
  daFolha.forEach((f) => f())
}

export const useAjustesAbertos = () =>
  useSyncExternalStore(
    (f) => {
      daFolha.add(f)
      return () => void daFolha.delete(f)
    },
    () => aberta,
  )
