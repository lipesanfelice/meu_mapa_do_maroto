/** Modo quadro, visitas e temas: o que se vê de fora, quem revoga e o que o banco recusa. */
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { aceitar, ate, comComodos, convite, escutar, esperar, limpar, marcar, membroDe, novaCasa, pessoa, sql, visitante, type Pessoa } from './apoio'

let ana: Pessoa, bia: Pessoa, estranho: Pessoa
let casa: string, membroAna: string, membroBia: string

const novoSegredo = () => crypto.randomUUID() + crypto.randomUUID()
const criar = (p: Pessoa, tipo: string, mais: object = {}) =>
  p.c.rpc('criar_link_de_fora', { p_casa: casa, p_tipo: tipo, p_nome: tipo === 'quadro' ? 'Tablet da cozinha' : null, p_horas: 3, ...mais })
const entrar = (c: SupabaseClient, link: string, segredo: string, nome: string | null = 'Caio') =>
  c.rpc('entrar_de_fora', { p_link: link, p_segredo: segredo, p_nome: nome, p_tinta: 'amora', p_pegada: 'tenis' })
const olhar = (c: SupabaseClient, segredo: string, versao: number | null = null) => c.rpc('ler_de_fora', { p_segredo: segredo, p_versao: versao })
const portaria = async (p: Pessoa) => (await p.c.rpc('ler_portaria', { p_casa: casa })).data
const invisivel = (p: Pessoa, membro: string, sim: boolean) => p.c.from('presencas').update({ invisivel: sim }).eq('membro_id', membro)

/** Um aparelho sem conta, já dentro. */
async function deFora(tipo: 'quadro' | 'visita', nome = 'Caio') {
  const c = visitante()
  const segredo = novoSegredo()
  const { data: link, error } = await criar(ana, tipo)
  if (error) throw error
  expect((await entrar(c, link, segredo, nome)).error).toBeNull()
  return { c, segredo, link: link as string, id: (await olhar(c, segredo)).data.eu.id as string }
}

beforeAll(async () => {
  ;[ana, bia, estranho] = await Promise.all([pessoa('ana-f'), pessoa('bia-f'), pessoa('estranho-f')])
  casa = await novaCasa(ana, 'Casa aberta')
  await novaCasa(estranho, 'Outra casa')
  expect((await aceitar(bia, await convite(ana, casa), 'Bia')).error).toBeNull()
  membroAna = (await membroDe(ana, casa)).id
  membroBia = (await membroDe(bia, casa)).id
  await marcar(ana, casa, 'em_casa', 'c1')
  await marcar(bia, casa, 'em_casa', 'c2')
})
afterAll(limpar)

describe('entrar', () => {
  test('o link do quadro serve uma vez, e repetir o mesmo pedido não quebra', async () => {
    const { c, segredo, link } = await deFora('quadro')
    expect((await entrar(c, link, segredo)).error).toBeNull()
    expect((await entrar(visitante(), link, novoSegredo())).error?.message).toBe('convite_invalido')
    expect((await portaria(bia)).quadros).toMatchObject([{ nome: 'Tablet da cozinha' }])
    await c.rpc('sair_de_fora', { p_segredo: segredo })
    expect((await portaria(bia)).quadros).toEqual([])
  })

  test('só o dono cria, com prazo; e nenhum segredo fica legível no banco', async () => {
    for (const p of [bia, estranho]) expect((await criar(p, 'visita')).error?.message).toBe('so_o_dono')
    expect((await criar(ana, 'visita', { p_horas: 169 })).error?.message).toBe('prazo_invalido')
    expect((await criar(ana, 'quadro', { p_nome: ' ' })).error?.message).toBe('texto_invalido')
    const { link, segredo, id } = await deFora('visita')
    expect(sql(`select count(*) from links_de_fora l where l::text like '%${link}%'`)).toBe('0')
    expect(sql(`select count(*) from olhares o where o::text like '%${segredo}%'`)).toBe('0')
    expect((await visitante().rpc('ver_link_de_fora', { p_segredo: link })).data).toMatchObject({ tipo: 'visita', casa: 'Casa aberta' })
    // O id aparece para a casa toda; sozinho não abre nada.
    expect((await olhar(visitante(), id)).error?.message).toBe('olhar_encerrado')
    await ana.c.rpc('encerrar_olhar', { p_id: id })
  })

  test('link inventado, vencido ou cancelado dá a mesma resposta', async () => {
    const vencido = (await criar(ana, 'visita')).data
    sql(`update links_de_fora set expira_em = now() - interval '1 second' where casa_id = '${casa}'`)
    for (const link of [vencido, 'a'.repeat(64), '', null]) {
      expect((await visitante().rpc('ver_link_de_fora', { p_segredo: link })).data).toBeNull()
      expect((await entrar(visitante(), link, novoSegredo())).error?.message).toBe('convite_invalido')
    }
    const bom = (await criar(ana, 'visita')).data
    expect((await entrar(visitante(), bom, 'curto')).error?.message).toBe('convite_invalido')
    expect((await entrar(visitante(), bom, novoSegredo(), ' ')).error?.message).toBe('texto_invalido')
  })

  test('há limite de quadros, de visitas e de links', async () => {
    const quadros = []
    for (let i = 0; i < 5; i++) quadros.push(await deFora('quadro'))
    const sexto = (await criar(ana, 'quadro')).data
    expect((await entrar(visitante(), sexto, novoSegredo())).error?.message).toBe('quadros_demais')
    sql(`delete from olhares where casa_id = '${casa}'; delete from links_de_fora where casa_id = '${casa}'`)
    const link = (await criar(ana, 'visita')).data
    for (let i = 0; i < 20; i++) expect((await entrar(visitante(), link, novoSegredo(), `V${i}`)).error).toBeNull()
    expect((await entrar(visitante(), link, novoSegredo())).error?.message).toBe('visitas_demais')
    for (let i = 0; i < 9; i++) await criar(ana, 'visita')
    expect((await criar(ana, 'visita')).error?.message).toBe('links_demais')
    sql(`delete from olhares where casa_id = '${casa}'; delete from links_de_fora where casa_id = '${casa}'`)
  })
})

describe('o que se vê de fora', () => {
  test('quem está invisível não aparece, nem com o nome, no quadro e na visita', async () => {
    const [quadro, visita] = await Promise.all([deFora('quadro'), deFora('visita')])
    await bia.c.rpc('selar_comodo', { p_casa: casa, p_comodo: 'c2', p_tipo: 'dormindo', p_minutos: 30 })
    for (const { c, segredo } of [quadro, visita]) {
      expect((await olhar(c, segredo)).data.pessoas.map((p: any) => p.nome)).toEqual(['Dono', 'Bia'])
    }
    await invisivel(bia, membroBia, true)
    for (const { c, segredo } of [quadro, visita]) {
      const { data } = await olhar(c, segredo)
      expect(data.pessoas.map((p: any) => p.nome)).toEqual(['Dono'])
      // O selo continua na porta, sem dizer de quem é.
      expect(data.selos).toMatchObject([{ comodo_id: 'c2', tipo: 'dormindo' }])
      expect(JSON.stringify(data)).not.toMatch(new RegExp(`Bia|${membroBia}|invisivel`))
    }
    await invisivel(bia, membroBia, false)
    await Promise.all([quadro, visita].map(({ id }) => ana.c.rpc('encerrar_olhar', { p_id: id })))
  })

  test('a visita não sabe quem saiu nem há quanto tempo; o quadro sabe', async () => {
    const [quadro, visita] = await Promise.all([deFora('quadro'), deFora('visita')])
    await marcar(ana, casa, 'fora')
    sql(`update presencas set visto_em = now() - interval '2 hours', comodo_em = now() - interval '2 hours' where membro_id = '${membroBia}'`)
    expect((await olhar(visita.c, visita.segredo)).data.pessoas).toEqual([])
    expect((await olhar(quadro.c, quadro.segredo)).data.pessoas).toMatchObject([{ situacao: 'fora' }, { situacao: 'em_casa', comodo_id: 'c2' }])
    // Em casa, mas o cômodo é notícia velha: a visita só ouve "em casa".
    sql(`update presencas set visto_em = now() where membro_id = '${membroBia}'`)
    expect((await olhar(visita.c, visita.segredo)).data.pessoas).toMatchObject([{ nome: 'Bia', comodo_id: null, comodo_ha: null }])
    await marcar(ana, casa, 'em_casa', 'c1')
    await marcar(bia, casa, 'em_casa', 'c2')
    await Promise.all([quadro, visita].map(({ id }) => ana.c.rpc('encerrar_olhar', { p_id: id })))
  })

  test('nem recados, nem sino, nem convites; e só os campos combinados', async () => {
    const { c, segredo, id } = await deFora('visita')
    await ana.c.rpc('mandar_coruja', { p_id: crypto.randomUUID(), p_para: membroBia, p_texto: 'segredinho' })
    await ana.c.rpc('tocar_sino', { p_id: crypto.randomUUID(), p_casa: casa, p_texto: 'a chave esta no vaso' })
    const { data } = await olhar(c, segredo)
    expect(Object.keys(data).sort()).toEqual(['animais', 'casa', 'cidade', 'eu', 'pessoas', 'planta', 'selos', 'tema', 'visitas'])
    expect(Object.keys(data.pessoas[0]).sort()).toEqual(['comodo_ha', 'comodo_id', 'id', 'nome', 'pegada', 'situacao', 'tinta', 'visto_ha'])
    expect(JSON.stringify(data)).not.toMatch(/segredinho|vaso|dono"/)
    // Nem o que é de quem mora: ler, escrever, configurar ou entrar no canal da casa.
    for (const [f, p] of [
      ['ler_correio', { p_casa: casa }], ['tocar_sino', { p_id: crypto.randomUUID(), p_casa: casa, p_texto: 'oi' }],
      ['mandar_coruja', { p_id: crypto.randomUUID(), p_para: membroAna, p_texto: 'oi' }], ['selar_comodo', { p_casa: casa, p_comodo: 'c1', p_tipo: 'reuniao', p_minutos: 30 }],
      ['marcar_presenca', { p_casa: casa, p_situacao: 'fora' }], ['mudar_tema', { p_casa: casa, p_tema: 'natal' }], ['ler_portaria', { p_casa: casa }],
      ['criar_link_de_fora', { p_casa: casa, p_tipo: 'visita' }], ['encerrar_olhar', { p_id: id }], ['ler_enfeites', { p_casa: casa }],
    ] as const) expect((await c.rpc(f, p)).error?.code, f).toBe('42501')
    expect((await escutar({ c }, casa)).situacao).toBe('CHANNEL_ERROR')
    // Uma visita também não recebe coruja: não é moradora.
    expect((await bia.c.rpc('mandar_coruja', { p_id: crypto.randomUUID(), p_para: id, p_texto: 'oi' })).error?.message).toBe('sem_acesso')
    await ana.c.rpc('encerrar_olhar', { p_id: id })
  })

  test('a planta só vem de novo quando muda', async () => {
    const { c, segredo, id } = await deFora('quadro')
    const { versao, dados } = (await olhar(c, segredo)).data.planta
    expect(dados.comodos).toHaveLength(3)
    expect((await olhar(c, segredo, versao)).data.planta).toEqual({ versao, dados: null })
    await ana.c.from('plantas').update({ dados: comComodos('outra') }).eq('casa_id', casa)
    expect((await olhar(c, segredo, versao)).data.planta.dados.segredo).toBe('outra')
    await ana.c.rpc('encerrar_olhar', { p_id: id })
  })
})

describe('visita no mapa', () => {
  test('marca só a si mesma, a casa vê, e o quadro não marca nada', async () => {
    const [visita, quadro] = await Promise.all([deFora('visita'), deFora('quadro')])
    const marcarVisita = (q: typeof visita, comodo: string | null) => q.c.rpc('marcar_visita', { p_segredo: q.segredo, p_comodo: comodo })
    expect((await marcarVisita(visita, 'c3')).error).toBeNull()
    expect((await portaria(bia)).visitas).toMatchObject([{ nome: 'Caio', tinta: 'amora', comodo_id: 'c3' }])
    expect((await olhar(quadro.c, quadro.segredo)).data.visitas).toMatchObject([{ nome: 'Caio', comodo_id: 'c3' }])
    expect((await marcarVisita(visita, 'nao-existe')).error?.message).toBe('comodo_apagado')
    expect((await marcarVisita(quadro, 'c1')).error?.message).toBe('olhar_encerrado')
    expect((await marcarVisita(visita, null)).error).toBeNull()
    expect((await olhar(quadro.c, quadro.segredo)).data.visitas).toEqual([])
    await Promise.all([quadro, visita].map(({ id }) => ana.c.rpc('encerrar_olhar', { p_id: id })))
  })
})

describe('fim do acesso', () => {
  test('a visita acaba sozinha na hora marcada', async () => {
    const { c, segredo } = await deFora('visita')
    sql(`update olhares set expira_em = now() - interval '1 second' where casa_id = '${casa}'`)
    expect((await olhar(c, segredo)).error?.message).toBe('olhar_encerrado')
    expect((await c.rpc('marcar_visita', { p_segredo: segredo, p_comodo: 'c1' })).error?.message).toBe('olhar_encerrado')
    expect((await portaria(ana)).visitas).toEqual([])
    expect(sql(`select count(*) from olhares where casa_id = '${casa}'`)).toBe('0')
  })

  test('o dono revoga, e o quadro fica sabendo na hora; ninguém mais revoga', async () => {
    const quadro = await deFora('quadro')
    const avisos: string[] = []
    const canal = quadro.c.channel(`olhar:${quadro.id}`, { config: { private: true } })
    const situacao = await new Promise((r) => canal.on('broadcast', { event: '*' }, (m) => avisos.push(JSON.stringify(m))).subscribe(r))
    expect(situacao).toBe('SUBSCRIBED')
    await marcar(bia, casa, 'em_casa', 'c3')
    expect(await ate(() => avisos.length > 0)).toBe(true)
    // Só "mudou": nem quem, nem o quê.
    expect(avisos.join()).toContain('mudou')
    expect(avisos.join()).not.toMatch(/presencas|c3|Bia/)

    // Quem anda invisível não provoca nem o aviso.
    await invisivel(bia, membroBia, true)
    await esperar(600)
    avisos.length = 0
    await marcar(bia, casa, 'em_casa', 'c1')
    await esperar(800)
    expect(avisos).toEqual([])
    await invisivel(bia, membroBia, false)

    for (const p of [bia, estranho]) expect((await p.c.rpc('encerrar_olhar', { p_id: quadro.id })).error?.message).toBe('so_o_dono')
    await esperar(300)
    avisos.length = 0
    expect((await ana.c.rpc('encerrar_olhar', { p_id: quadro.id })).error).toBeNull()
    expect(await ate(() => avisos.length > 0)).toBe(true)
    expect((await olhar(quadro.c, quadro.segredo)).error?.message).toBe('olhar_encerrado')
    await quadro.c.removeChannel(canal)
    const denovo = quadro.c.channel(`olhar:${quadro.id}`, { config: { private: true } })
    expect(await new Promise((r) => denovo.subscribe(r))).toBe('CHANNEL_ERROR')
  })

  test('cancelar o link encerra as visitas dele; remover um morador, todas', async () => {
    const [um, dois, quadro] = [await deFora('visita', 'Um'), await deFora('visita', 'Dois'), await deFora('quadro')]
    const { links } = await portaria(ana)
    expect((await portaria(bia)).links).toEqual([])
    expect((await bia.c.rpc('cancelar_link_de_fora', { p_id: links[0].id })).error?.message).toBe('so_o_dono')
    const doUm = sql(`select link_id from olhares where id = '${um.id}'`)
    await ana.c.rpc('cancelar_link_de_fora', { p_id: doUm })
    expect((await olhar(um.c, um.segredo)).error?.message).toBe('olhar_encerrado')
    expect((await olhar(dois.c, dois.segredo)).error).toBeNull()

    const eva = await pessoa('eva-f')
    await aceitar(eva, await convite(ana, casa), 'Eva')
    // Sair por conta própria não mexe nas visitas dos outros.
    await eva.c.from('membros').delete().eq('user_id', eva.id)
    expect((await olhar(dois.c, dois.segredo)).error).toBeNull()
    await aceitar(eva, await convite(ana, casa), 'Eva')
    await ana.c.from('membros').delete().eq('casa_id', casa).eq('user_id', eva.id)
    expect((await olhar(dois.c, dois.segredo)).error?.message).toBe('olhar_encerrado')
    expect((await olhar(quadro.c, quadro.segredo)).error).toBeNull()
    await ana.c.rpc('encerrar_olhar', { p_id: quadro.id })
  })

  test('se o dono sai, os quadros dele caem; se a casa acaba, também', async () => {
    const [fabio, gil] = await Promise.all([pessoa('fabio-f'), pessoa('gil-f')])
    const id = await novaCasa(fabio, 'Passageira')
    await aceitar(gil, await convite(fabio, id))
    const pendurar = async (p: Pessoa) => {
      const [c, segredo] = [visitante(), novoSegredo()]
      const { data } = await p.c.rpc('criar_link_de_fora', { p_casa: id, p_tipo: 'quadro', p_nome: 'Sala' })
      expect((await entrar(c, data, segredo)).error).toBeNull()
      return { c, segredo }
    }
    const doFabio = await pendurar(fabio)
    await fabio.c.from('membros').delete().eq('user_id', fabio.id)
    expect((await olhar(doFabio.c, doFabio.segredo)).error?.message).toBe('olhar_encerrado')
    const doGil = await pendurar(gil)
    expect((await gil.c.from('membros').delete().eq('user_id', gil.id)).error).toBeNull()
    expect((await olhar(doGil.c, doGil.segredo)).error?.message).toBe('olhar_encerrado')
  })
})

test('o tema é da casa, e só o dono escolhe', async () => {
  const tema = (p: Pessoa, t: string | null) => p.c.rpc('mudar_tema', { p_casa: casa, p_tema: t })
  expect((await portaria(bia)).tema).toBeNull()
  expect((await tema(bia, 'natal')).error?.message).toBe('so_o_dono')
  expect((await tema(ana, 'natal')).error).toBeNull()
  expect((await portaria(bia)).tema).toBe('natal')
  expect((await tema(ana, 'pascoa')).error?.code).toBe('23514')
  await tema(ana, null)
  expect((await portaria(bia)).tema).toBeNull()
  expect((await estranho.c.rpc('ler_portaria', { p_casa: casa })).error?.message).toBe('sem_acesso')
})
