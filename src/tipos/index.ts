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
export type MovelId = Id<'movel'>
export type EscadaId = Id<'escada'>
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
  /** Apelido que aparece no mapa, se houver. */
  nomeMagico?: string
  tipo: TipoDeComodo
  /** Cantos do cômodo, em ordem. O último se liga ao primeiro, sem repeti-lo. */
  contorno: Ponto[]
}

/** Para onde uma porta se abre quando não há cômodo do outro lado. */
export const LADO_DE_FORA = 'fora'

export interface Porta {
  id: PortaId
  andarId: AndarId
  /** Os dois lados da porta. O primeiro é o dono: a porta anda junto com ele. */
  liga: [ComodoId, ComodoId | typeof LADO_DE_FORA]
  /** Meio do vão, sobre a parede. */
  centro: Ponto
  /** Direção da parede, em graus: 0 é horizontal, 90 é vertical. */
  angulo: number
  largura: number
  /** "passagem" é um vão aberto, sem folha. */
  tipo: 'porta' | 'passagem'
  /** Para que lado e em qual dobradiça a folha abre: quatro combinações. */
  abertura: 0 | 1 | 2 | 3
}

/** Rotação em graus, no sentido horário. */
export type Giro = 0 | 90 | 180 | 270

export const TIPOS_DE_MOVEL = [
  'cama_casal',
  'cama_solteiro',
  'guarda_roupa',
  'sofa',
  'poltrona',
  'estante',
  'mesa',
  'mesa_centro',
  'escrivaninha',
  'fogao',
  'geladeira',
  'pia_cozinha',
  'lavatorio',
  'vaso',
  'chuveiro',
] as const

export type TipoDeMovel = (typeof TIPOS_DE_MOVEL)[number]

/** O tamanho de cada tipo está em src/casa/catalogo.ts. */
export interface Movel {
  id: MovelId
  andarId: AndarId
  tipo: TipoDeMovel
  centro: Ponto
  /** Com 0, as costas do móvel ficam para cima. */
  giro: Giro
}

/** Um lance de escada, do andar em que está até o andar logo acima. */
export interface Escada {
  id: EscadaId
  /** O andar de baixo. No de cima, ela aparece no mesmo lugar. */
  andarId: AndarId
  centro: Ponto
  /** Com 0, sobe para o alto da planta. */
  giro: Giro
}

/** Cores de tinta que identificam cada morador. Os valores estão em tokens.css. */
export const TINTAS = ['sepia', 'lacre', 'azinhavre', 'anil', 'ocre', 'amora'] as const

export type Tinta = (typeof TINTAS)[number]

/** Desenhos de pegada que cada morador pode escolher. */
export const PEGADAS = ['pe', 'bota', 'tenis', 'salto', 'pata', 'ave'] as const

export type EstiloDePegada = (typeof PEGADAS)[number]

export interface Morador {
  id: MoradorId
  casaId: CasaId
  nome: string
  tinta: Tinta
  pegada: EstiloDePegada
  /** Há sempre um só dono por casa: é quem desenha a planta e convida. */
  papel: 'dono' | 'morador'
}

interface PresencaBase {
  moradorId: MoradorId
  /** Última notícia, no relógio deste aparelho (ms). Só a última: não há histórico. */
  vistoEm: number
}

/**
 * Onde um morador estava na última notícia. Há no máximo uma presença por
 * morador; quem não tem nenhuma é tratado como "desconhecida". Quem está
 * invisível chega aos outros assim, sem presença nenhuma. Se a notícia ainda
 * vale é decidido em src/presenca/regras.ts.
 */
export type Presenca =
  | (PresencaBase & {
      situacao: 'em_casa'
      /** null: está em casa, mas não se sabe em qual cômodo. */
      comodoId: ComodoId | null
      /** Última notícia do cômodo, que pode ser mais antiga que a da casa. */
      comodoEm: number | null
    })
  | (PresencaBase & { situacao: 'fora' })
  | (PresencaBase & { situacao: 'desconhecida' })

/** A planta: tudo o que o editor desenha. Moradores e presenças ficam em src/nuvem. */
export interface DadosDaCasa {
  casa: Casa
  andares: Andar[]
  comodos: Comodo[]
  portas: Porta[]
  escadas: Escada[]
  moveis: Movel[]
}
