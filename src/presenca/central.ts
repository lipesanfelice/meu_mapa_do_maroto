/**
 * Recebe as leituras de todas as fontes, decide o que vale e leva ao banco.
 * Sem internet, guarda a última e envia quando der.
 */
import type { Armazem } from '../casa/loja'
import type { CasaId, ComodoId } from '../tipos'
import type { Leitura, Sensor } from './leitura'
import { CONFIRMAR_A_CADA, contradiz, juntar } from './regras'

export const CHAVE_DA_LEITURA = 'mapa-da-casa:leitura'
/** Leitura que esperou mais que isto não diz mais nada de útil. */
const VENCE = 24 * 60 * 60_000

export type Destino = { casaId: CasaId; comodoId: ComodoId | null }

export interface EstadoDaCentral {
  /** O que os outros ainda não veem. */
  esperando: Leitura | null
  /** Por que ela ainda espera; null enquanto está indo. */
  motivo: 'internet' | 'servidor' | null
}

interface Portas {
  /** Leva ao banco. `ha` é a idade da leitura, em segundos. */
  enviar(l: Leitura, ha: number): Promise<Destino>
  /** O erro é da leitura (link inválido), e repetir não adianta. */
  semConserto(erro: unknown): boolean
  /** O pedido nem chegou ao servidor. */
  semInternet(erro: unknown): boolean
  /** Lê de novo as presenças, antes de a leitura deixar de aparecer como "esperando". */
  aoEnviar(d: Destino): Promise<unknown>
  armazem: Armazem | null
  agora?: () => number
}

export function criarCentral({ enviar, semConserto, semInternet, aoEnviar, armazem, agora = Date.now }: Portas) {
  const ouvintes = new Set<() => void>()
  let estado: EstadoDaCentral = { esperando: carregar(), motivo: null }
  let daPessoa: Leitura | null = null
  let ultimaDoSensor: Leitura | null = null
  let correndo: Promise<Destino | null> | null = null
  let relogio: ReturnType<typeof setTimeout> | undefined
  let falhas = 0

  function carregar(): Leitura | null {
    try {
      const l = JSON.parse(armazem?.getItem(CHAVE_DA_LEITURA) ?? 'null') as Leitura | null
      return l && typeof l.em === 'number' && agora() - l.em < VENCE ? l : null
    } catch {
      return null
    }
  }

  const mudar = (novo: EstadoDaCentral) => {
    estado = novo
    ouvintes.forEach((f) => f())
  }

  function esperar(l: Leitura | null) {
    try {
      if (l) armazem?.setItem(CHAVE_DA_LEITURA, JSON.stringify(l))
      else armazem?.removeItem(CHAVE_DA_LEITURA)
    } catch {
      /* sem armazenamento: vale enquanto o app estiver aberto */
    }
    mudar({ esperando: l, motivo: l && estado.motivo })
  }

  /** Devolve onde a pessoa ficou, ou null se a leitura ficou esperando a internet. */
  function esvaziar(): Promise<Destino | null> {
    clearTimeout(relogio)
    if (!estado.esperando) return Promise.resolve(null)
    return (correndo ??= (async () => {
      try {
        let destino: Destino | null = null
        while (estado.esperando) {
          const l = estado.esperando
          try {
            destino = await enviar(l, Math.max(0, Math.floor((agora() - l.em) / 1000)))
          } catch (e) {
            if (semConserto(e)) {
              if (estado.esperando === l) esperar(null)
              throw e
            }
            falhas++
            mudar({ ...estado, motivo: semInternet(e) ? 'internet' : 'servidor' })
            relogio = setTimeout(() => void esvaziar().catch(() => {}), Math.min(60_000, 2500 * 2 ** falhas))
            return null
          }
          falhas = 0
          await aoEnviar(destino).catch(() => {})
          // Se outra leitura chegou enquanto esta ia, ela é a próxima.
          if (estado.esperando === l) esperar(null)
        }
        return destino
      } finally {
        correndo = null
      }
    })())
  }

  function registrar(nova: Leitura): Promise<Destino | null> {
    if (contradiz(nova, daPessoa)) return Promise.resolve(null)
    if (nova.certeza === 'pessoa') {
      daPessoa = nova
      ultimaDoSensor = null
    } else {
      const repetida = ultimaDoSensor?.onde === nova.onde && nova.em - ultimaDoSensor.em < CONFIRMAR_A_CADA
      if (repetida) return Promise.resolve(null)
      ultimaDoSensor = nova
    }
    esperar(juntar(estado.esperando, nova))
    return esvaziar()
  }

  return {
    ler: () => estado,
    ouvir(f: () => void) {
      ouvintes.add(f)
      return () => void ouvintes.delete(f)
    },
    registrar,
    esvaziar,
    /** Liga os sensores e devolve como desligar todos. */
    ligar(sensores: Sensor[], casaId: CasaId) {
      ultimaDoSensor = null
      const parar = sensores.map((s) => s.ligar(casaId, (l) => void registrar(l).catch(() => {})))
      return () => parar.forEach((f) => f())
    },
    /** Outra pessoa pode usar este aparelho: nada da anterior pode ir em nome dela. */
    esquecer() {
      clearTimeout(relogio)
      daPessoa = ultimaDoSensor = null
      if (estado.esperando) esperar(null)
    },
  }
}
