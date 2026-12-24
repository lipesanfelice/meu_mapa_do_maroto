import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { CasaId } from '../tipos'
import type { Leitura } from './leitura'
import { avaliar, criarLocalizacao, distancia, type Posicao } from './localizacao'

const casaId = 'casa' as CasaId
const CASA: Posicao = { lat: -23.55, lng: -46.63, margem: 20 }
/** Um ponto a tantos metros ao norte da casa. */
const a = (metros: number, margem: number): Posicao => ({ lat: CASA.lat + metros / 111_195, lng: CASA.lng, margem })

test('distância bate com valores conhecidos, inclusive sobre a linha de data', () => {
  expect(distancia(CASA, a(500, 0))).toBeCloseTo(500, 0)
  // Praça da Sé ao MASP: cerca de 2,8 km.
  expect(distancia({ lat: -23.5503, lng: -46.6339 }, { lat: -23.5614, lng: -46.6559 })).toBeGreaterThan(2500)
  expect(distancia({ lat: 0, lng: 179.9999 }, { lat: 0, lng: -179.9999 })).toBeLessThan(30)
})

describe('avaliar', () => {
  test.each([
    ['na sala, bom sinal', 10, 15, 'em_casa'],
    ['no portão', 75, 30, 'em_casa'],
    ['na casa, sinal ruim', 10, 400, null],
    ['na esquina: não dá para dizer', 130, 40, null],
    ['no mercado', 400, 50, 'fora'],
    ['longe, mesmo com sinal ruim', 20_000, 3_000, 'fora'],
    ['perto demais para um sinal desses', 900, 1_000, null],
  ] as const)('%s', (_, metros, margem, esperado) => expect(avaliar(CASA, a(metros, margem))).toBe(esperado))
})

function montar(ponto = true) {
  const guardado = new Map<string, string>(ponto ? [[`mapa-da-casa:ponto:${casaId}`, JSON.stringify(CASA)]] : [])
  const t = { posicoes: [] as (Posicao | 1 | 2 | 3)[], permissao: 'granted' as PermissionState | null, pedidos: 0, guardado, escutas: new Set<number>() }
  const loc = criarLocalizacao({
    gps: {
      getCurrentPosition(certo, errado) {
        t.pedidos++
        const p = t.posicoes.length > 1 ? t.posicoes.shift()! : t.posicoes[0]!
        if (typeof p === 'number') errado!({ code: p } as GeolocationPositionError)
        else certo({ coords: { latitude: p.lat, longitude: p.lng, accuracy: p.margem } } as GeolocationPosition)
      },
      watchPosition(certo, errado) {
        const id = setInterval(() => this.getCurrentPosition(certo, errado), 1000)
        t.escutas.add(Number(id))
        return Number(id)
      },
      clearWatch(id) {
        clearInterval(id)
        t.escutas.delete(id)
      },
    },
    permissao: async () => t.permissao,
    armazem: { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => void guardado.set(k, v), removeItem: (k) => void guardado.delete(k) },
  })
  const lidas: Leitura[] = []
  const ligar = async () => {
    const parar = loc.sensor.ligar(casaId, (l) => lidas.push(l))
    await vi.advanceTimersByTimeAsync(0)
    return parar
  }
  return { t, loc, lidas, ligar, onde: () => lidas.map((l) => l.onde) }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('sensor', () => {
  test('em casa avisa na hora; a leitura não leva coordenadas', async () => {
    const m = montar()
    m.t.posicoes = [a(5, 20)]
    await m.ligar()
    expect(m.loc.ler()).toEqual({ situacao: 'em_casa', margem: 20 })
    expect(Object.keys(m.lidas[0]!).sort()).toEqual(['casaId', 'certeza', 'em', 'onde'])
  })

  test('um salto do GPS não tira a pessoa de casa; duas leituras seguidas, sim', async () => {
    const m = montar()
    m.t.posicoes = [a(5, 20), a(900, 20), a(5, 20), a(900, 20), a(950, 20)]
    await m.ligar()
    await vi.advanceTimersByTimeAsync(2 * 60_000 + 15_000)
    expect(m.onde()).toEqual(['em_casa', 'em_casa'])
    await vi.advanceTimersByTimeAsync(2 * 60_000 + 15_000)
    expect(m.onde()).toEqual(['em_casa', 'em_casa', 'fora'])
  })

  test('sinal impreciso não conclui nada, e diz a margem', async () => {
    const m = montar()
    m.t.posicoes = [a(100, 800)]
    await m.ligar()
    expect([m.loc.ler(), m.lidas]).toEqual([{ situacao: 'impreciso', margem: 800 }, []])
  })

  test('sem sinal continua tentando; negado para de tentar até um toque', async () => {
    const m = montar()
    m.t.posicoes = [3, 2, 1]
    await m.ligar()
    expect(m.loc.ler().situacao).toBe('sem_sinal')
    await vi.advanceTimersByTimeAsync(4 * 60_000)
    expect(m.loc.ler().situacao).toBe('negado')
    const pedidos = m.t.pedidos
    await vi.advanceTimersByTimeAsync(60 * 60_000)
    expect(m.t.pedidos).toBe(pedidos)
    m.t.posicoes = [a(5, 20)]
    m.loc.tentarDeNovo()
    await vi.advanceTimersByTimeAsync(0)
    expect(m.loc.ler().situacao).toBe('em_casa')
  })

  test('não abre a pergunta do navegador sozinho', async () => {
    const m = montar()
    m.t.permissao = 'prompt'
    m.t.posicoes = [a(5, 20)]
    await m.ligar()
    expect([m.t.pedidos, m.loc.ler().situacao]).toEqual([0, 'falta_permitir'])
    m.loc.tentarDeNovo()
    await vi.advanceTimersByTimeAsync(0)
    expect(m.loc.ler().situacao).toBe('em_casa')
  })

  test('sem o ponto da casa, ou depois de parar, não pede posição', async () => {
    const semPonto = montar(false)
    await semPonto.ligar()
    expect(semPonto.t.pedidos).toBe(0)
    const m = montar()
    m.t.posicoes = [a(5, 20)]
    const parar = await m.ligar()
    parar()
    await vi.advanceTimersByTimeAsync(60 * 60_000)
    expect([m.t.pedidos, m.loc.ler().situacao]).toEqual([1, 'desligado'])
  })
})

describe('marcar a casa', () => {
  test('insiste até uma posição boa e guarda só um ponto', async () => {
    const m = montar(false)
    m.t.posicoes = [a(0, 300), a(0, 60), a(0, 25)]
    const marcando = m.loc.marcarCasa(casaId)
    await vi.advanceTimersByTimeAsync(3000)
    await marcando
    // Achou uma boa: para de escutar, e guarda só um ponto.
    expect([m.t.guardado.size, m.t.escutas.size]).toEqual([1, 0])
    expect([...m.t.guardado.values()][0]).toContain('"margem":25')
  })

  test('recusa posição ruim e permissão negada, sem guardar nada', async () => {
    const m = montar(false)
    m.t.posicoes = [a(0, 900)]
    const ruim = expect(m.loc.marcarCasa(casaId)).rejects.toMatchObject({ situacao: 'impreciso', margem: 900 })
    await vi.advanceTimersByTimeAsync(12_000)
    await ruim
    m.t.posicoes = [1]
    const negado = expect(m.loc.marcarCasa(casaId)).rejects.toMatchObject({ situacao: 'negado' })
    await vi.advanceTimersByTimeAsync(1000)
    await negado
    expect([m.t.guardado.size, m.t.escutas.size]).toEqual([0, 0])
  })
})
