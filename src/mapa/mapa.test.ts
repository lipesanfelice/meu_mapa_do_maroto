import { describe, expect, test } from 'vitest'
import { contem, paredesDe, type Caixa } from '../casa/geometria'
import { caixaDoMovel, casaNova, criarAndar, criarComodo, criarEscada, criarMovel, criarPorta, moverMovel } from '../casa/operacoes'
import { sorteio } from '../desenho/traco'
import css from '../estilos/tokens.css?raw'
import { TINTAS, type AndarId, type ComodoId, type DadosDaCasa, type MoradorId, type Ponto } from '../tipos'
import { arrumar, deslizar, livreMaisPerto, type Faixa } from './faixas'
import { criarPalco, type Alvo } from './palco'
import { medirCaminho, pisadaEm } from './passos'
import { tracarRota, type Lugar, type Trecho } from './rota'
import { vagasDoComodo } from './vagas'

/** Três cômodos em fila (A | B | C) com portas A-B e B-C no meio das paredes, e A para fora. */
function fila() {
  let d = casaNova()
  const terreo = d.andares[0]!.id
  const ids: ComodoId[] = []
  for (const x of [0, 300, 600]) {
    const r = criarComodo(d, terreo, { x, y: 0, l: 300, a: 300 }, 'sala')
    d = r.dados
    ids.push(r.id)
  }
  for (const p of [{ x: 300, y: 150 }, { x: 600, y: 60 }, { x: 0, y: 150 }]) d = criarPorta(d, terreo, p, 30)!.dados
  return { d, terreo, ids }
}
const em = (d: DadosDaCasa, comodoId: ComodoId, ponto: Ponto): Lugar => ({ comodoId, ponto, andarId: d.comodos.find((c) => c.id === comodoId)!.andarId })

/** Confere, de centímetro em centímetro, que o caminho só cruza paredes dentro de um vão. */
function atravessaParede(d: DadosDaCasa, t: Trecho): boolean {
  const comodos = d.comodos.filter((c) => c.andarId === t.andarId)
  const paredes = paredesDe(comodos)
  const portas = d.portas.filter((p) => p.andarId === t.andarId)
  return t.pontos.some((q, i) => {
    const p = t.pontos[i - 1]
    if (!p) return false
    return paredes.some(({ emPe, fixo, de, ate }) => {
      const [a, b, s, u] = emPe ? [p.x, q.x, p.y, q.y] : [p.y, q.y, p.x, q.x]
      if (Math.min(a, b) >= fixo || Math.max(a, b) <= fixo) return false
      const onde = s + ((u - s) * (fixo - a)) / (b - a)
      if (onde < de || onde > ate) return false
      return !portas.some((o) => (o.angulo === 90) === emPe && (emPe ? o.centro.x : o.centro.y) === fixo && Math.abs(onde - (emPe ? o.centro.y : o.centro.x)) <= o.largura / 2)
    })
  })
}

describe('rota', () => {
  test('vai de porta em porta e não atravessa parede', () => {
    const { d, ids } = fila()
    const r = tracarRota(d, em(d, ids[0]!, { x: 50, y: 250 }), em(d, ids[2]!, { x: 850, y: 250 }))!
    expect(r).toHaveLength(1)
    expect(r[0]!.pontos[0]).toEqual({ x: 50, y: 250 })
    expect(r[0]!.pontos.at(-1)).toEqual({ x: 850, y: 250 })
    expect(atravessaParede(d, r[0]!)).toBe(false)
    // Prova de que a conferência acima enxerga uma parede atravessada.
    expect(atravessaParede(d, { andarId: r[0]!.andarId, pontos: [{ x: 50, y: 250 }, { x: 850, y: 250 }] })).toBe(true)
  })

  test('sem porta não há caminho', () => {
    const { d, ids } = fila()
    const semPortas = { ...d, portas: [] }
    expect(tracarRota(semPortas, em(d, ids[0]!, { x: 50, y: 50 }), em(d, ids[1]!, { x: 400, y: 50 }))).toBeNull()
    expect(tracarRota(semPortas, em(d, ids[0]!, { x: 50, y: 50 }), 'fora')).toBeNull()
  })

  test('sai de casa pela porta da rua', () => {
    const { d, ids } = fila()
    const r = tracarRota(d, em(d, ids[2]!, { x: 850, y: 250 }), 'fora')!
    expect(r.at(-1)!.pontos.at(-1)!.x).toBeLessThan(-50)
    expect(atravessaParede(d, r[0]!)).toBe(false)
  })

  test('não corta caminho pela rua', () => {
    // Só A e C têm porta, as duas para fora: não há caminho por dentro.
    const { d, terreo, ids } = fila()
    let so = criarPorta({ ...d, portas: [] }, terreo, { x: 0, y: 150 }, 30)!.dados
    so = criarPorta(so, terreo, { x: 900, y: 150 }, 30)!.dados
    expect(tracarRota(so, em(d, ids[0]!, { x: 50, y: 50 }), em(d, ids[2]!, { x: 850, y: 50 }))).toBeNull()
  })

  test('desvia dos móveis', () => {
    const { d, terreo, ids } = fila()
    const criado = criarMovel(d, terreo, 'mesa', d.comodos[0], { x: 150, y: 150 })
    const com = moverMovel(criado.dados, criado.id, { x: 150, y: 150 }, 0)
    const r = tracarRota(com, em(d, ids[0]!, { x: 25, y: 150 }), em(d, ids[1]!, { x: 400, y: 150 }))!
    const mesa = caixaDoMovel(com.moveis[0]!)
    expect(r[0]!.pontos.some((p) => contem(mesa, p))).toBe(false)
    expect(atravessaParede(com, r[0]!)).toBe(false)
  })

  test('troca de andar pela escada', () => {
    const { d, terreo, ids } = fila()
    const acima = criarAndar(d, 1)
    const cima = criarComodo(acima.dados, acima.id, { x: 0, y: 0, l: 300, a: 300 }, 'quarto')
    const pronto = criarEscada(cima.dados, terreo, cima.dados.comodos[0], { x: 150, y: 150 }).dados
    const r = tracarRota(pronto, em(pronto, ids[1]!, { x: 400, y: 200 }), em(pronto, cima.id, { x: 40, y: 40 }))!
    expect(r.map((t) => t.andarId)).toEqual([terreo, acima.id])
    expect(r.some((t) => atravessaParede(pronto, t))).toBe(false)
  })
})

describe('pegadas', () => {
  const reta = (b: Ponto) => medirCaminho([{ andarId: 'a' as AndarId, pontos: [{ x: 0, y: 0 }, b] }])
  test('alternam os pés, um de cada lado do caminho', () => {
    const c = reta({ x: 0, y: -400 })
    const pes = [0, 1, 2, 3].map((n) => pisadaEm(c, n, 50, 10))
    expect(pes.map((p) => p.pe)).toEqual([-1, 1, -1, 1])
    expect(pes.map((p) => Math.round(p.x))).toEqual([-10, 10, -10, 10])
  })
  test.each([[0, -400, 0], [400, 0, 90], [0, 400, 180], [-400, 0, -90]])('para (%i, %i) apontam a %i graus', (x, y, graus) => {
    expect(pisadaEm(reta({ x, y }), 2, 50, 10).angulo).toBeCloseTo(graus)
  })
})

describe('lugares no cômodo', () => {
  const sala: Caixa = { x: 0, y: 0, l: 200, a: 180 }
  test('ninguém para na frente da porta se houver outro lugar', () => {
    const porta = { x: 60, y: 120, l: 80, a: 80 }
    const [p] = vagasDoComodo({ x: 0, y: 0, l: 300, a: 180 }, 1, 60, [], null, [porta]).pontos
    expect(contem(porta, p!)).toBe(false)
  })
  test.each([1, 4, 9, 16])('%i pessoas cabem sem se tocar', (n) => {
    const { lado, pontos } = vagasDoComodo(sala, n, 77, [], null)
    const usados = pontos.slice(0, n)
    expect(usados).toHaveLength(n)
    usados.forEach((p, i) => {
      expect(contem(sala, p, -lado / 2)).toBe(true)
      usados.slice(0, i).forEach((q) => expect(Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y))).toBeGreaterThanOrEqual(lado - 0.01))
    })
  })
})

/* ---- Faixas ---- */

const caixas = (fs: Faixa[], l: Map<string, Ponto>) => fs.map((f) => ({ x: f.ancora.x + l.get(f.id)!.x, y: f.ancora.y + l.get(f.id)!.y, l: f.l, a: f.a }))
const batem = (cs: Caixa[]) => cs.some((a, i) => cs.slice(0, i).some((b) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.a && b.y < a.y + a.a))

describe('faixas com os nomes', () => {
  const area = { x: 0, y: 0, l: 340, a: 380 }
  const entorno = { area, tapados: [{ x: 240, y: 330, l: 100, a: 50 }], nomes: [{ x: 100, y: 100, l: 60, a: 18 }] }
  const sortear = (semente: number, n: number, espalho: number): Faixa[] => {
    const r = sorteio(semente)
    const meio = { x: 60 + r() * 220, y: 60 + r() * 220 }
    return Array.from({ length: n }, (_, i) => ({
      id: `${i}`, ancora: { x: meio.x + (r() - 0.5) * espalho, y: meio.y + (r() - 0.5) * espalho }, raio: 15, l: 40 + r() * 110, a: 26, andando: r() < 0.3,
    }))
  }

  test('nunca se sobrepõem, mesmo com 12 pessoas no mesmo canto', () => {
    for (let s = 0; s < 300; s++) {
      const fs = sortear(s, 2 + (s % 11), 20 + (s % 5) * 30)
      expect(batem(caixas(fs, arrumar(fs, entorno))), `semente ${s}`).toBe(false)
    }
  })

  test('continuam separadas em todos os quadros, enquanto alguém passa no meio dos outros', () => {
    for (let s = 0; s < 40; s++) {
      const parados = sortear(s, 6, 90).map((f) => ({ ...f, andando: false }))
      let lugares = arrumar(parados, entorno)
      let parou = false
      for (let q = 0; q < 240; q++) {
        const t = Math.min(1, q / 120)
        const fs = [...parados, { id: 'x', ancora: { x: 20 + 300 * t, y: 40 + 260 * t }, raio: 15, l: 70, a: 26, andando: t < 1 }]
        const passo = deslizar(fs, lugares, arrumar(fs, entorno), 16, area)
        ;({ lugares, parou } = passo)
        expect(batem(caixas(fs, lugares)), `semente ${s}, quadro ${q}`).toBe(false)
      }
      expect(parou, `semente ${s} não assentou`).toBe(true)
    }
  })

  test('sozinha, fica logo acima da pessoa', () => {
    expect(livreMaisPerto({ x: 5, y: 5 }, 10, 10, [], area)).toEqual({ x: 5, y: 5 })
    const [f] = [{ id: 'a', ancora: { x: 170, y: 250 }, raio: 15, l: 60, a: 26, andando: false }]
    expect(arrumar([f], entorno).get('a')).toEqual({ x: -30, y: -44 })
  })
})

/* ---- Palco ---- */

describe('palco', () => {
  const alvo = (id: string, onde: Alvo['onde'], atual = true): Alvo => ({ id: id as MoradorId, onde, atual })
  const montar = () => {
    const casa = fila()
    const palco = criarPalco()
    return { ...casa, palco, receber: (alvos: Alvo[], t: number, animar = true) => palco.receber(casa.d, alvos, 77, t, animar) }
  }

  test('ao abrir, todos já estão no lugar; quem muda depois caminha', () => {
    const { palco, receber, ids } = montar()
    receber([alvo('bia', ids[0]!)], 0)
    expect(palco.cena(0, true).figuras[0]).toMatchObject({ andando: false })
    receber([alvo('bia', ids[2]!)], 5000)
    const meio = palco.cena(6500, true)
    expect(meio.figuras[0]).toMatchObject({ andando: true })
    expect(meio.rastros.length).toBeGreaterThan(2)
    expect(palco.mexendo(6500)).toBe(true)
    const fim = palco.cena(60_000, true)
    expect(fim.figuras[0]!.ponto.x).toBeGreaterThan(600)
    expect(fim.rastros).toEqual([])
    expect(palco.mexendo(60_000)).toBe(false)
  })

  test('muda de ideia no meio do caminho e segue de onde está', () => {
    const { palco, receber, ids } = montar()
    receber([alvo('bia', ids[0]!)], 0)
    receber([alvo('bia', ids[2]!)], 1000)
    const antes = palco.cena(3000, true).figuras[0]!.ponto
    receber([alvo('bia', ids[0]!)], 3000)
    const depois = palco.cena(3000, true).figuras[0]!.ponto
    expect(Math.hypot(antes.x - depois.x, antes.y - depois.y)).toBeLessThan(1)
  })

  test('com menos movimento, só aparece no lugar novo', () => {
    const { palco, receber, ids } = montar()
    receber([alvo('bia', ids[0]!)], 0, false)
    receber([alvo('bia', ids[2]!)], 1000, false)
    const { figuras, rastros } = palco.cena(1000, false)
    expect(figuras[0]).toMatchObject({ andando: false, tinta: 1 })
    expect(rastros).toEqual([])
  })

  test('quem ficou invisível some, sem deixar caminho', () => {
    const { palco, receber, ids } = montar()
    receber([alvo('bia', ids[0]!)], 0)
    receber([alvo('bia', null)], 1000)
    expect(palco.cena(1000, true)).toEqual({ figuras: [], rastros: [] })
    expect(palco.secando(1100)).toHaveLength(1)
    expect(palco.mexendo(5000)).toBe(false)
  })

  test('sai de casa andando e volta pela porta', () => {
    const { palco, receber, ids } = montar()
    receber([alvo('bia', ids[1]!)], 0)
    receber([alvo('bia', 'fora')], 1000)
    expect(palco.cena(1500, true).figuras[0]).toMatchObject({ andando: true })
    expect(palco.cena(30_000, true).figuras).toEqual([])
    receber([alvo('bia', ids[1]!)], 30_000)
    expect(palco.cena(30_010, true).figuras[0]!.ponto.x).toBeLessThan(0)
  })

  test('quem chega não empurra quem já estava', () => {
    const { palco, receber, ids } = montar()
    receber([alvo('bia', ids[0]!)], 0)
    const antes = palco.cena(0, true).figuras[0]!.ponto
    receber([alvo('ana', ids[0]!), alvo('bia', ids[0]!), alvo('caio', ids[0]!)], 1000)
    expect(palco.cena(9000, true).figuras.find((f) => f.id === 'bia')!.ponto).toEqual(antes)
  })
})

/* ---- Contraste ---- */

describe('contraste das tintas', () => {
  const lerCores = (bloco: string) => Object.fromEntries([...bloco.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1]!, m[2]!]))
  const normal = lerCores(css.slice(0, css.indexOf("[data-contraste='forte']")))
  const forte = { ...normal, ...lerCores(css.slice(css.indexOf("[data-contraste='forte']"))) }
  const luz = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const razao = (a: string, b: string) => {
    const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p)
    return (x! + 0.05) / (y! + 0.05)
  }
  const textos = ['tinta', 'tinta-diluida', ...TINTAS.map((t) => `tinta-${t}`)]
  test.each(textos)('%s se lê no papel', (nome) => {
    for (const papel of ['papel-claro', 'papel']) {
      expect(razao(normal[nome]!, normal[papel]!)).toBeGreaterThanOrEqual(4.5)
      expect(razao(forte[nome]!, forte[papel]!)).toBeGreaterThanOrEqual(7)
    }
  })
})
