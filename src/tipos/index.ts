/**
 * Modelo de dados do Mapa da Casa.
 *
 * - Cada entidade é "plana" e aponta para a mãe por id. Assim, mover um morador
 *   não reescreve a casa inteira, e o modelo cabe em qualquer banco depois.
 * - Medidas em centímetros inteiros. O eixo y cresce para baixo, como no SVG.
 * - Datas em texto ISO 8601 (UTC), para poderem ir direto para JSON.
 */

declare const marca: unique symbol

/** Um texto que o TypeScript não deixa confundir com o id de outra entidade. */
type Id<Nome extends string> = string & { readonly [marca]: Nome }

export type CasaId = Id<'casa'>
export type AndarId = Id<'andar'>
export type ComodoId = Id<'comodo'>
export type PortaId = Id<'porta'>
export type MoradorId = Id<'morador'>

/** Ex.: "2026-01-31T18:30:00.000Z" */
export type DataIso = string

export interface Ponto {
  x: number
  y: number
}

export interface Casa {
  id: CasaId
  nome: string
  criadaEm: DataIso
  atualizadaEm: DataIso
}

export interface Andar {
  id: AndarId
  casaId: CasaId
  /** Ex.: "Térreo", "Sótão" */
  nome: string
  /** 0 é o térreo; negativos ficam abaixo dele. Único dentro da casa. */
  nivel: number
}

export const TIPOS_DE_COMODO = [
  'sala',
  'cozinha',
  'quarto',
  'banheiro',
  'corredor',
  'escada',
  'escritorio',
  'lavanderia',
  'garagem',
  'area_externa',
  'outro',
] as const

export type TipoDeComodo = (typeof TIPOS_DE_COMODO)[number]

export interface Comodo {
  id: ComodoId
  andarId: AndarId
  nome: string
  tipo: TipoDeComodo
  /** Cantos do cômodo, em ordem. O último se liga ao primeiro, sem repeti-lo. */
  contorno: Ponto[]
}

/** Para onde uma porta se abre quando não há cômodo do outro lado. */
export const LADO_DE_FORA = 'fora'

export interface Porta {
  id: PortaId
  andarId: AndarId
  /** Os dois lados da porta. O primeiro é sempre um cômodo. */
  liga: [ComodoId, ComodoId | typeof LADO_DE_FORA]
  /** Meio do vão, sobre a parede. */
  centro: Ponto
  /** Direção da parede, em graus: 0 é horizontal, 90 é vertical. */
  angulo: number
  largura: number
  /** "passagem" é um vão aberto, sem folha. */
  tipo: 'porta' | 'passagem'
}

/** Cores de tinta que identificam cada morador. Os valores estão em tokens.css. */
export const TINTAS = ['sepia', 'lacre', 'azinhavre', 'anil', 'ocre', 'amora'] as const

export type Tinta = (typeof TINTAS)[number]

export interface Morador {
  id: MoradorId
  casaId: CasaId
  nome: string
  tinta: Tinta
}

interface PresencaBase {
  moradorId: MoradorId
  /** Desde quando esta situação vale. */
  desde: DataIso
}

/**
 * Onde um morador está agora. Há no máximo uma presença por morador; quem não
 * tem nenhuma é tratado como "desconhecida".
 */
export type Presenca =
  | (PresencaBase & {
      situacao: 'em_casa'
      /** null: está em casa, mas não se sabe em qual cômodo. */
      comodoId: ComodoId | null
    })
  | (PresencaBase & { situacao: 'fora' })
  | (PresencaBase & { situacao: 'desconhecida' })

/** Tudo o que é preciso para desenhar o mapa de uma casa. */
export interface DadosDaCasa {
  casa: Casa
  andares: Andar[]
  comodos: Comodo[]
  portas: Porta[]
  moradores: Morador[]
  presencas: Presenca[]
}
