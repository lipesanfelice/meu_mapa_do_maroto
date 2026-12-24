/**
 * Notificações com o app fechado (Web Push). Valem por aparelho: a pessoa liga,
 * escolhe o que quer e silencia em cada um. Quem manda é a função "avisar", no
 * Supabase; quem mostra é o public/sw.js.
 */
import { useSyncExternalStore } from 'react'
import { armazemDoAparelho } from '../casa/loja'
import * as banco from '../nuvem/banco'
import { antesDeSair, nuvem } from '../nuvem/nuvem'

/**
 * instalar: iPhone ou iPad fora da Tela de Início, onde o Safari não oferece push.
 * sem_suporte: este navegador não tem.
 * negado: a pessoa, ou o aparelho, bloqueou.
 */
export type Situacao = 'instalar' | 'sem_suporte' | 'negado' | 'desligado' | 'ligado'

interface Escolhas {
  ligado: boolean
  coruja: boolean
  sino: boolean
  /** Silêncio até este momento (ms). */
  silencioAte: number
}

const CHAVE = 'mapa-da-casa:notificacoes'
const PADRAO: Escolhas = { ligado: false, coruja: true, sino: true, silencioAte: 0 }
const armazem = armazemDoAparelho()

function carregar(): Escolhas {
  try {
    return { ...PADRAO, ...(JSON.parse(armazem?.getItem(CHAVE) ?? '{}') as Partial<Escolhas>) }
  } catch {
    return PADRAO
  }
}

let escolhas = carregar()

const noIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

function situar(): Situacao {
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return noIphone ? 'instalar' : 'sem_suporte'
  if (Notification.permission === 'denied') return 'negado'
  return escolhas.ligado && Notification.permission === 'granted' ? 'ligado' : 'desligado'
}

let estado = { ...escolhas, situacao: situar() }
const ouvintes = new Set<() => void>()

function guardar(m: Partial<Escolhas>) {
  escolhas = { ...escolhas, ...m }
  try {
    armazem?.setItem(CHAVE, JSON.stringify(escolhas))
  } catch {
    /* sem armazenamento: vale enquanto o app estiver aberto */
  }
  rever()
}

function rever() {
  estado = { ...escolhas, situacao: situar() }
  ouvintes.forEach((f) => f())
}

export const useNotificacoes = () =>
  useSyncExternalStore((f) => {
    ouvintes.add(f)
    return () => void ouvintes.delete(f)
  }, () => estado)

export const emSilencio = () => escolhas.silencioAte > Date.now()

/* ---- Este aparelho ---- */

const bytes = (t: string) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const mesma = (a: ArrayBuffer | null | undefined, b: Uint8Array) => !!a && a.byteLength === b.length && new Uint8Array(a).every((v, i) => v === b[i])

/** `ready` nunca responde se o sw.js não foi registrado, como no desenvolvimento. */
const registro = async () => {
  if (!(await navigator.serviceWorker.getRegistration())) throw new Error('sem service worker')
  return navigator.serviceWorker.ready
}

async function mandarAoBanco(i: PushSubscription) {
  const { endpoint, keys } = i.toJSON()
  await banco.ligarAparelho({
    endereco: endpoint!, chave: keys!.p256dh!, segredo: keys!.auth!, coruja: escolhas.coruja, sino: escolhas.sino,
    silencio: Math.max(0, Math.ceil((escolhas.silencioAte - Date.now()) / 1000)),
  })
}

async function inscrever() {
  const { pushManager } = await registro()
  const chave = bytes(await banco.chaveDeAviso())
  let atual = await pushManager.getSubscription()
  // De outra instalação do servidor: não serviria para nada.
  if (atual && !mesma(atual.options.applicationServerKey, chave)) {
    await atual.unsubscribe()
    atual = null
  }
  await mandarAoBanco(atual ?? (await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave as BufferSource })))
}

/** Precisa ser chamada dentro de um toque: é quando o navegador aceita perguntar. */
export async function ligar() {
  if ((await Notification.requestPermission()) !== 'granted') return rever()
  await inscrever()
  guardar({ ligado: true })
}

export async function desligar() {
  const i = await (await registro()).pushManager.getSubscription()
  if (i) {
    await banco.desligarAparelho(i.endpoint)
    await i.unsubscribe()
  }
  guardar({ ligado: false, silencioAte: 0 })
}

/** Mostra na hora; se o banco não aceitar, volta ao que era. */
export async function escolher(m: Partial<Pick<Escolhas, 'coruja' | 'sino' | 'silencioAte'>>) {
  const antes = escolhas
  guardar(m)
  try {
    const i = await (await registro()).pushManager.getSubscription()
    if (i) await mandarAoBanco(i)
    else await inscrever()
  } catch (e) {
    guardar(antes)
    throw e
  }
}

// Uma vez por abertura do app e por conta: o navegador pode ter trocado o endereço.
let conferida: string | null = null
nuvem.ouvir(() => {
  const { conta } = nuvem.ler()
  if (typeof conta === 'string' || conta.id === conferida) return
  conferida = conta.id
  if (situar() === 'ligado') void inscrever().catch(() => {})
})

antesDeSair.add(async () => {
  if (!escolhas.ligado) return
  guardar(PADRAO)
  conferida = null
  const i = await (await registro()).pushManager.getSubscription()
  // Sem a inscrição, o endereço morre mesmo que o banco não responda.
  if (i) await Promise.allSettled([banco.desligarAparelho(i.endpoint), i.unsubscribe()])
})

/** O aviso já aparece no app de quem está com ele aberto; aqui vai para os outros. Se falhar, não atrapalha. */
export async function notificar(id: string) {
  try {
    await banco.notificar(id)
  } catch {
    /* função não instalada, ou rede: a coruja espera no correio */
  }
}

export async function fecharNotificacao(tag: string) {
  const r = await navigator.serviceWorker?.getRegistration().catch(() => undefined)
  for (const n of (await r?.getNotifications?.({ tag })) ?? []) n.close()
}
