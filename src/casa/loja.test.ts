import { describe, expect, test } from 'vitest'
import { criarLoja } from './loja'
import { criarComodo } from './operacoes'

function memoria(inicial: Record<string, string> = {}) {
  const guardado = new Map(Object.entries(inicial))
  return { guardado, getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) }
}

function riscar(loja: ReturnType<typeof criarLoja>, x: number) {
  const { dados } = loja.ler()
  loja.mudar(criarComodo(dados, dados.andares[0]!.id, { x, y: 0, l: 200, a: 200 }).dados, dados.andares[0]!.id)
}

describe('loja', () => {
  test('desfaz e refaz na ordem, e uma mudança nova apaga o refazer', () => {
    const loja = criarLoja(memoria())
    riscar(loja, 0)
    riscar(loja, 200)
    loja.desfazer()
    expect(loja.ler().dados.comodos).toHaveLength(1)
    loja.refazer()
    expect(loja.ler().dados.comodos).toHaveLength(2)
    loja.desfazer()
    riscar(loja, 400)
    expect(loja.refazer()).toBeNull()
    expect(loja.ler().dados.comodos).toHaveLength(2)
  })

  test('guarda a cada passo, inclusive no desfazer, e reabre igual', () => {
    const m = memoria()
    const loja = criarLoja(m)
    riscar(loja, 0)
    riscar(loja, 200)
    expect(criarLoja(m).ler().dados).toEqual(loja.ler().dados)
    loja.desfazer()
    expect(criarLoja(m).ler().dados.comodos).toHaveLength(1)
  })

  test('conteúdo ilegível é separado, não apagado', () => {
    const m = memoria({ 'mapa-da-casa:casa': '{"versao":99,"dados":{}}' })
    riscar(criarLoja(m), 0)
    expect(m.guardado.get('mapa-da-casa:casa:ilegivel')).toContain('99')
  })

  test('sem espaço para guardar, avisa e continua funcionando', () => {
    const loja = criarLoja({ getItem: () => null, setItem: () => { throw new Error('cheio') }, removeItem: () => {} })
    riscar(loja, 0)
    expect(loja.ler().salvo).toBe(false)
    expect(loja.ler().dados.comodos).toHaveLength(1)
  })
})
