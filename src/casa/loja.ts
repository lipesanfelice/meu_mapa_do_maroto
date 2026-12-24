/**
 * A casa que está sendo desenhada: guarda no aparelho a cada mudança e lembra o
 * caminho para desfazer e refazer.
 */
import { useSyncExternalStore } from 'react'
import type { AndarId, DadosDaCasa } from '../tipos'
import { casaNova } from './operacoes'

const CHAVE = 'mapa-da-casa:casa'
const VERSAO = 1
const LIMITE = 200

interface Passo {
  dados: DadosDaCasa
  /** Andar em que a mudança foi feita, para o desfazer mostrar o lugar certo. */
  andarId: AndarId
}

export interface EstadoDaLoja {
  dados: DadosDaCasa
  passado: Passo[]
  futuro: Passo[]
  /** false quando o aparelho não deixou guardar (sem espaço ou navegação privada). */
  salvo: boolean
}

type Armazem = Pick<Storage, 'getItem' | 'setItem'>

const LISTAS = ['andares', 'comodos', 'portas', 'escadas', 'moveis', 'moradores', 'presencas'] as const

/** Lê o que foi guardado; null se não der para confiar no conteúdo. */
export function lerGuardado(texto: string): DadosDaCasa | null {
  try {
    const { versao, dados } = JSON.parse(texto)
    const inteiro = versao === VERSAO && dados?.casa?.id && LISTAS.every((l) => Array.isArray(dados[l]))
    return inteiro && dados.andares.length > 0 ? dados : null
  } catch {
    return null
  }
}

export function criarLoja(armazem: Armazem | null) {
  const ouvintes = new Set<() => void>()

  function carregar(): DadosDaCasa {
    try {
      const texto = armazem?.getItem(CHAVE)
      if (!texto) return casaNova()
      const dados = lerGuardado(texto)
      if (dados) return dados
      // Não apaga o que não entendeu: pode ser de uma versão mais nova do app.
      armazem?.setItem(`${CHAVE}:ilegivel`, texto)
    } catch {
      /* armazenamento bloqueado: começa do zero */
    }
    return casaNova()
  }

  function guardar(dados: DadosDaCasa): boolean {
    try {
      if (!armazem) return false
      armazem.setItem(CHAVE, JSON.stringify({ versao: VERSAO, dados }))
      return true
    } catch {
      return false
    }
  }

  let estado: EstadoDaLoja = { dados: carregar(), passado: [], futuro: [], salvo: true }

  const trocar = (novo: Omit<EstadoDaLoja, 'salvo'>, gravar = true) => {
    estado = { ...novo, salvo: gravar ? guardar(novo.dados) : true }
    ouvintes.forEach((avisar) => avisar())
  }

  return {
    ler: () => estado,
    ouvir(avisar: () => void) {
      ouvintes.add(avisar)
      return () => void ouvintes.delete(avisar)
    },
    /** Registra uma mudança pronta. Um arrasto inteiro conta como uma só. */
    mudar(dados: DadosDaCasa, andarId: AndarId) {
      if (dados === estado.dados) return
      const datados = { ...dados, casa: { ...dados.casa, atualizadaEm: new Date().toISOString() } }
      const passado = [...estado.passado, { dados: estado.dados, andarId }].slice(-LIMITE)
      trocar({ dados: datados, passado, futuro: [] })
    },
    /** Devolve o andar em que a mudança desfeita estava. */
    desfazer(): AndarId | null {
      const passo = estado.passado.at(-1)
      if (!passo) return null
      trocar({
        dados: passo.dados,
        passado: estado.passado.slice(0, -1),
        futuro: [...estado.futuro, { dados: estado.dados, andarId: passo.andarId }],
      })
      return passo.andarId
    },
    refazer(): AndarId | null {
      const passo = estado.futuro.at(-1)
      if (!passo) return null
      trocar({
        dados: passo.dados,
        passado: [...estado.passado, { dados: estado.dados, andarId: passo.andarId }],
        futuro: estado.futuro.slice(0, -1),
      })
      return passo.andarId
    },
    /** Outra aba guardou uma versão mais nova: segue com ela. */
    receber(texto: string | null) {
      const dados = texto && lerGuardado(texto)
      if (dados) trocar({ dados, passado: [], futuro: [] }, false)
    },
  }
}

function armazemDoAparelho(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export const loja = criarLoja(typeof window === 'undefined' ? null : armazemDoAparelho())

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE) loja.receber(e.newValue)
  })
}

export const useLoja = () => useSyncExternalStore(loja.ouvir, loja.ler)
