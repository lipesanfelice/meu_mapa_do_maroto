import { describe, expect, test } from 'vitest'
import type { ComodoId } from '../tipos'
import { ateQuando, esperaDa, lerLink, visitasNoMapa, type Visita } from './regras'

const codigo = 'a1'.repeat(32)
const agora = new Date(2026, 11, 24, 15).getTime()
const HORA = 3600_000

test('acha o convite no link colado, com ou sem o endereço', () => {
  expect(lerLink(`https://casa.exemplo/app/#/quadro/${codigo}`, 'quadro')).toEqual({ tipo: 'quadro', segredo: codigo })
  expect(lerLink(`Venha: https://casa.exemplo/#/visita/${codigo.toUpperCase()} `, 'quadro')).toEqual({ tipo: 'visita', segredo: codigo })
  expect(lerLink(codigo, 'quadro')).toEqual({ tipo: 'quadro', segredo: codigo })
  for (const ruim of ['', 'https://casa.exemplo/#/quadro', codigo.slice(2), `https://casa.exemplo/#/convite/${codigo}x`]) expect(lerLink(ruim, 'quadro')).toBeNull()
})

describe('visitas no mapa', () => {
  const caio: Visita = { id: 'v', nome: 'Caio', tinta: 'anil', pegada: 'pe', comodoId: 'c1' as ComodoId, comodoEm: agora - 60_000, acabaEm: agora + HORA }
  test('só quem marcou um cômodo, e só até a visita acabar', () => {
    expect(visitasNoMapa([caio], agora)).toMatchObject([{ visita: true, morador: { nome: 'Caio' }, presenca: { situacao: 'em_casa', comodoId: 'c1' } }])
    expect(visitasNoMapa([{ ...caio, comodoId: null, comodoEm: null }, { ...caio, acabaEm: agora }], agora)).toEqual([])
  })
})

test('diz até quando, do jeito mais curto', () => {
  expect(ateQuando(agora + 3 * HORA, agora)).toBe('até 18:00')
  expect(ateQuando(agora + 27 * HORA, agora)).toBe('até sexta-feira, 18:00')
  expect(ateQuando(agora + 7 * 24 * HORA, agora)).toMatch(/^até 31 de dez\.?, 15:00$/)
})

test('sem internet, tenta logo e depois de minuto em minuto', () => {
  expect([1, 2, 5, 90].map(esperaDa)).toEqual([3000, 6000, 60_000, 60_000])
})
