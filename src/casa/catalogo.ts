import type { Giro, TipoDeComodo, TipoDeMovel } from '../tipos'

export const NOME_DO_COMODO: Record<TipoDeComodo, string> = {
  sala: 'Sala',
  cozinha: 'Cozinha',
  quarto: 'Quarto',
  banheiro: 'Banheiro',
  corredor: 'Corredor',
  escritorio: 'Escritório',
  lavanderia: 'Lavanderia',
  garagem: 'Garagem',
  area_externa: 'Varanda',
  outro: 'Cômodo',
}

/** `l`: de um lado ao outro. `a`: das costas até a frente. */
export const MOVEIS: Record<TipoDeMovel, { nome: string; l: number; a: number }> = {
  cama_casal: { nome: 'Cama de casal', l: 140, a: 200 },
  cama_solteiro: { nome: 'Cama de solteiro', l: 90, a: 190 },
  guarda_roupa: { nome: 'Guarda-roupa', l: 150, a: 60 },
  sofa: { nome: 'Sofá', l: 200, a: 90 },
  poltrona: { nome: 'Poltrona', l: 80, a: 80 },
  estante: { nome: 'Estante', l: 160, a: 40 },
  mesa: { nome: 'Mesa', l: 140, a: 140 },
  mesa_centro: { nome: 'Mesa de centro', l: 90, a: 60 },
  escrivaninha: { nome: 'Escrivaninha', l: 120, a: 100 },
  fogao: { nome: 'Fogão', l: 60, a: 60 },
  geladeira: { nome: 'Geladeira', l: 70, a: 70 },
  pia_cozinha: { nome: 'Pia', l: 120, a: 60 },
  lavatorio: { nome: 'Lavatório', l: 60, a: 45 },
  vaso: { nome: 'Vaso', l: 40, a: 65 },
  chuveiro: { nome: 'Chuveiro', l: 90, a: 90 },
}

export const ESCADA = { nome: 'Escada', l: 90, a: 240 }

export interface Modelo {
  tipo: TipoDeComodo
  l: number
  a: number
  /** Centro de cada móvel, a partir do canto de cima à esquerda do cômodo. */
  moveis: { tipo: TipoDeMovel; x: number; y: number; giro: Giro }[]
}

export const MODELOS: Modelo[] = [
  {
    tipo: 'quarto',
    l: 350,
    a: 350,
    moveis: [
      { tipo: 'cama_casal', x: 90, y: 108, giro: 0 },
      { tipo: 'guarda_roupa', x: 312, y: 110, giro: 90 },
    ],
  },
  {
    tipo: 'sala',
    l: 450,
    a: 400,
    moveis: [
      { tipo: 'sofa', x: 225, y: 347, giro: 180 },
      { tipo: 'poltrona', x: 48, y: 230, giro: 270 },
      { tipo: 'mesa_centro', x: 225, y: 235, giro: 0 },
      { tipo: 'estante', x: 225, y: 28, giro: 0 },
    ],
  },
  {
    tipo: 'cozinha',
    l: 350,
    a: 300,
    moveis: [
      { tipo: 'geladeira', x: 43, y: 43, giro: 0 },
      { tipo: 'pia_cozinha', x: 145, y: 38, giro: 0 },
      { tipo: 'fogao', x: 240, y: 38, giro: 0 },
      { tipo: 'mesa', x: 265, y: 215, giro: 0 },
    ],
  },
  {
    tipo: 'banheiro',
    l: 200,
    a: 250,
    moveis: [
      { tipo: 'chuveiro', x: 53, y: 53, giro: 0 },
      { tipo: 'vaso', x: 160, y: 41, giro: 0 },
      { tipo: 'lavatorio', x: 170, y: 125, giro: 90 },
    ],
  },
]

export function nomeDoAndar(nivel: number): string {
  if (nivel === 0) return 'Térreo'
  if (nivel > 0) return `${nivel}º andar`
  return nivel === -1 ? 'Subsolo' : `${-nivel}º subsolo`
}

/** 350 → "3,5" */
export const emMetros = (cm: number) => (cm / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
