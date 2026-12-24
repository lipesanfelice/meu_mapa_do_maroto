/**
 * Sensor de localização: só responde "em casa" ou "fora".
 *
 * O ponto da casa é marcado pela própria pessoa e fica neste aparelho. Cada
 * posição lida é comparada com ele e descartada na hora: nenhuma coordenada vai
 * para o banco, e nenhuma lista de posições existe em lugar nenhum.
 */
import type { Armazem } from '../casa/loja'
import type { CasaId } from '../tipos'
import type { Leitura, Sensor } from './leitura'

export interface Posicao {
  lat: number
  lng: number
  /** Margem de erro, em metros. */
  margem: number
}

export type SituacaoDoGps =
  | 'desligado'
  | 'procurando'
  | 'em_casa'
  | 'fora'
  /** Chegou uma posição, mas a margem de erro não deixa concluir. */
  | 'impreciso'
  | 'sem_sinal'
  | 'negado'
  /** O navegador quer perguntar de novo, e isso só pode acontecer depois de um toque. */
  | 'falta_permitir'
  /** Endereço sem https, ou aparelho sem localização. */
  | 'indisponivel'

export interface EstadoDoGps {
  situacao: SituacaoDoGps
  margem: number | null
}

/** Distância do ponto da casa que ainda conta como "em casa": o lote e a calçada. */
export const RAIO = 80
/** Margem máxima para acreditar em um "em casa" e para marcar o ponto da casa. */
export const MARGEM_BOA = 100
/** Com esta, não vale a pena esperar uma melhor. */
const MARGEM_OTIMA = 30
const A_CADA = 2 * 60_000
const CONFERIR_EM = 15_000
/** Sem conclusão, tenta de novo antes. */
const INSISTIR_EM = 30_000
// Aceita posição de até 10 s: menos que CONFERIR_EM, senão a conferência leria a mesma.
const OPCOES: PositionOptions = { enableHighAccuracy: true, timeout: 20_000, maximumAge: 10_000 }

/** Metros entre dois pontos. Para as distâncias daqui, a Terra é plana. */
export function distancia(a: Omit<Posicao, 'margem'>, b: Omit<Posicao, 'margem'>): number {
  const rad = Math.PI / 180
  // O menor caminho, mesmo com a linha de data (180°) no meio.
  const dLng = ((b.lng - a.lng + 540) % 360) - 180
  const x = dLng * rad * Math.cos(((a.lat + b.lat) / 2) * rad)
  const y = (b.lat - a.lat) * rad
  return Math.hypot(x, y) * 6_371_000
}

/** null: a margem de erro não deixa dizer. Na dúvida, não muda nada. */
export function avaliar(casa: Posicao, p: Posicao): 'em_casa' | 'fora' | null {
  const d = distancia(casa, p)
  if (d - p.margem - casa.margem > RAIO) return 'fora'
  if (d <= RAIO && p.margem <= MARGEM_BOA) return 'em_casa'
  return null
}

export class FalhaDoGps extends Error {
  constructor(readonly situacao: 'negado' | 'sem_sinal' | 'impreciso' | 'indisponivel', readonly margem: number | null = null) {
    super(`gps_${situacao}`)
  }
}

interface Portas {
  /** null: o navegador não oferece localização aqui. */
  gps: Pick<Geolocation, 'getCurrentPosition' | 'watchPosition' | 'clearWatch'> | null
  /** O que o navegador diz da permissão, sem perguntar à pessoa. */
  permissao(): Promise<PermissionState | null>
  armazem: Armazem | null
  agora?: () => number
}

const PREFIXO = 'mapa-da-casa:ponto:'

export function criarLocalizacao({ gps, permissao, armazem, agora = Date.now }: Portas) {
  const ouvintes = new Set<() => void>()
  let estado: EstadoDoGps = { situacao: 'desligado', margem: null }
  let refazer: (() => void) | null = null

  const mudar = (situacao: SituacaoDoGps, margem: number | null = null) => {
    if (estado.situacao === situacao && estado.margem === margem) return
    estado = { situacao, margem }
    ouvintes.forEach((f) => f())
  }

  function lerPonto(casaId: CasaId): Posicao | null {
    try {
      const p = JSON.parse(armazem?.getItem(PREFIXO + casaId) ?? 'null')
      return Number.isFinite(p?.lat) && Number.isFinite(p?.lng) && Number.isFinite(p?.margem) ? p : null
    } catch {
      return null
    }
  }

  const ler = ({ coords }: GeolocationPosition): Posicao =>
    ({ lat: coords.latitude, lng: coords.longitude, margem: Math.round(coords.accuracy) })
  // 1: a pessoa ou o sistema não deixou. 2: sem posição. 3: demorou demais.
  const falhaDe = (e: GeolocationPositionError) => new FalhaDoGps(e.code === 1 ? 'negado' : 'sem_sinal')

  function medir(): Promise<Posicao> {
    return new Promise((certo, errado) => {
      if (!gps) return errado(new FalhaDoGps('indisponivel'))
      gps.getCurrentPosition(
        (p) => certo(ler(p)),
        (e) => errado(falhaDe(e)),
        OPCOES,
      )
    })
  }

  /** A primeira posição costuma ser grosseira: escuta por uns segundos e fica com a melhor. */
  function medirBem(): Promise<Posicao> {
    return new Promise((certo, errado) => {
      if (!gps) return errado(new FalhaDoGps('indisponivel'))
      let melhor: Posicao | null = null
      const acabar = (erro?: FalhaDoGps) => {
        gps.clearWatch(escuta)
        clearTimeout(prazo)
        if (melhor) certo(melhor)
        else if (erro) errado(erro)
      }
      const escuta = gps.watchPosition(
        (p) => {
          const lida = ler(p)
          if (!melhor || lida.margem < melhor.margem) melhor = lida
          if (melhor.margem <= MARGEM_OTIMA) acabar()
        },
        (e) => acabar(falhaDe(e)),
        OPCOES,
      )
      // Depois do prazo, a primeira que chegar serve; se nenhuma vier, o próprio GPS avisa.
      const prazo = setTimeout(() => melhor && acabar(), 12_000)
    })
  }

  const sensor: Sensor = {
    ligar(casaId, aoLer) {
      let ativo = true
      let relogio: ReturnType<typeof setTimeout> | undefined
      let foraSeguidas = 0
      let vez = 0

      const passo = async (comToque = false) => {
        clearTimeout(relogio)
        const esta = ++vez
        const casa = lerPonto(casaId)
        if (!casa) return mudar('desligado')
        // Perguntar sozinho, ao abrir o app, assusta e costuma virar um "não".
        const p = await permissao()
        if (!ativo || esta !== vez) return
        if (p === 'denied') return mudar('negado')
        if (p === 'prompt' && !comToque) return mudar('falta_permitir')
        if (estado.situacao !== 'em_casa' && estado.situacao !== 'fora') mudar('procurando')

        let proxima = A_CADA
        try {
          const lida = await medir()
          if (!ativo || esta !== vez) return
          const onde = avaliar(casa, lida)
          foraSeguidas = onde === 'fora' ? foraSeguidas + 1 : 0
          if (onde === 'fora' && foraSeguidas < 2) {
            // Um salto do GPS não tira ninguém de casa: confere outra vez.
            proxima = CONFERIR_EM
          } else if (onde) {
            mudar(onde, lida.margem)
            const leitura: Leitura = { onde, casaId, certeza: 'sensor', em: agora() }
            aoLer(leitura)
          } else {
            mudar('impreciso', lida.margem)
            proxima = INSISTIR_EM
          }
        } catch (e) {
          if (!ativo || esta !== vez) return
          const { situacao } = e as FalhaDoGps
          mudar(situacao)
          if (situacao === 'negado' || situacao === 'indisponivel') return
          proxima = INSISTIR_EM
        }
        relogio = setTimeout(() => void passo(), proxima)
      }

      refazer = () => void passo(true)
      void passo()
      return () => {
        ativo = false
        clearTimeout(relogio)
        refazer = null
        mudar('desligado')
      }
    },
  }

  return {
    sensor,
    ler: () => estado,
    ouvir(f: () => void) {
      ouvintes.add(f)
      return () => void ouvintes.delete(f)
    },
    ligado: (casaId: CasaId) => lerPonto(casaId) !== null,
    /** Mede de novo agora. Vem de um toque, então pode abrir a pergunta do navegador. */
    tentarDeNovo: () => refazer?.(),
    /** A pessoa diz que está em casa: guarda este ponto, se ele for bom. Lança `FalhaDoGps`. */
    async marcarCasa(casaId: CasaId) {
      const melhor = await medirBem()
      if (melhor.margem > MARGEM_BOA) throw new FalhaDoGps('impreciso', melhor.margem)
      armazem?.setItem(PREFIXO + casaId, JSON.stringify(melhor))
      refazer?.()
    },
    desligar(casaId: CasaId) {
      armazem?.removeItem(PREFIXO + casaId)
      refazer?.()
    },
  }
}

/** Apaga deste aparelho os pontos das casas, menos os das que ficam. */
export function limparPontos(armazem: Storage, ficam: CasaId[] = []) {
  for (const k of Object.keys(armazem)) {
    if (k.startsWith(PREFIXO) && !ficam.some((id) => k === PREFIXO + id)) armazem.removeItem(k)
  }
}
