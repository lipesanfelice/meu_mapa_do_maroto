/**
 * O que dá vida ao mapa e é da casa toda: a cidade do céu e os animais. Vem do
 * banco e muda ao vivo, como o resto. Fica uma cópia no aparelho, com o último
 * tempo lido, apagada junto com a da casa.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { CHAVE_DO_APARELHO, armazemDoAparelho } from '../casa/loja'
import * as banco from '../nuvem/banco'
import { aoMudarEnfeites, nuvem, uuid } from '../nuvem/nuvem'
import type { ComodoId } from '../tipos'
import type { Animal } from './animais'
import { MINUTO, faseDo, solDoRelogio, tempoDo, type Fase, type Tempo } from './ceu'
import { lerClima, type Leitura } from './clima'

export interface Cidade {
  nome: string
  latitude: number
  longitude: number
}

export interface Enfeites {
  cidade: Cidade | null
  animais: Animal[]
}

export const mesmaCidade = (a: Cidade | null, b: Cidade | null) =>
  a?.nome === b?.nome && a?.latitude === b?.latitude && a?.longitude === b?.longitude

interface Estado extends Enfeites {
  clima: Leitura | null
}

const VAZIO: Estado = { cidade: null, animais: [], clima: null }
const armazem = armazemDoAparelho()
/** Começa como a da planta: `limparCopias` apaga as duas. */
const chaveDe = (casa: string) => `${CHAVE_DO_APARELHO}:${casa}:enfeites`

let casaAberta: string | null = null
let estado = VAZIO
const ouvintes = new Set<() => void>()

function mudar(m: Partial<Estado>) {
  estado = { ...estado, ...m }
  try {
    if (casaAberta) armazem?.setItem(chaveDe(casaAberta), JSON.stringify(estado))
  } catch {
    /* sem armazenamento: só não abre com enfeites quando estiver sem internet */
  }
  ouvintes.forEach((f) => f())
}

function lerCopia(casa: string): Estado {
  try {
    const lido = JSON.parse(armazem?.getItem(chaveDe(casa)) ?? 'null')
    return lido && Array.isArray(lido.animais) ? { ...VAZIO, ...lido } : VAZIO
  } catch {
    return VAZIO
  }
}

export const useVivo = () =>
  useSyncExternalStore((f) => {
    ouvintes.add(f)
    return () => void ouvintes.delete(f)
  }, () => estado)

async function ler() {
  const { casa } = nuvem.ler()
  if (!casa) return
  try {
    const novo = await banco.lerEnfeites(casa.id)
    if (casaAberta !== casa.id) return
    const mesma = mesmaCidade(novo.cidade, estado.cidade)
    mudar({ ...novo, ...(!mesma && { clima: null }) })
    if (!mesma) daCasa.mudouACidade()
  } catch {
    /* sem rede, ou sem o quarto SQL: fica o que já se sabia */
  }
}

nuvem.ouvir(() => {
  const id = nuvem.ler().casa?.id ?? null
  if (id === casaAberta) return
  casaAberta = id
  estado = id ? lerCopia(id) : VAZIO
  ouvintes.forEach((f) => f())
  if (id) void ler()
})
aoMudarEnfeites.add(() => void ler())

/* ---- Céu ---- */

const LER_A_CADA = 30 * MINUTO
/** Depois disto, o tempo lido não vale mais; a hora do sol, sim. */
const VALE = 3 * 60 * MINUTO

export interface Ceu {
  fase: Fase
  /** null: sem cidade, ou sem notícia recente. */
  tempo: Tempo | null
  graus: number
  cidade: Cidade | null
}

/** Quem lê o tempo de uma cidade. A casa aberta tem um; o quadro e a visita, outro. */
export function criarCeu(ler: () => { cidade: Cidade | null; clima: Leitura | null }, guardar: (clima: Leitura) => void) {
  /** Quantos mapas estão na tela pedindo o céu. */
  let olhando = 0
  let tentou = 0

  async function olhar() {
    const { cidade, clima } = ler()
    const agora = Date.now()
    if (!cidade || !olhando || document.visibilityState !== 'visible') return
    if (clima && agora - clima.lidoEm < LER_A_CADA) return
    // Se falhou, espera um pouco: o serviço é grátis e de todos.
    if (agora - tentou < 2 * MINUTO) return
    tentou = agora
    try {
      const novo = await lerClima(cidade)
      if (mesmaCidade(ler().cidade, cidade)) guardar(novo)
    } catch {
      /* sem tempo novo, o céu segue o relógio */
    }
  }
  document.addEventListener('visibilitychange', () => void olhar())

  return {
    mudouACidade() {
      tentou = 0
      void olhar()
    },
    /** `ligado`: false com o mapa vivo desligado. Aí ninguém pergunta nada ao Open-Meteo. */
    useCeu(agora: number, ligado: boolean, cidade: Cidade | null, clima: Leitura | null): Ceu {
      const lugar = cidade && `${cidade.latitude},${cidade.longitude}`
      useEffect(() => {
        if (!ligado) return
        olhando++
        void olhar()
        const t = setInterval(() => void olhar(), 5 * MINUTO)
        return () => {
          olhando--
          clearInterval(t)
        }
      }, [ligado, lugar])
      const vale = clima && agora - clima.lidoEm < VALE
      return {
        fase: faseDo(agora, clima ?? solDoRelogio(agora)),
        tempo: vale ? tempoDo(clima.codigo) : null,
        graus: clima?.graus ?? 0,
        cidade,
      }
    },
  }
}

const daCasa = criarCeu(() => estado, (clima) => mudar({ clima }))

export function useCeu(agora: number, ligado: boolean): Ceu {
  const { cidade, clima } = useVivo()
  return daCasa.useCeu(agora, ligado, cidade, clima)
}

/* ---- O que as telas pedem ---- */

const casaId = () => {
  const { casa } = nuvem.ler()
  if (!casa) throw new Error('sem casa aberta')
  return casa.id
}

export async function mudarCidade(cidade: Cidade | null) {
  await banco.mudarCidade(casaId(), cidade)
  await ler()
}

export async function guardarAnimal(a: Pick<Animal, 'nome' | 'especie' | 'tinta'> & { id: string; comodoId: ComodoId | null }) {
  const antes = estado.animais.find((q) => q.id === a.id)
  if (!antes || antes.nome !== a.nome || antes.especie !== a.especie || antes.tinta !== a.tinta) await banco.guardarAnimal(casaId(), a)
  if ((antes?.comodoId ?? null) !== a.comodoId) await banco.porAnimal(a.id, a.comodoId)
  await ler()
}

export async function tirarAnimal(id: string) {
  await banco.tirarAnimal(id)
  await ler()
}

export const novoIdDeAnimal = uuid

/* ---- As gavetas, que abrem de mais de uma tela ---- */

/** `id` ausente: um animal novo. */
export type TelaDoVivo = { qual: 'nomes' } | { qual: 'cidade' } | { qual: 'animal'; id?: string }

let tela: TelaDoVivo | null = null
const daGaveta = new Set<() => void>()

export function abrirVivo(nova: TelaDoVivo | null) {
  if (tela === nova) return
  tela = nova
  daGaveta.forEach((f) => f())
}

export const useTelaDoVivo = () =>
  useSyncExternalStore((f) => {
    daGaveta.add(f)
    return () => void daGaveta.delete(f)
  }, () => tela)
