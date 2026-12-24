/** Cidade do céu e animais da casa: quem lê, quem muda e o que o banco recusa. */
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { aceitar, ate, convite, escutar, limpar, novaCasa, pessoa, sql, visitante, type Pessoa } from './apoio'

let ana: Pessoa, bia: Pessoa, estranho: Pessoa
let casa: string, outraCasa: string

const ler = async (p: Pessoa, qual = casa) => (await p.c.rpc('ler_enfeites', { p_casa: qual })).data
const guardar = (p: Pessoa, id: string, mais: object = {}) =>
  p.c.rpc('guardar_animal', { p_id: id, p_casa: casa, p_nome: 'Mingau', p_especie: 'gato', p_tinta: 'ocre', ...mais })
const cidade = (p: Pessoa, mais: object = {}) =>
  p.c.rpc('mudar_cidade', { p_casa: casa, p_cidade: 'Recife', p_latitude: -8.05389, p_longitude: -34.88111, ...mais })

beforeAll(async () => {
  ;[ana, bia, estranho] = await Promise.all([pessoa('ana-v'), pessoa('bia-v'), pessoa('estranho-v')])
  ;[casa, outraCasa] = await Promise.all([novaCasa(ana, 'Casa viva'), novaCasa(estranho, 'Outra casa')])
  expect((await aceitar(bia, await convite(ana, casa), 'Bia')).error).toBeNull()
})
afterAll(limpar)

describe('cidade do céu', () => {
  test('só o dono muda, e as coordenadas são arredondadas', async () => {
    expect((await cidade(bia)).error?.message).toBe('so_o_dono')
    expect((await cidade(estranho)).error?.message).toBe('so_o_dono')
    expect((await cidade(ana)).error).toBeNull()
    expect((await ler(bia)).cidade).toEqual({ nome: 'Recife', latitude: -8.1, longitude: -34.9 })
    expect(sql(`select latitude || ' ' || longitude from ceus where casa_id = '${casa}'`)).toBe('-8.1 -34.9')
  })

  test('recusa o que não é um lugar, e apaga quando o dono quer', async () => {
    for (const mais of [{ p_latitude: 91 }, { p_longitude: null }, { p_cidade: ' ' }, { p_cidade: 'x'.repeat(81) }]) {
      expect((await cidade(ana, mais)).error?.message, JSON.stringify(mais)).toBe('cidade_invalida')
    }
    expect((await cidade(ana, { p_cidade: null })).error).toBeNull()
    expect((await ler(ana)).cidade).toBeNull()
  })
})

describe('animais', () => {
  test('qualquer morador cria, muda, põe em um cômodo, solta e tira', async () => {
    const id = crypto.randomUUID()
    expect((await guardar(bia, id)).error).toBeNull()
    expect((await guardar(bia, id)).error, 'repetir não cria outro').toBeNull()
    expect((await guardar(ana, id, { p_nome: ' Farofa ', p_especie: 'cachorro' })).error).toBeNull()
    expect((await ler(ana)).animais).toEqual([{ id, nome: 'Farofa', especie: 'cachorro', tinta: 'ocre', comodo_id: null, posto_ha: null }])

    expect((await bia.c.rpc('por_animal', { p_id: id, p_comodo: 'c1' })).error).toBeNull()
    expect((await ler(ana)).animais[0]).toMatchObject({ comodo_id: 'c1', posto_ha: 0 })
    expect((await bia.c.rpc('por_animal', { p_id: id, p_comodo: 'nao-existe' })).error?.message).toBe('comodo_apagado')
    expect((await ana.c.rpc('por_animal', { p_id: id, p_comodo: null })).error).toBeNull()
    expect((await ler(ana)).animais[0]).toMatchObject({ comodo_id: null, posto_ha: null })

    expect((await ana.c.rpc('tirar_animal', { p_id: id })).error).toBeNull()
    expect((await ler(ana)).animais).toEqual([])
  })

  test('quem é de outra casa não lê, não mexe e não descobre que existe', async () => {
    const id = crypto.randomUUID()
    await guardar(ana, id)
    expect((await estranho.c.rpc('ler_enfeites', { p_casa: casa })).error?.message).toBe('sem_acesso')
    expect((await guardar(estranho, crypto.randomUUID())).error?.message).toBe('sem_acesso')
    // Com o id de um animal alheio, na própria casa: não rouba nem muda.
    const roubo = await guardar(estranho, id, { p_casa: outraCasa, p_nome: 'Roubado' })
    expect(roubo.error).not.toBeNull()
    for (const alvo of [id, crypto.randomUUID()]) {
      expect((await estranho.c.rpc('por_animal', { p_id: alvo, p_comodo: null })).error?.message).toBe('animal_sumiu')
      expect((await estranho.c.rpc('tirar_animal', { p_id: alvo })).error?.message).toBe('animal_sumiu')
    }
    expect((await ler(ana)).animais).toMatchObject([{ id, nome: 'Mingau' }])
    expect((await ler(estranho, outraCasa)).animais).toEqual([])
    await ana.c.rpc('tirar_animal', { p_id: id })
  })

  test('confere nome, espécie e cor, e para em 8', async () => {
    expect((await guardar(ana, crypto.randomUUID(), { p_nome: ' ' })).error?.message).toBe('texto_invalido')
    expect((await guardar(ana, crypto.randomUUID(), { p_especie: 'fantasma' })).error).not.toBeNull()
    expect((await guardar(ana, crypto.randomUUID(), { p_tinta: 'neon' })).error).not.toBeNull()
    for (let i = 0; i < 8; i++) expect((await guardar(ana, crypto.randomUUID())).error).toBeNull()
    expect((await guardar(ana, crypto.randomUUID())).error?.message).toBe('animais_demais')
  })
})

test('as tabelas não abrem direto para ninguém, e o aviso não leva conteúdo', async () => {
  for (const c of [ana.c, estranho.c, visitante()]) {
    for (const tabela of ['ceus', 'animais']) expect((await c.from(tabela).select('*')).error?.code, tabela).toBe('42501')
  }
  expect((await visitante().rpc('ler_enfeites', { p_casa: casa })).error?.code).toBe('42501')

  const avisos: string[] = []
  await escutar(bia, casa, avisos)
  // Recém-ligado, o tempo real perde os primeiros avisos.
  for (let i = 0; i < 20 && !avisos.length; i++) {
    await cidade(ana, { p_cidade: 'Cidade Secreta' })
    await ate(() => avisos.length > 0, 1000)
  }
  expect(avisos[0]).toContain('enfeites')
  expect(avisos.join()).not.toMatch(/Secreta|Mingau|-34/)
})
