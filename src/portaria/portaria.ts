/** Para quem mora na casa: visitas, quadros e o tema da época. Vem do banco e muda ao vivo. */
import { useSyncExternalStore } from 'react'
import type { EscolhaDeTema } from '../epoca/epoca'
import * as banco from '../nuvem/banco'
import { enderecoDoApp } from '../nuvem/cliente'
import { aoMudarPortaria, nuvem } from '../nuvem/nuvem'
import type { Portaria, TipoDeOlhar } from './regras'

const VAZIA: Portaria = { tema: null, visitas: [], quadros: [], links: [] }

let casaAberta: string | null = null
let estado = VAZIA
const ouvintes = new Set<() => void>()
const mudar = (novo: Portaria) => {
  estado = novo
  ouvintes.forEach((f) => f())
}

export const usePortaria = () =>
  useSyncExternalStore((f) => {
    ouvintes.add(f)
    return () => void ouvintes.delete(f)
  }, () => estado)

async function ler() {
  const { casa } = nuvem.ler()
  if (!casa) return
  try {
    const nova = await banco.lerPortaria(casa.id)
    if (casaAberta === casa.id) mudar(nova)
  } catch {
    /* sem rede, ou sem o quinto SQL: fica o que já se sabia */
  }
}

nuvem.ouvir(() => {
  const id = nuvem.ler().casa?.id ?? null
  if (id === casaAberta) return
  casaAberta = id
  mudar(VAZIA)
  void ler()
})
aoMudarPortaria.add(() => void ler())

/* ---- O que as telas pedem ---- */

const casaId = () => {
  const { casa } = nuvem.ler()
  if (!casa) throw new Error('sem casa aberta')
  return casa.id
}

/** Devolve o link inteiro, que não aparece de novo. */
export async function criarLink(tipo: TipoDeOlhar, dados: { nome?: string; horas?: number }) {
  const segredo = await banco.criarLinkDeFora(casaId(), tipo, dados)
  void ler()
  return `${enderecoDoApp()}#/${tipo}/${segredo}`
}

export async function cancelarLink(id: string) {
  await banco.cancelarLinkDeFora(id)
  await ler()
}

export async function encerrar(id: string) {
  await banco.encerrarOlhar(id)
  await ler()
}

export async function mudarTema(tema: EscolhaDeTema) {
  await banco.mudarTema(casaId(), tema)
  await ler()
}
