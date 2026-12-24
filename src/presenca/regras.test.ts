import { describe, expect, test } from 'vitest'
import type { CasaId, ComodoId, MoradorId, Presenca } from '../tipos'
import type { Leitura } from './leitura'
import { aplicar, contradiz, descrever, haQuanto, juntar, retratar } from './regras'

const MIN = 60_000
const AGORA = 1_000 * MIN
const casaId = 'casa' as CasaId
const eu = 'eu' as MoradorId
const sala = 'sala' as ComodoId
const nome = (id: ComodoId) => (id === sala ? 'Sala' : undefined)
const naSala = (visto: number, comodo = visto): Presenca =>
  ({ moradorId: eu, situacao: 'em_casa', comodoId: sala, vistoEm: AGORA - visto * MIN, comodoEm: AGORA - comodo * MIN })
const fora = (visto: number): Presenca => ({ moradorId: eu, situacao: 'fora', vistoEm: AGORA - visto * MIN })
const pessoa = (l: object, em = AGORA) => ({ certeza: 'pessoa', casaId, em, ...l }) as Leitura
const sensor = (onde: 'em_casa' | 'fora', em = AGORA) => ({ certeza: 'sensor', casaId, em, onde }) as Leitura

describe('visto por último', () => {
  test.each([
    [naSala(0), 'Sala'],
    [naSala(29), 'Sala'],
    [naSala(30), 'visto por último há 30 min: Sala'],
    [naSala(2, 45), 'em casa, visto por último há 45 min: Sala'],
    [fora(5), 'fora de casa'],
    [fora(180), 'visto por último há 3 h: fora de casa'],
    [{ ...naSala(3), comodoId: 'apagado' as ComodoId } as Presenca, 'em casa'],
    [{ ...naSala(90), comodoId: 'apagado' as ComodoId } as Presenca, 'visto por último há 1 h: em casa'],
    [undefined, 'sem informação'],
  ])('%#: %s', (p, texto) => expect(descrever(p, nome, AGORA)).toBe(texto))

  test('no mapa, o cômodo velho deixa de ser atual mesmo com a casa confirmada', () => {
    expect(retratar(naSala(2, 45), AGORA)).toMatchObject({ atual: true, comodoAtual: false, comodoId: sala })
    expect(retratar(naSala(2), AGORA).comodoAtual).toBe(true)
  })

  test('tempo em palavras', () => {
    expect([0, 59, 60, 23 * 60 + 59, 24 * 60, 50 * 60].map((m) => haQuanto(AGORA - m * MIN, AGORA))).toEqual([
      'agora há pouco', 'há 59 min', 'há 1 h', 'há 23 h', 'há 1 dia', 'há 2 dias',
    ])
    // Relógio adiantado do banco não vira tempo negativo.
    expect(haQuanto(AGORA + MIN, AGORA)).toBe('agora há pouco')
  })
})

describe('leituras', () => {
  test('sensor não contradiz a pessoa por 10 minutos, mas pode concordar', () => {
    const qr = pessoa({ onde: 'etiqueta', segredo: 's' })
    expect(contradiz(sensor('fora', AGORA + 9 * MIN), qr)).toBe(true)
    expect(contradiz(sensor('em_casa', AGORA + 9 * MIN), qr)).toBe(false)
    expect(contradiz(sensor('fora', AGORA + 10 * MIN), qr)).toBe(false)
    expect(contradiz(pessoa({ onde: 'fora' }), qr)).toBe(false)
  })

  test('esperando a internet, "em casa" do GPS não apaga o cômodo; "fora" apaga', () => {
    const comodo = pessoa({ onde: 'comodo', comodoId: sala })
    expect(juntar(comodo, sensor('em_casa'))).toBe(comodo)
    expect(juntar(comodo, sensor('fora')).onde).toBe('fora')
    expect(juntar(sensor('fora'), sensor('em_casa')).onde).toBe('em_casa')
    expect(juntar(comodo, pessoa({ onde: 'em_casa' })).certeza).toBe('pessoa')
  })

  test('aplicar mostra aqui o que ainda não chegou', () => {
    expect(aplicar(naSala(40), sensor('em_casa'))).toMatchObject({ comodoId: sala, comodoEm: AGORA - 40 * MIN, vistoEm: AGORA })
    expect(aplicar(naSala(40), pessoa({ onde: 'em_casa' }))).toMatchObject({ comodoId: null })
    expect(aplicar(naSala(1), sensor('fora'))).toEqual({ moradorId: eu, situacao: 'fora', vistoEm: AGORA })
  })
})
