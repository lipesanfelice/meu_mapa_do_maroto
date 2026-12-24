/**
 * Liga o módulo de presença ao app: banco, navegador e telas.
 *
 * Para aceitar um sensor novo, crie um arquivo que cumpra `Sensor` (leitura.ts)
 * e acrescente-o a SENSORES. Nada mais precisa mudar.
 */
import { useEffect, useState, useSyncExternalStore } from 'react'
import { armazemDoAparelho } from '../casa/loja'
import { marcarPresenca } from '../nuvem/banco'
import { semInternet } from '../nuvem/erros'
import { enviarPlanta, lerPresencas, nuvem, useNuvem } from '../nuvem/nuvem'
import type { CasaId, ComodoId, MoradorId, Presenca } from '../tipos'
import { criarCentral, type Destino } from './central'
import type { Sensor } from './leitura'
import { criarLocalizacao } from './localizacao'
import { aplicar } from './regras'

const armazem = armazemDoAparelho()

export const localizacao = criarLocalizacao({
  // Fora de https o navegador recusa sem explicar.
  gps: window.isSecureContext && 'geolocation' in navigator ? navigator.geolocation : null,
  async permissao() {
    try {
      return (await navigator.permissions.query({ name: 'geolocation' })).state
    } catch {
      return null // navegador que não sabe responder: só tentando
    }
  },
  armazem,
})

const SENSORES: Sensor[] = [localizacao.sensor]

const entrou = () => typeof nuvem.ler().conta !== 'string'

const central = criarCentral({
  async enviar(l, ha) {
    if (!entrou()) throw new Error('ainda sem conta')
    if (l.onde === 'comodo') await enviarPlanta()
    return marcarPresenca(l, ha)
  },
  // P0001: o banco disse não. PGRST20x: falta rodar o SQL. O resto pode ser a rede.
  semConserto: (e) => /^(P0001|2[23]\w{3}|PGRST20\d)$/.test((e as { code?: string })?.code ?? ''),
  semInternet,
  aoEnviar: lerPresencas,
  armazem,
})

/* ---- Quando os sensores funcionam ---- */

let ligadosEm: CasaId | null = null
let desligar: (() => void) | null = null

/** Só com casa aberta, pessoa visível e app na tela. */
function ajustarSensores() {
  const { casa, invisivel } = nuvem.ler()
  const querida = casa && invisivel === false && document.visibilityState === 'visible' ? casa.id : null
  if (querida === ligadosEm) return
  desligar?.()
  desligar = querida ? central.ligar(SENSORES, querida) : null
  ligadosEm = querida
}

let contaAnterior = nuvem.ler().conta
nuvem.ouvir(() => {
  const { conta } = nuvem.ler()
  if (conta !== contaAnterior) {
    contaAnterior = conta
    if (conta === 'fora') central.esquecer()
    else if (entrou()) enviarOQueEspera()
  }
  ajustarSensores()
})

const enviarOQueEspera = () => void central.esvaziar().catch(() => {})
window.addEventListener('online', enviarOQueEspera)
document.addEventListener('visibilitychange', () => {
  ajustarSensores()
  if (document.visibilityState === 'visible') enviarOQueEspera()
})

/* ---- O que as telas pedem ---- */

/** Todas devolvem null quando a leitura ficou esperando a internet. */
const daPessoa = () => ({ certeza: 'pessoa', em: Date.now() }) as const
export const estouNoComodo = (casaId: CasaId, comodoId: ComodoId) => central.registrar({ onde: 'comodo', casaId, comodoId, ...daPessoa() })
export const estouEmCasa = (casaId: CasaId) => central.registrar({ onde: 'em_casa', casaId, ...daPessoa() })
export const estouFora = (casaId: CasaId) => central.registrar({ onde: 'fora', casaId, ...daPessoa() })
export const abriEtiqueta = (segredo: string): Promise<Destino | null> =>
  central.registrar({ onde: 'etiqueta', segredo, ...daPessoa() })

/** As presenças da casa aberta, já com o que este aparelho ainda não conseguiu enviar. */
export function usePresencas() {
  const { casa, presencas } = useNuvem()
  const { esperando, motivo } = useSyncExternalStore(central.ouvir, central.ler)
  const eu = casa?.eu.id
  const daCasa = esperando && (esperando.onde === 'etiqueta' || esperando.casaId === casa?.id) ? esperando : null
  const de = (id: MoradorId): Presenca | undefined => {
    const p = presencas.find((q) => q.moradorId === id)
    return id === eu && daCasa ? aplicar(p ?? { moradorId: id, situacao: 'desconhecida', vistoEm: 0 }, daCasa) : p
  }
  return { de, esperando: daCasa, motivo }
}

export const useLocalizacao = () => useSyncExternalStore(localizacao.ouvir, localizacao.ler)

/** O relógio das telas: "há 5 min" precisa envelhecer mesmo sem nada chegar. */
export function useAgora(): number {
  const [, bater] = useState(0)
  useEffect(() => {
    const t = setInterval(() => bater((n) => n + 1), 20_000)
    return () => clearInterval(t)
  }, [])
  return Date.now()
}
