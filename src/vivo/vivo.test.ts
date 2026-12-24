import { describe, expect, test } from 'vitest'
import type { Caixa } from '../casa/geometria'
import { MODELOS } from '../casa/catalogo'
import { caixaDoComodo, caixaDoMovel, casaNova, criarComodo, criarDoModelo } from '../casa/operacoes'
import { criarPalco, type Alvo } from '../mapa/palco'
import { nomeNoComodo } from '../planta/nome'
import type { ComodoId, DadosDaCasa } from '../tipos'
import { cantoLivre, explicar, ondeEsta, passeio, type Animal } from './animais'
import { DIA, MINUTO, descreverCeu, faseDo, lua, solDoRelogio, tempoDo } from './ceu'
import { batizar, comNomesMagicos, ideiaDeNome, ideiasPara, type ComodoBatizado } from './nomes'
import { fonteDa, lugarDaVela, reacaoDo } from './reacoes'

const cruzam = (a: Caixa, b: Caixa) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.a && b.y < a.y + a.a

/** Uma casa com um de cada cômodo pronto. */
function casa(): DadosDaCasa {
  const vazia = casaNova()
  return MODELOS.reduce((d, m) => criarDoModelo(d, d.andares[0]!.id, m, { x: 0, y: 0 }).dados, vazia)
}

const gato: Animal = { id: '7b0c9a52-3f1e-4d0a-9d55-1c2b3a4d5e6f', nome: 'Mingau', especie: 'gato', tinta: 'ocre', comodoId: null, postoEm: null }

describe('céu', () => {
  const nascer = Date.UTC(2026, 11, 24, 8)
  const por = Date.UTC(2026, 11, 24, 20, 30)

  test('segue o sol da cidade, também com uma leitura de dias atrás', () => {
    for (const dias of [-1, 0, 1, 3]) {
      const as = (h: number, m = 0) => faseDo(Date.UTC(2026, 11, 24 + dias, h, m), { nascer, por })
      expect([as(3), as(8, 10), as(14), as(20, 20), as(23)], `${dias} dias`).toEqual(['noite', 'amanhecer', 'dia', 'entardecer', 'noite'])
    }
  })

  test('sem cidade, segue o relógio do aparelho', () => {
    const as = (h: number) => {
      const t = new Date(2026, 5, 10, h, 30).getTime()
      return faseDo(t, solDoRelogio(t))
    }
    expect([as(2), as(6), as(12), as(17), as(22)]).toEqual(['noite', 'amanhecer', 'dia', 'entardecer', 'noite'])
  })

  test('traduz os códigos de tempo', () => {
    expect([0, 1, 2, 3, 45, 51, 57, 61, 67, 71, 77, 80, 82, 85, 95, 99].map(tempoDo)).toEqual([
      'limpo', 'limpo', 'nuvens', 'nublado', 'neblina', 'garoa', 'garoa', 'chuva', 'chuva', 'neve', 'neve', 'chuva', 'chuva', 'neve', 'trovoada', 'trovoada',
    ])
    expect(descreverCeu('Recife', 'chuva', 24.4)).toBe('Chuva em Recife, 24°')
    expect(descreverCeu('Urubici', 'neve', -0.3)).toBe('Neve em Urubici, 0°')
  })

  test('a lua bate com o calendário', () => {
    // Lua cheia de 24/12/2026 e nova de 12/8/2026, a do eclipse.
    expect(Math.abs(lua(Date.UTC(2026, 11, 24, 1)) - 0.5)).toBeLessThan(0.03)
    const nova = lua(Date.UTC(2026, 7, 12, 17))
    expect(Math.min(nova, 1 - nova)).toBeLessThan(0.03)
  })
})

describe('nomes mágicos', () => {
  test('ficam ao lado do nome comum, e em branco saem', () => {
    const d = casa()
    const [c] = d.comodos as [ComodoBatizado]
    const batizada = batizar(d, new Map([[c.id, '  Porto da Lua  ']]))
    expect(batizada.comodos[0]).toMatchObject({ nome: c.nome, nomeMagico: 'Porto da Lua' })
    expect(comNomesMagicos(batizada).comodos[0]).toMatchObject({ nome: 'Porto da Lua', nomeComum: c.nome })
    expect(comNomesMagicos(batizada).comodos[1]).toEqual(d.comodos[1])
    expect(batizar(batizada, new Map([[c.id, '']])).comodos[0]).toEqual(c)
    expect(batizar(d, new Map()), 'nada mudou: não vira um passo no desfazer').toBe(d)
    expect(comNomesMagicos(d)).toBe(d)
  })

  test('as ideias não se repetem na casa e respeitam o que já foi escrito', () => {
    let d = casa()
    d = { ...d, comodos: [...d.comodos, ...d.comodos.map((c) => ({ ...c, id: `${c.id}2` as ComodoId }))] }
    const primeiro = d.comodos[0]!.id
    const nomes = ideiasPara(d.comodos, new Map([[primeiro, 'Meu nome']]))
    expect(nomes.get(primeiro)).toBe('Meu nome')
    expect(new Set(nomes.values()).size).toBe(d.comodos.length)
    expect(ideiaDeNome('garagem', [], 0)).not.toBe(ideiaDeNome('garagem', [], 1))
  })

  test('um nome comprido vai em duas linhas em vez de ficar miúdo', () => {
    const d = casa()
    const banheiro = d.comodos.find((c) => c.tipo === 'banheiro')!
    const uma = nomeNoComodo(banheiro, 0.4, [])
    const duas = nomeNoComodo({ ...banheiro, nome: 'Vale das Meias Perdidas' }, 0.4, [])
    expect(uma.linhas).toEqual(['Banheiro'])
    expect(duas.linhas).toEqual(['Vale das', 'Meias Perdidas'])
    const sala = caixaDoComodo(banheiro)
    expect(duas.caixa.l).toBeLessThanOrEqual(sala.l)
  })
})

describe('animais', () => {
  const agora = Date.UTC(2026, 11, 24, 18)

  test('o passeio é o mesmo em todos os aparelhos, muda com a hora e passa por toda a casa', () => {
    const { comodos } = casa()
    const ao = (t: number, lista = comodos) => passeio(gato, lista, t)!.comodo.id
    expect(ao(agora, [...comodos].reverse())).toBe(ao(agora))
    expect(new Set(Array.from({ length: 60 }, (_, i) => ao(agora + i * 4 * MINUTO))).size).toBe(comodos.length)
    expect(passeio(gato, [], agora)).toBeNull()
  })

  test('posto à mão fica onde puseram; se o cômodo sumir, volta a passear', () => {
    const { comodos } = casa()
    const posto = { ...gato, comodoId: comodos[2]!.id, postoEm: agora }
    expect(ondeEsta(posto, comodos, agora + DIA)).toMatchObject({ comodo: { id: comodos[2]!.id }, posto: true })
    expect(ondeEsta({ ...posto, comodoId: 'sumiu' as ComodoId }, comodos, agora)).toMatchObject({ posto: false })
    expect(explicar(posto, true, agora + 2 * 60 * MINUTO)).toBe('Mingau: posto à mão há 2 h')
    expect(explicar(gato, false, agora)).toBe('Mingau passeia de enfeite: não é a posição real')
  })

  test('para em um canto livre, e sai se alguém ficar ali', () => {
    const d = casa()
    for (const comodo of d.comodos) {
      const lado = 60
      const quadro = (p: { x: number; y: number }) => ({ x: p.x - lado / 2, y: p.y - lado / 2, l: lado, a: lado })
      const p = cantoLivre(d, comodo, lado, 5, [])
      const sala = caixaDoComodo(comodo)
      expect(p.x > sala.x && p.x < sala.x + sala.l && p.y > sala.y && p.y < sala.y + sala.a, comodo.nome).toBe(true)
      expect(cantoLivre(d, comodo, lado, 5, []), 'sempre o mesmo').toEqual(p)
      if (comodo.tipo === 'banheiro') continue // cheio demais para escolher
      expect(cruzam(quadro(cantoLivre(d, comodo, lado, 5, [quadro(p)])), quadro(p)), comodo.nome).toBe(false)
    }
  })

  test('no palco, vai andando até o canto novo do mesmo cômodo', () => {
    const d = casa()
    const c = d.comodos[1]!
    const sala = caixaDoComodo(c)
    const palco = criarPalco<string>()
    const alvo = (x: number): Alvo<string>[] => [{ id: 'g', onde: c.id, atual: true, ponto: { x: sala.x + x, y: sala.y + 150 } }]
    palco.receber(d, alvo(60), 30, 0, true)
    expect(palco.cena(2000, true).figuras[0]).toMatchObject({ andando: false, ponto: { x: sala.x + 60 } })
    palco.receber(d, alvo(60), 30, 2000, true)
    expect(palco.cena(2001, true).figuras[0]!.andando).toBe(false)
    palco.receber(d, alvo(300), 30, 3000, true)
    expect(palco.cena(3200, true).figuras[0]!.andando).toBe(true)
    expect(palco.cena(20_000, true).figuras[0]).toMatchObject({ andando: false, ponto: { x: sala.x + 300 } })
  })
})

describe('velas e reações', () => {
  test('a vela fica dentro do cômodo, fora do nome e dos móveis grandes', () => {
    const d = casa()
    for (const c of d.comodos) {
      const vela = lugarDaVela(d, c, 50, 60)
      const sala = caixaDoComodo(c)
      expect(vela.x >= sala.x && vela.y >= sala.y && vela.x + vela.l <= sala.x + sala.l && vela.y + vela.a <= sala.y + sala.a, c.nome).toBe(true)
      // No banheiro cheio, ela pode só encostar na beira do nome.
      const nome = nomeNoComodo(c, 34 / 60, d.moveis.map(caixaDoMovel)).caixa
      const meio = { x: vela.x + vela.l * 0.3, y: vela.y + vela.a * 0.3, l: vela.l * 0.4, a: vela.a * 0.4 }
      expect(cruzam(meio, nome), c.nome).toBe(false)
    }
  })

  test('cada cômodo reage do seu jeito, e quem dorme vê estrelas', () => {
    expect(reacaoDo('cozinha', 'dia', false)).toBe('vapor')
    expect(reacaoDo('quarto', 'dia', false)).toBe('estrelas')
    expect(reacaoDo('sala', 'dia', true)).toBe('estrelas')
    expect(reacaoDo('area_externa', 'noite', false)).toBe('vagalumes')
    const d = casa()
    const cozinha = d.comodos.find((c) => c.tipo === 'cozinha')!
    expect(fonteDa(d, cozinha, 'vapor')).toEqual(d.moveis.find((m) => m.tipo === 'fogao')!.centro)
    const nua = criarComodo(casaNova(), casaNova().andares[0]!.id, { x: 0, y: 0, l: 200, a: 100 }, 'cozinha')
    expect(fonteDa(nua.dados, nua.dados.comodos[0]!, 'vapor')).toEqual({ x: 100, y: 50 })
  })
})
