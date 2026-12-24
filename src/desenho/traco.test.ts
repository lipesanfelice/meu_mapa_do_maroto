import { expect, test } from 'vitest'
import { linha, mancha, sorteio } from './traco'

test('a mesma semente desenha sempre o mesmo traço', () => {
  const desenhar = (semente: number) => {
    const r = sorteio(semente)
    return linha({ x: 0, y: 0 }, { x: 200, y: 50 }, r) + mancha(50, 50, 20, r)
  }
  expect(desenhar(7)).toBe(desenhar(7))
  expect(desenhar(7)).not.toBe(desenhar(8))
})

test('traços de tamanho zero não geram números inválidos', () => {
  expect(linha({ x: 5, y: 5 }, { x: 5, y: 5 }, sorteio(1))).not.toMatch(/NaN|Infinity/)
})
