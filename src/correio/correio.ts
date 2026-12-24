/**
 * O correio da casa aberta: corujas, sino e selos.
 *
 * Como nas presenças, o tempo real só avisa que algo mudou, e o app lê de novo.
 * As corujas têm um canal por pessoa: a casa não fica sabendo que alguém escreveu.
 * Nada daqui é guardado no aparelho, a não ser quais toques de sino já foram vistos.
 */
import type { RealtimeChannel } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { ajustes } from '../ajustes/ajustes'
import { armazemDoAparelho } from '../casa/loja'
import * as banco from '../nuvem/banco'
import { supabase } from '../nuvem/cliente'
import { frase } from '../nuvem/erros'
import { antesDeSair, aoMudarCorreio, nuvem, uuid } from '../nuvem/nuvem'
import { tocar, type Som } from '../som/sons'
import type { ComodoId, MoradorId } from '../tipos'
import { notificar, emSilencio, fecharNotificacao } from './notificacoes'
import { estadoDa, fechadas, progressos, type Correspondencia, type TipoDeSelo } from './regras'

/** Uma coruja no ar. Só a veem quem mandou e quem recebe. */
export interface Voo {
  id: string
  de: MoradorId
  para: MoradorId
}

export interface EstadoDoCorreio extends Correspondencia {
  /** Por que a última leitura falhou. */
  erro: string | null
  /** false: ainda não leu nenhuma vez. */
  pronto: boolean
  voos: Voo[]
  /** Cartas e toques que a pessoa deixou para depois, ou já viu. */
  dispensados: string[]
  /** "Bia leu a sua coruja". Some sozinha. */
  noticia: string | null
}

const VAZIO: EstadoDoCorreio = { recados: [], avisos: [], selos: [], erro: null, pronto: false, voos: [], dispensados: [], noticia: null }

const armazem = armazemDoAparelho()
const VISTOS = 'mapa-da-casa:sino'

function lerVistos(): string[] {
  try {
    const lidos: unknown = JSON.parse(armazem?.getItem(VISTOS) ?? '[]')
    return Array.isArray(lidos) ? lidos.filter((v) => typeof v === 'string') : []
  } catch {
    return []
  }
}

let estado = VAZIO
const ouvintes = new Set<() => void>()
const mudar = (m: Partial<EstadoDoCorreio>) => {
  estado = { ...estado, ...m }
  ouvintes.forEach((f) => f())
}
const ouvir = (f: () => void) => {
  ouvintes.add(f)
  return () => void ouvintes.delete(f)
}
export const useCorreio = () => useSyncExternalStore(ouvir, () => estado)

/* ---- Ler ---- */

let lendo = false
let denovo = false

async function ler() {
  const { casa } = nuvem.ler()
  if (!casa) return
  // Vários avisos juntos viram uma leitura agora e outra no fim.
  if (lendo) return void (denovo = true)
  lendo = true
  try {
    const novo = await banco.lerCorreio(casa.id)
    if (nuvem.ler().casa?.id === casa.id) receber(novo, casa.eu.id)
  } catch (e) {
    // Fica com o que já se sabia. O aviso de "sem internet" é o do mapa.
    if (nuvem.ler().casa?.id === casa.id) mudar({ erro: frase(e) })
  } finally {
    lendo = false
    if (denovo) {
      denovo = false
      void ler()
    }
  }
}

function receber(novo: Correspondencia, eu: MoradorId) {
  const antes = estado
  mudar({ ...novo, erro: null, pronto: true })
  if (!antes.pronto) return
  const agora = Date.now()

  const chegou = fechadas(novo.recados, eu).filter((r) => !antes.recados.some((q) => q.id === r.id) && agora - r.enviadoEm < 120_000)
  for (const r of chegou) voar({ id: r.id, de: r.de, para: r.para })
  if (chegou.length) soar('coruja')
  if (novo.avisos.some((a) => a.de !== eu && !antes.avisos.some((q) => q.id === a.id))) soar('sino')

  const [passo] = progressos(antes.recados, novo.recados, eu)
  const quem = passo && nuvem.ler().casa?.moradores.find((m) => m.id === passo.para)?.nome
  if (quem) contar(estadoDa(passo) === 'lida' ? `${quem} leu a sua coruja` : `A coruja chegou: ${quem} recebeu a carta`)
}

/** Em silêncio, os avisos ainda aparecem; só não fazem barulho. */
const soar = (som: Som) => emSilencio() || tocar(som)

let apagar: ReturnType<typeof setTimeout> | undefined
export function contar(noticia: string) {
  clearTimeout(apagar)
  mudar({ noticia })
  apagar = setTimeout(() => mudar({ noticia: null }), 5000)
}

/* ---- Coruja no ar ---- */

export const DURACAO_DO_VOO = 2600

/** O mapa diz quando está na tela: fora dele não há onde voar. */
let mapaAberto = false
export function abrirCeu() {
  mapaAberto = true
  return () => {
    mapaAberto = false
    mudar({ voos: [] })
  }
}

function voar(voo: Voo) {
  if (!mapaAberto || ajustes.ler().parado || document.visibilityState !== 'visible') return
  mudar({ voos: [...estado.voos, voo] })
  setTimeout(() => mudar({ voos: estado.voos.filter((v) => v.id !== voo.id) }), DURACAO_DO_VOO)
}

/* ---- Casa aberta ---- */

let aberta: { casa: string; eu: string; invisivel: boolean | null } | null = null
let canal: RealtimeChannel | null = null

nuvem.ouvir(() => {
  const { casa, invisivel } = nuvem.ler()
  if (casa?.id === aberta?.casa && casa?.eu.id === aberta?.eu) {
    if (aberta && invisivel !== aberta.invisivel) {
      const voltou = aberta.invisivel !== null
      aberta.invisivel = invisivel
      // Ao voltar, é esta leitura que conta aos outros o que foi lido escondido.
      if (voltou) void ler()
    }
    return
  }
  if (canal) void supabase?.removeChannel(canal)
  canal = null
  aberta = casa && { casa: casa.id, eu: casa.eu.id, invisivel }
  estado = { ...VAZIO, dispensados: lerVistos() }
  mudar({})
  if (!casa) return abrirCorreio(null)
  canal = supabase!
    .channel(`membro:${casa.eu.id}`, { config: { private: true } })
    .on('broadcast', { event: 'correio' }, () => void ler())
    .subscribe((s) => void (s === 'SUBSCRIBED' && ler()))
  void ler()
})
aoMudarCorreio.add(() => void ler())

antesDeSair.add(async () => {
  try {
    armazem?.removeItem(VISTOS)
  } catch {
    /* sem armazenamento não há o que apagar */
  }
})

/* ---- O que as telas pedem ---- */

/** O mesmo id em cada nova tentativa: se só a resposta se perdeu, não vai duas vezes. */
let tentativa = { chave: '', id: '' }
async function umaVez(chave: string, pedido: (id: string) => Promise<void>) {
  if (tentativa.chave !== chave) tentativa = { chave, id: uuid() }
  const { id } = tentativa
  await pedido(id)
  tentativa = { chave: '', id: '' }
  void notificar(id)
  void ler()
  return id
}

export async function mandarCoruja(para: MoradorId, texto: string) {
  const id = await umaVez(`${para}|${texto}`, (i) => banco.mandarCoruja(i, para, texto))
  const eu = nuvem.ler().casa!.eu.id
  voar({ id, de: eu, para })
  tocar('coruja')
}

export async function tocarSino(texto: string) {
  await umaVez(`sino|${texto}`, (i) => banco.tocarSino(i, nuvem.ler().casa!.id, texto))
  tocar('sino')
}

export async function abrirCoruja(id: string) {
  await banco.abrirCoruja(id)
  tocar('papel')
  mudar({ recados: estado.recados.map((r) => (r.id === id ? { ...r, aberto: true } : r)) })
  void fecharNotificacao(id)
}

export async function selar(comodo: ComodoId, tipo: TipoDeSelo, minutos: number) {
  await banco.selarComodo(nuvem.ler().casa!.id, comodo, tipo, minutos)
  tocar('selo')
  await ler()
}

export async function tirarSelo(comodo: ComodoId) {
  await banco.tirarSelo(nuvem.ler().casa!.id, comodo)
  await ler()
}

/** "Depois", para uma carta; "Entendi", para o sino. */
export function dispensar(id: string) {
  mudar({ dispensados: [...estado.dispensados, id] })
  void fecharNotificacao(id)
  if (!estado.avisos.some((a) => a.id === id)) return
  try {
    armazem?.setItem(VISTOS, JSON.stringify([...lerVistos(), id].slice(-30)))
  } catch {
    /* sem armazenamento: pode aparecer de novo ao reabrir */
  }
}

// Tocar em uma notificação traz de volta a carta que tinha ficado para depois.
navigator.serviceWorker?.addEventListener('message', ({ data }) => {
  if (!data?.abrir) return
  mudar({ dispensados: estado.dispensados.filter((d) => d !== data.abrir.id) })
  void ler()
})

/* ---- A gaveta, que abre de mais de uma tela ---- */

export type TelaDoCorreio = { qual: 'caixa' } | { qual: 'coruja'; para?: MoradorId } | { qual: 'sino' } | { qual: 'selo'; comodoId: ComodoId }

let tela: TelaDoCorreio | null = null
const daGaveta = new Set<() => void>()

export function abrirCorreio(nova: TelaDoCorreio | null) {
  tela = nova
  daGaveta.forEach((f) => f())
}

export const useTelaDoCorreio = () =>
  useSyncExternalStore(
    (f) => {
      daGaveta.add(f)
      return () => void daGaveta.delete(f)
    },
    () => tela,
  )
