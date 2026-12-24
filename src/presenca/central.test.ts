import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { CasaId, ComodoId } from '../tipos'
import { CHAVE_DA_LEITURA, criarCentral } from './central'
import type { Leitura } from './leitura'

const casaId = 'casa' as CasaId
const comodo = (id: string): Leitura => ({ onde: 'comodo', comodoId: id as ComodoId, casaId, certeza: 'pessoa', em: Date.now() })
const gps = (onde: 'em_casa' | 'fora'): Leitura => ({ onde, casaId, certeza: 'sensor', em: Date.now() })

function montar(guardado = new Map<string, string>()) {
  const banco = { semRede: false, erro: null as Error | null, chegaram: [] as [string, number][] }
  const central = criarCentral({
    async enviar(l, ha) {
      if (banco.erro) throw banco.erro
      if (banco.semRede) throw new TypeError('Failed to fetch')
      banco.chegaram.push([l.onde === 'comodo' ? l.comodoId : l.onde, ha])
      return { casaId, comodoId: null }
    },
    semInternet: (e) => e instanceof TypeError,
    semConserto: (e) => (e as Error).message === 'etiqueta_invalida',
    aoEnviar: async () => {},
    armazem: {
      getItem: (k) => guardado.get(k) ?? null,
      setItem: (k, v) => void guardado.set(k, v),
      removeItem: (k) => void guardado.delete(k),
    },
  })
  return { banco, central, guardado }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test('sem internet guarda só a última leitura, e envia com a idade certa quando ela volta', async () => {
  const { banco, central, guardado } = montar()
  banco.semRede = true
  expect(await central.registrar(comodo('sala'))).toBeNull()
  await vi.advanceTimersByTimeAsync(1000)
  await central.registrar(comodo('cozinha'))
  expect(JSON.parse(guardado.get(CHAVE_DA_LEITURA)!)).toMatchObject({ comodoId: 'cozinha' })
  await vi.advanceTimersByTimeAsync(120_000)
  banco.semRede = false
  await central.esvaziar()
  expect(banco.chegaram).toEqual([['cozinha', 120]])
  expect([central.ler().esperando, guardado.size]).toEqual([null, 0])
})

test('fechar e abrir o app não perde a leitura; depois de um dia, ela não vale mais', async () => {
  const { banco, central, guardado } = montar()
  banco.semRede = true
  await central.registrar(comodo('sala'))
  const depois = montar(new Map(guardado))
  await depois.central.esvaziar()
  expect(depois.banco.chegaram).toEqual([['sala', 0]])
  vi.setSystemTime(Date.now() + 25 * 3600_000)
  expect(montar(new Map(guardado)).central.ler().esperando).toBeNull()
})

test('abrir o app sem nada para enviar não trava a fila', async () => {
  const { banco, central } = montar()
  await central.esvaziar()
  await central.registrar(comodo('sala'))
  expect(banco.chegaram).toHaveLength(1)
})

test('diz por que está esperando', async () => {
  const { banco, central } = montar()
  banco.semRede = true
  await central.registrar(comodo('sala'))
  expect(central.ler().motivo).toBe('internet')
  banco.erro = new Error('500')
  await central.esvaziar()
  expect(central.ler().motivo).toBe('servidor')
  banco.erro = null
  banco.semRede = false
  await central.esvaziar()
  expect(central.ler()).toEqual({ esperando: null, motivo: null })
})

test('tenta sozinha de novo', async () => {
  const { banco, central } = montar()
  banco.semRede = true
  await central.registrar(comodo('sala'))
  banco.semRede = false
  await vi.advanceTimersByTimeAsync(6000)
  expect(banco.chegaram).toHaveLength(1)
})

test('link inválido avisa e não fica repetindo', async () => {
  const { banco, central } = montar()
  banco.erro = new Error('etiqueta_invalida')
  await expect(central.registrar({ onde: 'etiqueta', segredo: 'x', certeza: 'pessoa', em: Date.now() })).rejects.toThrow('etiqueta_invalida')
  expect(central.ler().esperando).toBeNull()
})

test('sensor parado confirma a cada 5 minutos, não a cada leitura', async () => {
  const { banco, central } = montar()
  for (let i = 0; i < 6; i++) {
    await central.registrar(gps('em_casa'))
    await vi.advanceTimersByTimeAsync(2 * 60_000)
  }
  expect(banco.chegaram).toHaveLength(2)
  await central.registrar(gps('fora'))
  expect(banco.chegaram.at(-1)![0]).toBe('fora')
})

test('leitura nova feita durante o envio também chega', async () => {
  const { banco, central } = montar()
  await Promise.all([central.registrar(comodo('sala')), central.registrar(comodo('cozinha'))])
  expect(banco.chegaram.map((c) => c[0])).toEqual(['sala', 'cozinha'])
})

test('um sensor novo só precisa do contrato: liga, lê e desliga', async () => {
  const { banco, central } = montar()
  let ler!: (l: Leitura) => void
  let ligado = false
  const bluetooth = {
    ligar: (_: CasaId, aoLer: (l: Leitura) => void) => {
      ligado = true
      ler = aoLer
      return () => void (ligado = false)
    },
  }
  const desligar = central.ligar([bluetooth], casaId)
  ler({ onde: 'comodo', comodoId: 'quarto' as ComodoId, casaId, certeza: 'sensor', em: Date.now() })
  await vi.advanceTimersByTimeAsync(0)
  expect([banco.chegaram[0]![0], ligado]).toEqual(['quarto', true])
  desligar()
  expect(ligado).toBe(false)
})

test('esquecer não deixa a leitura de uma pessoa ir em nome de outra', async () => {
  const { banco, central, guardado } = montar()
  banco.semRede = true
  await central.registrar(comodo('sala'))
  central.esquecer()
  banco.semRede = false
  await vi.advanceTimersByTimeAsync(60_000)
  expect([banco.chegaram, guardado.size]).toEqual([[], 0])
})
