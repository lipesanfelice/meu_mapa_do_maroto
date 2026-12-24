import { describe, expect, test } from 'vitest'
import type { AndarId, Comodo, ComodoId } from '../tipos'
import { aproximar, contornoDe, encaixar, encaixarBordas, encaixarPorta, paredesDe } from './geometria'

const comodo = (id: string, x: number, y: number, l: number, a: number): Comodo => ({
  id: id as ComodoId, andarId: 't' as AndarId, nome: id, tipo: 'outro', contorno: contornoDe({ x, y, l, a }),
})

describe('encaixe', () => {
  test('gruda na parede vizinha antes da grade', () => {
    expect(encaixar(312, [], 20)).toBe(300)
    expect(encaixar(312, [325], 20)).toBe(325)
    expect(encaixar(290, [325], 20)).toBe(300)
  })
  test('ao mover, qualquer uma das duas bordas pode grudar', () => {
    expect(encaixarBordas(108, 200, [100], 20)).toBe(100)
    expect(encaixarBordas(108, 200, [325], 20)).toBe(125)
  })
  test('para na parede em vez de atravessar, e desliza no outro eixo', () => {
    const livre = (p: { x: number }) => p.x <= 100
    expect(aproximar({ x: 0, y: 0 }, { x: 300, y: 75 }, livre)).toEqual({ x: 100, y: 75 })
    expect(aproximar({ x: 0, y: 0 }, { x: 50, y: 50 }, livre)).toEqual({ x: 50, y: 50 })
  })
})

describe('paredes', () => {
  test('a parede entre dois cômodos aparece uma vez só', () => {
    const ps = paredesDe([comodo('a', 0, 0, 300, 300), comodo('b', 300, 100, 200, 300)])
    const meio = ps.filter((p) => p.emPe && p.fixo === 300)
    expect(meio.map((p) => [p.de, p.ate, p.lados])).toEqual([
      [0, 100, ['a']],
      [100, 300, ['a', 'b']],
      [300, 400, ['b']],
    ])
  })
})

describe('portas', () => {
  const ps = paredesDe([comodo('a', 0, 0, 300, 300), comodo('b', 300, 100, 200, 300)])
  test('liga os dois lados da parede, ou o lado de fora', () => {
    expect(encaixarPorta(ps, { x: 310, y: 190 })).toMatchObject({ centro: { x: 300, y: 200 }, angulo: 90, liga: ['a', 'b'] })
    expect(encaixarPorta(ps, { x: 150, y: 8 })).toMatchObject({ centro: { x: 150, y: 0 }, angulo: 0, liga: ['a', 'fora'] })
  })
  test('nunca fica atravessada no canto', () => {
    expect(encaixarPorta(ps, { x: 2, y: 296 })!.centro).toSatisfy(
      (c: { x: number; y: number }) => (c.x === 0 && c.y <= 250) || (c.y === 300 && c.x >= 50),
    )
  })
})
