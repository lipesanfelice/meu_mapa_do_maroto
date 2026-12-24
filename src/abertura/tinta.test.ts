import { describe, expect, test } from 'vitest'
import { avanco, contornoDaGota, criarGotas, criarVeios, raioDaGota } from './tinta'

const telas = [
  { nome: 'celular', l: 390, a: 844 },
  { nome: 'celular deitado', l: 844, a: 390 },
  { nome: 'computador', l: 1920, a: 1080 },
]

/** Lê as pontas em que a curva realmente passa (o fim de cada trecho Q). */
function pontosDaCurva(d: string) {
  return [...d.matchAll(/Q\S+ \S+ (\S+?) ([\d.-]+)/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]) }))
}

function contem(poligono: { x: number; y: number }[], x: number, y: number) {
  let dentro = false
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const a = poligono[i]!
    const b = poligono[j]!
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

describe.each(telas)('$nome', ({ l, a }) => {
  test('no fim, a mancha do toque cobre os quatro cantos', () => {
    for (let semente = 0; semente < 150; semente++) {
      const origem = { x: (l * (semente % 11)) / 10, y: (a * (semente % 7)) / 6 }
      const gota = criarGotas(origem, l, a, semente)[0]!
      const contorno = pontosDaCurva(contornoDaGota(gota, raioDaGota(gota, 0, 1)))
      expect(contorno.length).toBeGreaterThan(50)
      for (const [x, y] of [[0.5, 0.5], [l - 0.5, 0.5], [l - 0.5, a - 0.5], [0.5, a - 0.5]] as const) {
        expect(contem(contorno, x, y), `semente ${semente}, canto ${x},${y}`).toBe(true)
      }
    }
  })

  test('todo respingo seca antes do fim', () => {
    for (const gota of criarGotas({ x: l / 2, y: a / 2 }, l, a, 3)) expect(gota.inicio).toBeLessThanOrEqual(0.5)
  })
})

test('a tinta só avança, de nada até a folha toda', () => {
  expect(avanco(0)).toBe(0)
  expect(avanco(1)).toBeCloseTo(1)
  for (let t = 0; t < 1; t += 0.02) expect(avanco(t + 0.02)).toBeGreaterThanOrEqual(avanco(t))
})

test('os veios têm quantidade limitada', () => {
  for (let semente = 0; semente < 50; semente++) {
    const veios = criarVeios({ x: 200, y: 400 }, 900, semente)
    expect(veios.length).toBeGreaterThan(10)
    expect(veios.length).toBeLessThan(140)
  }
})
