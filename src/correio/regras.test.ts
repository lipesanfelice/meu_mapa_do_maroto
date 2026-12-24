import { describe, expect, test } from 'vitest'
import { casaNova, criarComodo, criarPorta } from '../casa/operacoes'
import type { ComodoId, MoradorId } from '../tipos'
import { andamento, fechadas, progressos, seloDe, type Recado, type Selo } from './regras'
import { lugaresDosSelos } from './SelosNoMapa'

const ana = 'ana' as MoradorId
const bia = 'bia' as MoradorId
const agora = Date.UTC(2026, 11, 24, 18)
const MIN = 60_000

const recado = (m: Partial<Recado> = {}): Recado => ({
  id: 'r1', de: ana, para: bia, texto: 'Oi', aberto: false, enviadoEm: agora - 5 * MIN, entregueEm: null, lidoEm: null, ...m,
})

describe('coruja', () => {
  test('conta o caminho: enviada, entregue, lida', () => {
    expect(andamento(recado(), agora)).toBe('A caminho')
    expect(andamento(recado({ entregueEm: agora - 3 * MIN }), agora)).toBe('Entregue há 3 min, ainda fechada')
    expect(andamento(recado({ entregueEm: agora - 3 * MIN, lidoEm: agora }), agora)).toBe('Lida agora há pouco')
  })

  test('só dá notícia do que mudou, e só a quem mandou', () => {
    const antes = [recado(), recado({ id: 'r2', entregueEm: agora })]
    const depois = [recado({ entregueEm: agora }), recado({ id: 'r2', entregueEm: agora }), recado({ id: 'novo', lidoEm: agora })]
    expect(progressos(antes, depois, ana).map((r) => r.id)).toEqual(['r1'])
    expect(progressos(antes, depois, bia)).toEqual([])
  })

  test('cartas fechadas são só as recebidas', () => {
    const todos = [recado(), recado({ id: 'r2', aberto: true }), recado({ id: 'r3', de: bia, para: ana })]
    expect(fechadas(todos, bia).map((r) => r.id)).toEqual(['r1'])
    expect(fechadas(todos, undefined)).toEqual([])
  })
})

describe('selo', () => {
  const selo = (comodoId: ComodoId, expiraEm = agora + MIN): Selo => ({ comodoId, tipo: 'dormindo', de: ana, expiraEm })

  test('vence sozinho', () => {
    const q = 'q' as ComodoId
    expect(seloDe([selo(q)], q, agora)?.tipo).toBe('dormindo')
    expect(seloDe([selo(q)], q, agora + MIN)).toBeUndefined()
    expect(seloDe([selo(q)], undefined, agora)).toBeUndefined()
  })

  test('vai em cada porta do cômodo; sem porta, no alto dele', () => {
    let d = casaNova()
    const andar = d.andares[0]!.id
    const quarto = criarComodo(d, andar, { x: 0, y: 0, l: 300, a: 300 }, 'quarto')
    const sala = criarComodo(quarto.dados, andar, { x: 300, y: 0, l: 300, a: 300 }, 'sala')
    d = sala.dados
    expect(lugaresDosSelos(d, andar, [selo(quarto.id)]).map((l) => l.ponto)).toEqual([{ x: 150, y: 0 }])

    d = criarPorta(d, andar, { x: 300, y: 150 }, 50)!.dados
    expect(lugaresDosSelos(d, andar, [selo(sala.id)]).map((l) => l.ponto)).toEqual([d.portas[0]!.centro])
    expect(lugaresDosSelos(d, andar, [selo('sumiu' as ComodoId)])).toEqual([])
  })
})
