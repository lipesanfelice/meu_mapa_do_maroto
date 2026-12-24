/**
 * Mantém a cópia local da planta igual à do banco.
 *
 * A pessoa desenha sempre na cópia local, com ou sem rede. Cada planta no banco
 * tem um número de versão, e só se grava por cima da versão que se conhece. Se
 * os dois lados mudaram, ninguém é sobrescrito em silêncio: a pessoa escolhe.
 */
import type { criarLoja, Armazem } from '../casa/loja'
import type { DadosDaCasa } from '../tipos'

export type SituacaoDaPlanta = 'abrindo' | 'salva' | 'salvando' | 'sem_rede' | 'conflito'

export interface PlantaDoBanco {
  versao: number
  dados: DadosDaCasa
}

export interface Remoto {
  /** null: sem acesso à casa, ou ela não existe mais. */
  ler(): Promise<PlantaDoBanco | null>
  /** Grava se a versão ainda for `base`. Devolve a nova versão, ou null se não gravou. */
  gravar(dados: DadosDaCasa, base: number): Promise<number | null>
}

/** Fica ao lado da cópia local, para uma mudança sem rede sobreviver ao fechar o app. */
interface Marca {
  versao: number
  pendente: boolean
}

interface Opcoes {
  loja: ReturnType<typeof criarLoja>
  armazem: Armazem | null
  chave: string
  remoto: Remoto
  aoMudarSituacao: (s: SituacaoDaPlanta) => void
  /** Espera depois da última mudança, para um arrasto não virar dez gravações. */
  espera?: number
}

/** Compara conteúdo: o banco devolve as chaves em outra ordem. */
export function igual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false
  const chaves = Object.keys(a)
  return (
    chaves.length === Object.keys(b).length &&
    chaves.every((k) => k in b && igual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
  )
}

const mesmoDesenho = (a: DadosDaCasa, b: DadosDaCasa) => igual({ ...a, casa: 0 }, { ...b, casa: 0 })

export const chaveDaMarca = (chave: string) => `${chave}:versao`

export function criarSincronia({ loja, armazem, chave, remoto, aoMudarSituacao, espera = 700 }: Opcoes) {
  let marca: Marca | null = null
  let conflito: PlantaDoBanco | null = null
  let correndo: Promise<void> | null = null
  let repetir = false
  let encerrada = false
  let relogio: ReturnType<typeof setTimeout> | undefined
  let falhas = 0

  // Sempre relida do armazém, porque outra aba pode ter gravado no meio tempo.
  function lerMarca(): Marca | null {
    try {
      const texto = armazem?.getItem(chaveDaMarca(chave))
      if (texto) marca = JSON.parse(texto)
    } catch {
      /* fica com a que está na memória */
    }
    return marca
  }

  function marcar(nova: Marca) {
    marca = nova
    try {
      armazem?.setItem(chaveDaMarca(chave), JSON.stringify(nova))
    } catch {
      /* sem espaço: vale a da memória */
    }
  }

  const avisar = (s: SituacaoDaPlanta) => {
    if (!encerrada) aoMudarSituacao(s)
  }

  const agendar = (ms: number) => {
    clearTimeout(relogio)
    if (!encerrada) relogio = setTimeout(() => void sincronizar(), ms)
  }

  async function passo() {
    const antes = lerMarca()
    if (antes?.pendente) {
      const enviados = loja.ler().dados
      const versao = await remoto.gravar(enviados, antes.versao)
      if (encerrada) return
      if (versao !== null) {
        const mudouDeNovo = loja.ler().dados !== enviados
        marcar({ versao, pendente: mudouDeNovo })
        if (mudouDeNovo) repetir = true
        return
      }
    }
    const doBanco = await remoto.ler()
    if (encerrada) return
    if (!doBanco) throw new Error('sem acesso à planta')
    const agora = lerMarca()
    if (!agora?.pendente || mesmoDesenho(doBanco.dados, loja.ler().dados)) {
      if (doBanco.versao !== agora?.versao && !mesmoDesenho(doBanco.dados, loja.ler().dados)) loja.receberDoBanco(doBanco.dados)
      marcar({ versao: doBanco.versao, pendente: false })
    } else if (doBanco.versao !== agora.versao) {
      conflito = doBanco
    } else if (!antes?.pendente) {
      repetir = true // mudou aqui enquanto lia: agora é a vez de gravar
    } else {
      throw new Error('o banco recusou a gravação')
    }
  }

  function sincronizar(): Promise<void> {
    if (encerrada || conflito) return Promise.resolve()
    clearTimeout(relogio)
    if (correndo) {
      repetir = true
      return correndo
    }
    correndo = (async () => {
      try {
        do {
          repetir = false
          await passo()
        } while (repetir && !conflito && !encerrada)
        falhas = 0
        avisar(conflito ? 'conflito' : lerMarca()?.pendente ? 'salvando' : 'salva')
      } catch {
        falhas++
        // Sem cópia local não há o que mostrar ainda: continua "abrindo".
        avisar(marca ? 'sem_rede' : 'abrindo')
        agendar(Math.min(60_000, 2000 * 2 ** falhas))
      } finally {
        correndo = null
      }
    })()
    return correndo
  }

  return {
    abrir() {
      const temCopia = lerMarca() !== null
      loja.abrir(chave, () => {
        marcar({ versao: lerMarca()?.versao ?? 0, pendente: true })
        if (conflito) return
        avisar('salvando')
        agendar(espera)
      })
      avisar(temCopia ? (marca!.pendente ? 'salvando' : 'salva') : 'abrindo')
      return sincronizar()
    },
    sincronizar,
    pendente: () => lerMarca()?.pendente ?? false,
    /** Resolve o conflito com a planta deste aparelho ou com a que está no banco. */
    escolher(qual: 'deste_aparelho' | 'da_casa') {
      if (!conflito) return Promise.resolve()
      const { versao, dados } = conflito
      conflito = null
      if (qual === 'da_casa') loja.receberDoBanco(dados)
      marcar({ versao, pendente: qual === 'deste_aparelho' })
      avisar('salvando')
      return sincronizar()
    },
    encerrar() {
      encerrada = true
      clearTimeout(relogio)
    },
  }
}
