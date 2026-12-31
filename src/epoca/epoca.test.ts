import { describe, expect, test } from 'vitest'
import { MODELOS } from '../casa/catalogo'
import { caixaDoComodo, casaNova, criarDoModelo } from '../casa/operacoes'
import { contem } from '../casa/geometria'
import { enfeitar, lugarDaArvore, lugarDasTacas, temaDaCasa, temaDoDia } from './epoca'

const em = (mes: number, dia: number) => new Date(2026, mes - 1, dia, 12).getTime()

describe('tema da época', () => {
  test('o Natal atravessa o ano: de 1º de dezembro a 6 de janeiro', () => {
    expect([[11, 30], [12, 1], [12, 24], [12, 31], [1, 1], [1, 6], [1, 7], [6, 24]].map(([m, d]) => temaDoDia(em(m!, d!)))).toEqual([
      null, 'natal', 'natal', 'natal', 'natal', 'natal', null, null,
    ])
  })
  test('o que o dono escolhe vale mais que o calendário', () => {
    expect(temaDaCasa(null, em(12, 24))).toBe('natal')
    expect(temaDaCasa('nenhum', em(12, 24))).toBeNull()
    expect(temaDaCasa('natal', em(6, 1))).toBe('natal')
  })
})

test('as luzes ficam do lado de fora da casa, e a árvore dentro da sala, sempre no mesmo lugar', () => {
  const vazia = casaNova()
  const d = MODELOS.reduce((q, m) => criarDoModelo(q, q.andares[0]!.id, m, { x: 0, y: 0 }).dados, vazia)
  const andar = d.andares[0]!.id
  const { lampadas, neve } = enfeitar(d, andar, 60)
  expect(lampadas.length).toBeGreaterThan(20)
  expect(neve.length).toBeGreaterThan(0)
  for (const l of lampadas) for (const c of d.comodos) expect(contem(caixaDoComodo(c), l), c.nome).toBe(false)
  const p = lugarDaArvore(d, andar, 60)!
  expect(contem(caixaDoComodo(d.comodos.find((c) => c.tipo === 'sala')!), p)).toBe(true)
  expect(lugarDaArvore(d, andar, 60)).toEqual(p)
  expect(contem(caixaDoComodo(d.comodos.find((c) => c.tipo === 'cozinha')!), lugarDasTacas(d, andar, 60)!)).toBe(true)
  expect(enfeitar(vazia, vazia.andares[0]!.id, 60)).toEqual({ fio: '', lampadas: [], neve: [], guirlandas: [] })
  expect(lugarDaArvore(vazia, vazia.andares[0]!.id, 60)).toBeNull()
})
