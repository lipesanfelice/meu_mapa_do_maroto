import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { criarLoja } from '../casa/loja'
import { casaNova, criarComodo } from '../casa/operacoes'
import { criarSincronia, igual, type Remoto, type SituacaoDaPlanta } from './sincronia'

function memoria() {
  const guardado = new Map<string, string>()
  return {
    getItem: (k: string) => guardado.get(k) ?? null,
    setItem: (k: string, v: string) => void guardado.set(k, v),
    removeItem: (k: string) => void guardado.delete(k),
  }
}

/** Um banco de mentira com a mesma regra de versão do de verdade. */
function banco() {
  const b = {
    versao: 1,
    texto: JSON.stringify(casaNova()),
    semRede: false,
    soLeitura: false,
    gravacoes: 0,
    durante: null as (() => void) | null,
  }
  const rede = async () => {
    await Promise.resolve()
    if (b.semRede) throw new TypeError('Failed to fetch')
    b.durante?.()
    b.durante = null
  }
  const remoto: Remoto = {
    async ler() {
      await rede()
      return { versao: b.versao, dados: JSON.parse(b.texto) }
    },
    async gravar(dados, base) {
      await rede()
      if (b.soLeitura || base !== b.versao) return null
      b.texto = JSON.stringify(dados)
      b.gravacoes++
      return ++b.versao
    },
  }
  return { b, remoto, comodos: () => JSON.parse(b.texto).comodos.length as number }
}

function aparelho(remoto: Remoto, armazem = memoria()) {
  const loja = criarLoja(armazem)
  const situacoes: SituacaoDaPlanta[] = []
  const s = criarSincronia({ loja, armazem, chave: 'casa:1', remoto, aoMudarSituacao: (x) => situacoes.push(x) })
  const riscar = (x: number) => {
    const { dados } = loja.ler()
    loja.mudar(criarComodo(dados, dados.andares[0]!.id, { x, y: 0, l: 200, a: 200 }).dados, dados.andares[0]!.id)
  }
  return { loja, s, riscar, armazem, agora: () => situacoes.at(-1), comodos: () => loja.ler().dados.comodos.length }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('sincronia', () => {
  test('várias mudanças seguidas viram uma gravação', async () => {
    const { b, remoto, comodos } = banco()
    const a = aparelho(remoto)
    await a.s.abrir()
    a.riscar(0)
    a.riscar(200)
    expect(a.agora()).toBe('salvando')
    await vi.advanceTimersByTimeAsync(1000)
    expect([b.gravacoes, comodos(), a.agora()]).toEqual([1, 2, 'salva'])
    // Gravar não pode apagar o desfazer.
    expect(a.loja.ler().passado).toHaveLength(2)
  })

  test('mudança feita durante a gravação também chega', async () => {
    const { b, remoto, comodos } = banco()
    const a = aparelho(remoto)
    await a.s.abrir()
    a.riscar(0)
    b.durante = () => a.riscar(200)
    await vi.advanceTimersByTimeAsync(2000)
    expect([comodos(), a.agora(), a.s.pendente()]).toEqual([2, 'salva', false])
  })

  test('um aparelho recebe o que o outro desenhou', async () => {
    const { remoto } = banco()
    const [a, c] = [aparelho(remoto), aparelho(remoto)]
    await Promise.all([a.s.abrir(), c.s.abrir()])
    a.riscar(0)
    await vi.advanceTimersByTimeAsync(1000)
    await c.s.sincronizar()
    expect(c.comodos()).toBe(1)
  })

  test('sem rede guarda, avisa, e envia depois de fechar e abrir o app', async () => {
    const { b, remoto, comodos } = banco()
    const a = aparelho(remoto)
    await a.s.abrir()
    b.semRede = true
    a.riscar(0)
    await vi.advanceTimersByTimeAsync(1000)
    expect([a.agora(), comodos()]).toEqual(['sem_rede', 0])
    a.s.encerrar()
    b.semRede = false
    const depois = aparelho(remoto, a.armazem)
    await depois.s.abrir()
    expect([comodos(), depois.agora()]).toEqual([1, 'salva'])
  })

  test('volta sozinho quando a rede volta', async () => {
    const { b, remoto, comodos } = banco()
    const a = aparelho(remoto)
    await a.s.abrir()
    b.semRede = true
    a.riscar(0)
    await vi.advanceTimersByTimeAsync(1000)
    b.semRede = false
    await vi.advanceTimersByTimeAsync(5000)
    expect([comodos(), a.agora()]).toEqual([1, 'salva'])
  })

  test.each([['deste_aparelho', 2], ['da_casa', 1]] as const)(
    'mudou nos dois lados: não sobrescreve, e respeita a escolha (%s)',
    async (escolha, esperado) => {
      const { remoto, comodos } = banco()
      const [a, c] = [aparelho(remoto), aparelho(remoto)]
      await Promise.all([a.s.abrir(), c.s.abrir()])
      a.riscar(0)
      c.riscar(0)
      c.riscar(200)
      await a.s.sincronizar()
      await c.s.sincronizar()
      expect([c.agora(), comodos(), c.comodos()]).toEqual(['conflito', 1, 2])
      await c.s.escolher(escolha)
      expect([c.agora(), comodos(), c.comodos()]).toEqual(['salva', esperado, esperado])
    },
  )

  test('gravou, mas a resposta se perdeu: não é conflito', async () => {
    const { b, remoto } = banco()
    const a = aparelho(remoto)
    await a.s.abrir()
    a.riscar(0)
    b.texto = JSON.stringify(a.loja.ler().dados)
    b.versao++
    await a.s.sincronizar()
    expect([a.agora(), a.s.pendente()]).toEqual(['salva', false])
  })

  test('se o banco recusa a gravação, não fica em laço nem finge que salvou', async () => {
    const { b, remoto } = banco()
    const a = aparelho(remoto)
    await a.s.abrir()
    b.soLeitura = true
    a.riscar(0)
    await a.s.sincronizar()
    expect(a.agora()).toBe('sem_rede')
  })
})

test('igual ignora a ordem das chaves, mas não a das listas', () => {
  expect(igual({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 })).toBe(true)
  expect(igual([1, 2], [2, 1])).toBe(false)
  expect(igual({ a: undefined }, { b: 1 })).toBe(false)
})
