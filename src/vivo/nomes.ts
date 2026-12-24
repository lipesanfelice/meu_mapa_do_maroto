/** Nomes mágicos: um apelido por cômodo, só para o mapa. Fica na planta, ao lado do nome comum. */
import type { Comodo, ComodoId, DadosDaCasa, TipoDeComodo } from '../tipos'

export const TAMANHO_DO_NOME_MAGICO = 28

/** Inventados para este app. */
const IDEIAS: Record<TipoDeComodo, string[]> = {
  sala: ['Clareira das Conversas', 'Toca do Sofá', 'Fogueira das Histórias', 'Praça das Almofadas'],
  cozinha: ['Toca dos Aromas', 'Forno do Dragão Manso', 'Oficina dos Sabores', 'Reino das Panelas'],
  quarto: ['Ninho dos Sonhos', 'Caverna do Cochilo', 'Porto da Lua', 'Bosque do Sono', 'Nuvem dos Cobertores'],
  banheiro: ['Gruta das Águas', 'Lagoa das Bolhas', 'Fonte do Vapor'],
  corredor: ['Trilha dos Ecos', 'Travessia dos Ventos'],
  escritorio: ['Farol das Ideias', 'Toca dos Papéis', 'Ninho das Letras'],
  lavanderia: ['Vale das Meias Perdidas', 'Baía da Espuma'],
  garagem: ['Covil das Rodas', 'Estábulo de Ferro'],
  area_externa: ['Mirante das Nuvens', 'Jardim das Brisas'],
  outro: ['Canto dos Achados', 'Baú sem Fundo', 'Ilha do Talvez'],
}

/** Uma ideia que não esteja em uso. `vez` passa para a seguinte. */
export function ideiaDeNome(tipo: TipoDeComodo, usados: string[], vez = 0): string {
  const livres = IDEIAS[tipo].filter((i) => !usados.includes(i))
  const lista = livres.length ? livres : IDEIAS[tipo]
  return lista[vez % lista.length]!
}

/** Um nome para cada cômodo que ainda não tem, sem repetir. */
export function ideiasPara(comodos: Comodo[], prontos: Map<ComodoId, string>): Map<ComodoId, string> {
  const nomes = new Map(prontos)
  for (const c of comodos) if (!nomes.get(c.id)?.trim()) nomes.set(c.id, ideiaDeNome(c.tipo, [...nomes.values()]))
  return nomes
}

/** Troca os nomes mágicos da casa. Vazio tira o nome. */
export function batizar(d: DadosDaCasa, nomes: Map<ComodoId, string>): DadosDaCasa {
  let mudou = false
  const comodos = d.comodos.map((c) => {
    if (!nomes.has(c.id)) return c
    const novo = nomes.get(c.id)!.trim().slice(0, TAMANHO_DO_NOME_MAGICO)
    if (novo === (c.nomeMagico ?? '')) return c
    mudou = true
    const { nomeMagico: _, ...resto } = c
    return novo ? { ...resto, nomeMagico: novo } : resto
  })
  return mudou ? { ...d, comodos } : d
}

/** Como o mapa enxerga um cômodo batizado. */
export interface ComodoBatizado extends Comodo {
  nomeComum?: string
}

/** A mesma planta, com o nome mágico no lugar do comum. */
export function comNomesMagicos(d: DadosDaCasa): DadosDaCasa {
  if (!d.comodos.some((c) => c.nomeMagico)) return d
  return { ...d, comodos: d.comodos.map((c): ComodoBatizado => (c.nomeMagico ? { ...c, nome: c.nomeMagico, nomeComum: c.nome } : c)) }
}
