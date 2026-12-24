/**
 * A planta aberta: guarda no aparelho a cada mudança e lembra o caminho para
 * desfazer e refazer. Sem login, é a planta deste aparelho; com login, é a cópia
 * local da casa aberta, que src/nuvem/sincronia.ts mantém igual à do banco.
 */
import { useSyncExternalStore } from 'react'
import type { AndarId, DadosDaCasa } from '../tipos'
import { casaNova } from './operacoes'

/** Onde fica a planta desenhada sem login. */
export const CHAVE_DO_APARELHO = 'mapa-da-casa:casa'
/** Formato da planta, no aparelho e no banco. */
export const VERSAO = 1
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

export type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const LISTAS = ['andares', 'comodos', 'portas', 'escadas', 'moveis'] as const

/** Devolve os dados se a versão e a forma forem as que este app conhece; senão, null. */
export function conferir(versao: unknown, dados: any): DadosDaCasa | null {
  const inteiro = versao === VERSAO && dados?.casa?.id && LISTAS.every((l) => Array.isArray(dados[l]))
  return inteiro && dados.andares.length > 0 ? dados : null
}

/** Lê o que foi guardado; null se não der para confiar no conteúdo. */
export function lerGuardado(texto: string): DadosDaCasa | null {
  try {
    const { versao, dados } = JSON.parse(texto)
    return conferir(versao, dados)
  } catch {
    return null
  }
}

export function criarLoja(armazem: Armazem | null) {
  const ouvintes = new Set<() => void>()
  let chave = CHAVE_DO_APARELHO
  let aoMudar: (() => void) | null = null

  function carregar(): DadosDaCasa {
    try {
      const texto = armazem?.getItem(chave)
      if (!texto) return casaNova()
      const dados = lerGuardado(texto)
      if (dados) return dados
      // Não apaga o que não entendeu: pode ser de uma versão mais nova do app.
      armazem?.setItem(`${chave}:ilegivel`, texto)
    } catch {
      /* armazenamento bloqueado: começa do zero */
    }
    return casaNova()
  }

  function guardar(dados: DadosDaCasa): boolean {
    try {
      if (!armazem) return false
      armazem.setItem(chave, JSON.stringify({ versao: VERSAO, dados }))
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

  /** Mudança feita pela pessoa, que precisa chegar ao banco. */
  const trocarAqui = (novo: Omit<EstadoDaLoja, 'salvo'>) => {
    trocar(novo)
    aoMudar?.()
  }

  return {
    ler: () => estado,
    ouvir(avisar: () => void) {
      ouvintes.add(avisar)
      return () => void ouvintes.delete(avisar)
    },
    chave: () => chave,
    /** Passa a mostrar e a guardar outra planta. `avisarMudanca` só ouve mudanças feitas aqui. */
    abrir(novaChave: string, avisarMudanca: (() => void) | null = null) {
      aoMudar = avisarMudanca
      if (novaChave === chave) return
      chave = novaChave
      trocar({ dados: carregar(), passado: [], futuro: [] }, false)
    },
    /** Registra uma mudança pronta. Um arrasto inteiro conta como uma só. */
    mudar(dados: DadosDaCasa, andarId: AndarId) {
      if (dados === estado.dados) return
      const datados = { ...dados, casa: { ...dados.casa, atualizadaEm: new Date().toISOString() } }
      const passado = [...estado.passado, { dados: estado.dados, andarId }].slice(-LIMITE)
      trocarAqui({ dados: datados, passado, futuro: [] })
    },
    /** Devolve o andar em que a mudança desfeita estava. */
    desfazer(): AndarId | null {
      const passo = estado.passado.at(-1)
      if (!passo) return null
      trocarAqui({
        dados: passo.dados,
        passado: estado.passado.slice(0, -1),
        futuro: [...estado.futuro, { dados: estado.dados, andarId: passo.andarId }],
      })
      return passo.andarId
    },
    refazer(): AndarId | null {
      const passo = estado.futuro.at(-1)
      if (!passo) return null
      trocarAqui({
        dados: passo.dados,
        passado: [...estado.passado, { dados: estado.dados, andarId: passo.andarId }],
        futuro: estado.futuro.slice(0, -1),
      })
      return passo.andarId
    },
    /** Outra aba guardou uma versão mais nova: segue com ela. */
    receberDeOutraAba(texto: string | null) {
      const dados = texto && lerGuardado(texto)
      if (dados) trocar({ dados, passado: [], futuro: [] }, false)
    },
    /** A planta mudou em outro aparelho: segue com ela, e guarda a cópia. */
    receberDoBanco(dados: DadosDaCasa) {
      trocar({ dados, passado: [], futuro: [] })
    },
  }
}

export function armazemDoAparelho(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export const loja = criarLoja(armazemDoAparelho())

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === loja.chave()) loja.receberDeOutraAba(e.newValue)
  })
}

export const useLoja = () => useSyncExternalStore(loja.ouvir, loja.ler)
