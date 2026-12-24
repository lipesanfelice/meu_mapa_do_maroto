/**
 * O aparelho que olha de fora: o quadro na parede ou o celular de uma visita. Não
 * usa conta. Guarda só o próprio segredo; o que ele vê fica na memória, e some ao
 * fechar ou quando o acesso acaba.
 */
import type { RealtimeChannel } from '@supabase/supabase-js'
import { useEffect, useSyncExternalStore } from 'react'
import { armazemDoAparelho } from '../casa/loja'
import * as banco from '../nuvem/banco'
import type { Perfil } from '../nuvem/banco'
import { supabase } from '../nuvem/cliente'
import { criarCeu, mesmaCidade, type Ceu } from '../vivo/vivo'
import type { Leitura } from '../vivo/clima'
import type { ComodoId } from '../tipos'
import { esperaDa, type TipoDeOlhar, type Vista } from './regras'

interface Estado {
  /** sem: este aparelho não tem acesso. encerrado: tinha, e acabou agora. */
  situacao: 'sem' | 'abrindo' | 'aberto' | 'encerrado'
  vista: Vista | null
  /** Última leitura que deu certo. */
  lidoEm: number | null
  /** Quantas leituras seguidas falharam. */
  falhas: number
  clima: Leitura | null
}

const VAZIO: Estado = { situacao: 'sem', vista: null, lidoEm: null, falhas: 0, clima: null }

let estado = VAZIO
const ouvintes = new Set<() => void>()
const mudar = (m: Partial<Estado>) => {
  estado = { ...estado, ...m }
  ouvintes.forEach((f) => f())
}
export const useFora = () =>
  useSyncExternalStore((f) => {
    ouvintes.add(f)
    return () => void ouvintes.delete(f)
  }, () => estado)

/* ---- O que fica no aparelho ---- */

interface Guardado {
  segredo: string
  /** Por onde entrou: abrir o mesmo link de novo volta direto ao mapa. */
  link: string
  /** false: o pedido saiu, mas a resposta não chegou. */
  dentro: boolean
}

const armazem = armazemDoAparelho()
const memoria = new Map<TipoDeOlhar, Guardado>()
const chave = (tipo: TipoDeOlhar) => `mapa-da-casa:${tipo}`

export function guardado(tipo: TipoDeOlhar): Guardado | null {
  try {
    const lido = JSON.parse(armazem?.getItem(chave(tipo)) ?? 'null')
    if (typeof lido?.segredo === 'string') return lido
  } catch {
    /* sem armazenamento: vale enquanto o app estiver aberto */
  }
  return memoria.get(tipo) ?? null
}

function guardar(tipo: TipoDeOlhar, g: Guardado | null) {
  if (g) memoria.set(tipo, g)
  else memoria.delete(tipo)
  try {
    if (g) armazem?.setItem(chave(tipo), JSON.stringify(g))
    else armazem?.removeItem(chave(tipo))
  } catch {
    /* idem */
  }
}

/* ---- Ler e continuar lendo ---- */

let aberto: { tipo: TipoDeOlhar; segredo: string } | null = null
let canal: RealtimeChannel | null = null
let relogio: ReturnType<typeof setTimeout> | undefined
let lendo = false
let denovo = false

const acabou = (e: unknown) => /olhar_encerrado/.test((e as { message?: string })?.message ?? '')

async function ler() {
  if (!aberto) return
  if (lendo) return void (denovo = true)
  lendo = true
  clearTimeout(relogio)
  const este = aberto
  try {
    const vista = await banco.lerDeFora(este.segredo, estado.vista)
    if (aberto !== este) return
    const mudouACidade = !mesmaCidade(vista.cidade, estado.vista?.cidade ?? null)
    mudar({ situacao: 'aberto', vista, lidoEm: Date.now(), falhas: 0, ...(mudouACidade && { clima: null }) })
    if (mudouACidade) ceu.mudouACidade()
    escutar(vista.eu.id)
  } catch (e) {
    if (aberto !== este) return
    if (acabou(e)) return encerrar()
    mudar({ falhas: estado.falhas + 1 })
  } finally {
    lendo = false
    if (aberto) {
      if (denovo) {
        denovo = false
        void ler()
      } else agendar()
    }
  }
}

/** O tempo real só apressa. Quem garante é este relógio, com ou sem aviso. */
function agendar() {
  clearTimeout(relogio)
  if (!aberto || document.visibilityState !== 'visible') return
  const fim = estado.vista?.eu.acabaEm
  const acaba = fim ? Math.max(500, fim - Date.now() + 500) : Infinity
  relogio = setTimeout(() => void ler(), Math.min(acaba, estado.falhas ? esperaDa(estado.falhas) : 60_000))
}

function escutar(id: string) {
  if (canal || !supabase) return
  canal = supabase
    .channel(`olhar:${id}`, { config: { private: true } })
    .on('broadcast', { event: 'mudou' }, () => void ler())
    // Ao reconectar, lê: os avisos de enquanto esteve fora se perderam.
    .subscribe((s) => void (s === 'SUBSCRIBED' && ler()))
}

function soltar() {
  aberto = null
  clearTimeout(relogio)
  if (canal) void supabase?.removeChannel(canal)
  canal = null
}

/** O acesso acabou: nada do que se via continua no aparelho. */
function encerrar() {
  if (aberto) guardar(aberto.tipo, null)
  soltar()
  mudar({ ...VAZIO, situacao: 'encerrado' })
}

const voltou = () => {
  if (document.visibilityState === 'visible') void ler()
  else clearTimeout(relogio)
}
document.addEventListener('visibilitychange', voltou)
window.addEventListener('online', voltou)
window.addEventListener('offline', () => aberto && mudar({ falhas: Math.max(1, estado.falhas) }))

/** Enquanto a tela está montada, o mapa de fora fica ligado. */
export function useOlhar(tipo: TipoDeOlhar) {
  useEffect(() => {
    abrir(tipo)
    return () => {
      soltar()
      mudar(VAZIO)
    }
  }, [tipo])
  return useFora()
}

function abrir(tipo: TipoDeOlhar) {
  const g = guardado(tipo)
  soltar()
  if (!g?.dentro) return mudar(VAZIO)
  aberto = { tipo, segredo: g.segredo }
  mudar({ ...VAZIO, situacao: 'abrindo' })
  void ler()
}

/* ---- Céu ---- */

const ceu = criarCeu(() => ({ cidade: estado.vista?.cidade ?? null, clima: estado.clima }), (clima) => mudar({ clima }))
export const useCeuDeFora = (agora: number, ligado: boolean): Ceu => ceu.useCeu(agora, ligado, estado.vista?.cidade ?? null, estado.clima)

/* ---- O que as telas pedem ---- */

const novoSegredo = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, '0')).join('')

/** Troca o link pelo acesso deste aparelho. Repetir depois de uma falha usa o mesmo segredo, e não gasta outro link. */
export async function entrar(tipo: TipoDeOlhar, link: string, perfil?: Perfil) {
  const antes = guardado(tipo)
  const g = antes?.link === link ? antes : { segredo: novoSegredo(), link, dentro: false }
  if (antes?.dentro && antes !== g) void banco.sairDeFora(antes.segredo).catch(() => {})
  guardar(tipo, g)
  await banco.entrarDeFora(link, g.segredo, perfil)
  guardar(tipo, { ...g, dentro: true })
  abrir(tipo)
}

export async function marcar(comodo: ComodoId | null) {
  if (!aberto) return
  try {
    await banco.marcarVisita(aberto.segredo, comodo)
  } catch (e) {
    if (acabou(e)) return encerrar()
    throw e
  }
  await ler()
}

/** Vai embora: apaga o acesso no banco e aqui. */
export async function sair(tipo: TipoDeOlhar) {
  const g = guardado(tipo)
  if (g) await banco.sairDeFora(g.segredo)
  guardar(tipo, null)
  soltar()
  mudar(VAZIO)
}
