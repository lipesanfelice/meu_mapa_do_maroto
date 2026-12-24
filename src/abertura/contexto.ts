import { createContext, use } from 'react'
import type { Ponto } from '../tipos'

/** Permite a qualquer tela mandar a tinta de volta e deixar a folha em branco. */
export const ContextoDaAbertura = createContext<{ recolher: (origem: Ponto) => void }>({
  recolher: () => {},
})

export const useAbertura = () => use(ContextoDaAbertura)
