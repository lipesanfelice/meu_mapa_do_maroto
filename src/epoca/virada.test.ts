import { expect, test } from 'vitest'
import { dizerVirada, esperaDaVirada, viradaEm } from './virada'

const em = (ano: number, mes: number, dia: number, h = 0, m = 0, s = 0) => new Date(ano, mes - 1, dia, h, m, s).getTime()

test('só na véspera e no primeiro dia do ano', () => {
  expect(viradaEm(em(2026, 12, 30, 23, 59, 59))).toBeNull()
  expect(viradaEm(em(2026, 12, 31))?.ano).toBe(2027)
  expect(viradaEm(em(2027, 1, 1, 23, 59))?.ano).toBe(2027)
  expect(viradaEm(em(2027, 1, 2))).toBeNull()
})

test('diz quanto falta, e depois os votos', () => {
  const dizer = (...a: Parameters<typeof em>) => dizerVirada(viradaEm(em(...a))!)
  expect(dizer(2026, 12, 31, 19, 32)).toBe('Faltam 4 h 28 min para 2027')
  expect(dizer(2026, 12, 31, 22)).toBe('Faltam 2 h para 2027')
  expect(dizer(2026, 12, 31, 23)).toBe('Falta 1 h para 2027')
  expect(dizer(2026, 12, 31, 23, 59, 20)).toBe('Falta 1 min para 2027')
  expect(dizer(2027, 1, 1)).toBe('Feliz 2027!')
})

test('conta de 10 a 1, brinda por uns segundos e enche o céu', () => {
  const noFim = Array.from({ length: 11 }, (_, i) => viradaEm(em(2026, 12, 31, 23, 59, 49 + i))!.contagem)
  expect(noFim).toEqual([null, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1])
  const meiaNoite = viradaEm(em(2027, 1, 1))!
  expect(meiaNoite).toMatchObject({ contagem: null, brinde: true, fogos: 10 })
  expect(viradaEm(em(2027, 1, 1, 0, 0, 12))).toMatchObject({ brinde: false, fogos: 10 })
  expect(viradaEm(em(2027, 1, 1, 0, 10))).toMatchObject({ fogos: 6, pulso: '' })
})

test('o relógio bate a cada segundo só perto da meia-noite', () => {
  expect(esperaDaVirada(em(2026, 12, 31, 23, 59, 30))).toBeLessThanOrEqual(1005)
  expect(esperaDaVirada(em(2026, 12, 31, 20))).toBeGreaterThan(59_000)
  // E nunca passa do começo da contagem.
  expect(em(2026, 12, 31, 23, 58) + esperaDaVirada(em(2026, 12, 31, 23, 58))).toBeLessThan(em(2026, 12, 31, 23, 59, 49))
})
