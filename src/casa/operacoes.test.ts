import { describe, expect, test } from 'vitest'
import type { DadosDaCasa } from '../tipos'
import { MODELOS } from './catalogo'
import { MEIA_PAREDE, sobrepoe } from './geometria'
import {
  apagarAndar, apagarComodo, caixaDoComodo, caixaDoMovel, casaNova, criarAndar, criarComodo, criarDoModelo, criarEscada,
  criarMovel, criarPorta, escadasDo, girarMovel, moverComodo, redimensionarComodo, renomearComodo,
} from './operacoes'

const terreo = (d: DadosDaCasa) => d.andares.find((a) => a.nivel === 0)!.id

function duasSalas() {
  const vazia = casaNova()
  const a = criarComodo(vazia, terreo(vazia), { x: 0, y: 0, l: 300, a: 300 }, 'sala')
  const b = criarComodo(a.dados, terreo(vazia), { x: 300, y: 0, l: 300, a: 300 }, 'quarto')
  const p = criarPorta(b.dados, terreo(vazia), { x: 300, y: 150 }, 40)!
  return { dados: p.dados, a: a.id, b: b.id, porta: p.id, andar: terreo(vazia) }
}

describe('modelos', () => {
  test('doze cômodos prontos seguidos nunca se sobrepõem e sempre encostam em outro', () => {
    let d = casaNova()
    for (let i = 0; i < 12; i++) d = criarDoModelo(d, terreo(d), MODELOS[i % 4]!, { x: 0, y: 0 }).dados
    const caixas = d.comodos.map(caixaDoComodo)
    caixas.forEach((c, i) => {
      expect(caixas.some((o, j) => j !== i && sobrepoe(o, c))).toBe(false)
      const maior = { x: c.x - 1, y: c.y - 1, l: c.l + 2, a: c.a + 2 }
      expect(caixas.some((o, j) => j !== i && sobrepoe(o, maior))).toBe(true)
    })
    expect(new Set(d.comodos.map((c) => c.nome)).size).toBe(12)
  })

  test('os móveis dos modelos cabem no cômodo e não se atropelam', () => {
    for (const m of MODELOS) {
      const vazia = casaNova()
      const { dados } = criarDoModelo(vazia, terreo(vazia), m, { x: 0, y: 0 })
      const sala = caixaDoComodo(dados.comodos[0]!)
      const moveis = dados.moveis.map(caixaDoMovel)
      moveis.forEach((c, i) => {
        expect(c.x, m.tipo).toBeGreaterThanOrEqual(sala.x + MEIA_PAREDE)
        expect(c.y, m.tipo).toBeGreaterThanOrEqual(sala.y + MEIA_PAREDE)
        expect(c.x + c.l, m.tipo).toBeLessThanOrEqual(sala.x + sala.l - MEIA_PAREDE)
        expect(c.y + c.a, m.tipo).toBeLessThanOrEqual(sala.y + sala.a - MEIA_PAREDE)
        expect(moveis.some((o, j) => j !== i && sobrepoe(o, c)), m.tipo).toBe(false)
      })
    }
  })
})

describe('portas acompanham os cômodos', () => {
  test('andam com o dono e passam a dar para fora quando o vizinho sai', () => {
    const { dados, a, b } = duasSalas()
    expect(dados.portas[0]!.liga).toEqual([a, b])
    const semVizinho = moverComodo(dados, b, 200, 0)
    expect(semVizinho.portas[0]).toMatchObject({ centro: { x: 300, y: 150 }, liga: [a, 'fora'] })
    const donoSaiu = moverComodo(dados, a, -100, 50)
    expect(donoSaiu.portas[0]).toMatchObject({ centro: { x: 200, y: 200 }, liga: [a, 'fora'] })
  })
  test('seguem a parede quando o cômodo muda de tamanho', () => {
    const { dados, a } = duasSalas()
    const menor = redimensionarComodo(dados, a, { x: 0, y: 0, l: 200, a: 300 })
    expect(menor.portas[0]!.centro).toEqual({ x: 200, y: 150 })
  })
  test('ficam para o vizinho quando o dono é apagado', () => {
    const { dados, a, b } = duasSalas()
    expect(apagarComodo(dados, a).portas).toMatchObject([{ centro: { x: 300, y: 150 }, liga: [b, 'fora'] }])
  })
  test('duas portas no mesmo vão viram uma', () => {
    const { dados, a, b, andar } = duasSalas()
    const longe = moverComodo(dados, b, 200, 0)
    const outra = criarPorta(longe, andar, { x: 500, y: 150 }, 40)!.dados
    expect(outra.portas).toHaveLength(2)
    expect(moverComodo(outra, b, -200, 0).portas).toMatchObject([{ liga: [a, b] }])
  })
})

describe('cômodos', () => {
  test('mover leva junto os móveis; encolher os mantém dentro', () => {
    const { dados, a, andar } = duasSalas()
    const sala = dados.comodos.find((c) => c.id === a)
    const { dados: d, id } = criarMovel(dados, andar, 'cama_casal', sala, { x: 0, y: 0 })
    const antes = d.moveis[0]!.centro
    expect(moverComodo(d, a, -50, 25).moveis.find((m) => m.id === id)!.centro).toEqual({ x: antes.x - 50, y: antes.y + 25 })
    const c = caixaDoMovel(redimensionarComodo(d, a, { x: 100, y: 50, l: 200, a: 250 }).moveis[0]!)
    expect(c.x).toBeGreaterThanOrEqual(100)
    expect(c.y).toBeGreaterThanOrEqual(50)
  })
  test('nomes repetidos ganham número; nome vazio não vale', () => {
    const { dados, a } = duasSalas()
    expect(renomearComodo(dados, a, 'Quarto', 'quarto').comodos[0]!.nome).toBe('Quarto 2')
    expect(renomearComodo(dados, a, '   ')).toBe(dados)
  })
  test('girar quatro vezes volta ao começo', () => {
    const { dados, andar } = duasSalas()
    let d = criarMovel(dados, andar, 'sofa', dados.comodos[0], { x: 0, y: 0 }).dados
    for (let i = 0; i < 4; i++) d = girarMovel(d, d.moveis[0]!.id)
    expect(d.moveis[0]!.giro).toBe(0)
  })
})

describe('andares', () => {
  test('a escada aparece no andar de baixo e no de cima', () => {
    const { dados, andar } = duasSalas()
    const comEscada = criarEscada(dados, andar, dados.comodos[0], { x: 0, y: 0 }).dados
    const { dados: d, id } = criarAndar(comEscada, 1)
    expect(escadasDo(d, andar)).toHaveLength(1)
    expect(escadasDo(d, id)).toHaveLength(1)
    expect(escadasDo(criarAndar(d, 1).dados, criarAndar(d, 1).id)).toHaveLength(0)
  })
  test('apagar um andar fecha o buraco e nunca deixa a casa sem térreo', () => {
    const { dados, andar } = duasSalas()
    const um = criarAndar(dados, 1)
    const dois = criarAndar(um.dados, 1)
    const sub = criarAndar(dois.dados, -1)
    const niveis = (d: DadosDaCasa) => d.andares.map((a) => [a.nome, a.nivel]).sort((a, b) => Number(a[1]) - Number(b[1]))
    expect(niveis(apagarAndar(sub.dados, um.id))).toEqual([['Subsolo', -1], ['Térreo', 0], ['1º andar', 1]])
    const semTerreo = apagarAndar(sub.dados, andar)
    expect(niveis(semTerreo)).toEqual([['Subsolo', -1], ['Térreo', 0], ['1º andar', 1]])
    expect(semTerreo.comodos).toHaveLength(0)
    expect(apagarAndar(dados, andar)).toBe(dados)
  })
})
