/** Corujas, sino, selos e notificações: quem vê o quê, e quantas vezes. Contra um Supabase de verdade. */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import { atender } from '../functions/avisar/index'
import { aceitar, ambiente, ate, convite, escutar, esperar, limpar, membroDe, novaCasa, pessoa, sql, visitante, type Pessoa } from './apoio'

let ana: Pessoa, bia: Pessoa, caio: Pessoa, estranho: Pessoa
let casa: string, mAna: string, mBia: string, mCaio: string

beforeAll(async () => {
  ;[ana, bia, caio, estranho] = await Promise.all(['ana', 'bia', 'caio', 'estranho'].map(pessoa)) as [Pessoa, Pessoa, Pessoa, Pessoa]
  casa = await novaCasa(ana, 'Casa da Ana')
  await novaCasa(estranho, 'Outra casa')
  const segredo = await convite(ana, casa)
  await aceitar(bia, segredo, 'Bia')
  await aceitar(caio, segredo, 'Caio')
  ;[mAna, mBia, mCaio] = (await Promise.all([ana, bia, caio].map(async (p) => (await membroDe(p, casa)).id))) as [string, string, string]
})
afterAll(limpar)
beforeEach(async () => {
  sql(`delete from public.recados where casa_id='${casa}'; delete from public.avisos where casa_id='${casa}'; delete from public.selos where casa_id='${casa}'`)
  await invisivel(bia, mBia, false)
})

const invisivel = (p: Pessoa, membro: string, sim: boolean) => p.c.from('presencas').update({ invisivel: sim }).eq('membro_id', membro)
const coruja = async (de: Pessoa, para: string, texto: string, id: string = crypto.randomUUID()) =>
  ({ id, erro: (await de.c.rpc('mandar_coruja', { p_id: id, p_para: para, p_texto: texto })).error?.message })
const sino = async (p: Pessoa, texto: string, id: string = crypto.randomUUID()) =>
  ({ id, erro: (await p.c.rpc('tocar_sino', { p_id: id, p_casa: casa, p_texto: texto })).error?.message })
const selar = async (p: Pessoa, comodo = 'c1', tipo = 'dormindo', minutos = 60) =>
  (await p.c.rpc('selar_comodo', { p_casa: casa, p_comodo: comodo, p_tipo: tipo, p_minutos: minutos })).error?.message
const ler = async (p: Pessoa) => (await p.c.rpc('ler_correio', { p_casa: casa })).data
const abrir = async (p: Pessoa, id: string) => (await p.c.rpc('abrir_coruja', { p_id: id })).error?.message
/** Finge que tudo aconteceu há mais tempo, para passar do limite de envios. */
const envelhecer = (intervalo: string) =>
  sql(`update public.recados set enviado_em=enviado_em-interval '${intervalo}' where casa_id='${casa}'; update public.avisos set tocado_em=tocado_em-interval '${intervalo}' where casa_id='${casa}'`)

describe('coruja', () => {
  test('só quem manda e quem recebe leem: nem o dono da casa, nem outra casa', async () => {
    const { id, erro } = await coruja(bia, mCaio, '  Surpresa para a Ana  ')
    expect(erro).toBeUndefined()
    expect((await ler(caio)).recados).toMatchObject([{ id, de: mBia, para: mCaio, texto: 'Surpresa para a Ana', aberto: false, entregue_ha: null }])
    expect((await ler(ana)).recados).toEqual([])
    expect((await estranho.c.rpc('ler_correio', { p_casa: casa })).error?.message).toBe('sem_acesso')
    expect(await abrir(ana, id)).toBe('coruja_perdida')
    // Quem mandou não pode dar a própria carta por lida.
    expect(await abrir(bia, id)).toBe('coruja_perdida')
    for (const p of [ana, bia, caio, estranho]) {
      for (const tabela of ['recados', 'avisos', 'selos', 'aparelhos', 'chaves_de_aviso']) {
        expect((await p.c.from(tabela).select('*')).error?.code, tabela).toBe('42501')
      }
    }
  })

  test('avisa a entrega e a leitura a quem mandou', async () => {
    const { id } = await coruja(ana, mBia, 'Oi')
    expect((await ler(ana)).recados[0]).toMatchObject({ entregue_ha: null, lido_ha: null })
    await ler(bia)
    expect((await ler(ana)).recados[0]).toMatchObject({ entregue_ha: 0, lido_ha: null })
    await abrir(bia, id)
    const [r] = (await ler(ana)).recados
    expect(r.lido_ha).toBeLessThan(5)
    // Para quem mandou, "aberto" não diz nada além disso.
    expect(r.aberto).toBe(false)
  })

  test('quem está invisível lê sem que ninguém saiba, e ao voltar só conta a hora da volta', async () => {
    await invisivel(bia, mBia, true)
    const { id, erro } = await coruja(ana, mBia, 'Cadê você?')
    expect(erro).toBeUndefined()
    const avisos: string[] = []
    const { canal } = await escutarCorreio(ana, mAna, avisos)
    expect((await ler(bia)).recados).toHaveLength(1)
    await abrir(bia, id)
    expect((await ler(bia)).recados[0].aberto).toBe(true)
    await bia.c.rpc('ler_correio', { p_casa: casa })
    expect((await ler(ana)).recados[0]).toMatchObject({ entregue_ha: null, lido_ha: null, aberto: false })
    await esperar(600)
    expect(avisos).toEqual([])

    envelhecer('1 hour')
    await invisivel(bia, mBia, false)
    await ler(bia)
    expect((await ler(ana)).recados[0].lido_ha).toBeLessThan(5)
    await ana.c.removeChannel(canal)
  })

  test('limita os envios, e repetir o mesmo pedido não manda duas', async () => {
    const { id } = await coruja(ana, mBia, 'um')
    expect((await coruja(ana, mBia, 'um', id)).erro).toBeUndefined()
    expect((await ler(bia)).recados).toHaveLength(1)
    expect((await coruja(ana, mBia, ' UM ')).erro).toBe('recado_repetido')
    const juntas = await Promise.all(['b', 'c', 'd', 'e', 'f', 'g', 'h'].map((t) => coruja(ana, mBia, t)))
    expect(juntas.filter((r) => r.erro === 'coruja_cansada')).toHaveLength(3)
    // O limite é de quem manda: o Caio ainda pode.
    expect((await coruja(caio, mBia, 'oi')).erro).toBeUndefined()
    envelhecer('2 minutes')
    expect((await coruja(ana, mBia, 'um')).erro).toBeUndefined()
  })

  test('recusa texto vazio ou comprido, para si, e para quem é de outra casa', async () => {
    expect((await coruja(ana, mBia, '   ')).erro).toBe('texto_invalido')
    expect((await coruja(ana, mBia, 'a'.repeat(141))).erro).toBe('texto_invalido')
    expect((await coruja(ana, mAna, 'eu')).erro).toBe('coruja_para_si')
    expect((await coruja(estranho, mAna, 'oi')).erro).toBe('sem_acesso')
  })

  test('some do banco depois de 7 dias', async () => {
    await coruja(ana, mBia, 'velha')
    envelhecer('7 days 1 minute')
    expect((await ler(ana)).recados).toEqual([])
    expect(sql(`select count(*) from public.recados where casa_id='${casa}'`)).toBe('0')
  })
})

/** O canal particular de cada pessoa. */
function escutarCorreio(p: Pessoa, membro: string, avisos: string[]) {
  return new Promise<{ situacao: string; canal: ReturnType<Pessoa['c']['channel']> }>((resolve) => {
    const canal = p.c.channel(`membro:${membro}`, { config: { private: true } })
    canal.on('broadcast', { event: '*' }, (m) => avisos.push(JSON.stringify(m))).subscribe((situacao) => resolve({ situacao, canal }))
  })
}

test('uma coruja só avisa quem recebe: a casa não fica sabendo que alguém escreveu', async () => {
  const daBia: string[] = [], daCasa: string[] = []
  const minha = await escutarCorreio(bia, mBia, daBia)
  expect(minha.situacao).toBe('SUBSCRIBED')
  expect((await escutarCorreio(caio, mBia, [])).situacao).toBe('CHANNEL_ERROR')
  expect((await escutarCorreio(estranho, mBia, [])).situacao).toBe('CHANNEL_ERROR')
  await escutar(caio, casa, daCasa)
  let i = 0
  expect(await ate(() => {
    if (i++ % 20 === 0) void coruja(ana, mBia, `Segredo ${i}`)
    return daBia.length > 0
  })).toBe(true)
  expect(daBia.join()).not.toContain('Segredo')
  await esperar(500)
  expect(daCasa).toEqual([])
  await Promise.all([bia, caio, estranho].map((p) => p.c.removeAllChannels()))
})

describe('sino', () => {
  test('todos da casa ouvem, com o nome de quem tocou', async () => {
    const { id } = await sino(bia, 'O jantar está na mesa')
    for (const p of [ana, bia, caio]) expect((await ler(p)).avisos).toMatchObject([{ id, de: mBia, texto: 'O jantar está na mesa' }])
    expect((await sino(estranho, 'oi')).erro).toBe('sem_acesso')
  })

  test('tocado por quem está invisível, nunca mostra o nome, nem depois que a pessoa volta', async () => {
    await invisivel(bia, mBia, true)
    await sino(bia, 'Cheguei')
    expect((await ler(ana)).avisos).toMatchObject([{ de: null, texto: 'Cheguei' }])
    expect((await ler(bia)).avisos[0].de).toBe(mBia)
    await invisivel(bia, mBia, false)
    expect((await ler(ana)).avisos[0].de).toBeNull()
  })

  test('quem fica invisível depois também some do que já tocou e selou', async () => {
    await sino(bia, 'Oi, casa')
    await selar(bia, 'c2')
    const antes = await ler(ana)
    expect([antes.avisos[0].de, antes.selos[0].de]).toEqual([mBia, mBia])
    await invisivel(bia, mBia, true)
    const depois = await ler(ana)
    expect([depois.avisos[0].de, depois.selos[0].de]).toEqual([null, null])
    expect(JSON.stringify(depois)).not.toContain(mBia)
  })

  test('limita os toques: um por minuto, 10 por hora, e nada repetido por 5 minutos', async () => {
    expect((await sino(ana, 'Jantar')).erro).toBeUndefined()
    expect((await sino(ana, 'Café')).erro).toBe('sino_cansado')
    expect((await sino(bia, 'jantar ')).erro).toBe('aviso_repetido')
    envelhecer('2 minutes')
    expect((await sino(ana, 'Jantar')).erro).toBe('aviso_repetido')
    for (let i = 0; i < 9; i++) {
      expect((await sino(ana, `aviso ${i}`)).erro).toBeUndefined()
      envelhecer('61 seconds')
    }
    expect((await sino(ana, 'mais um')).erro).toBe('sino_cansado')
    expect((await sino(ana, 'a'.repeat(81))).erro).toBe('texto_invalido')
    const juntos = await Promise.all([sino(bia, 'mesmo'), sino(caio, 'mesmo')])
    expect(juntos.filter((r) => r.erro)).toHaveLength(1)
  })
})

describe('selo', () => {
  test('aparece com o prazo e some sozinho', async () => {
    expect(await selar(bia, 'c1', 'reuniao', 30)).toBeUndefined()
    expect((await ler(ana)).selos).toMatchObject([{ comodo_id: 'c1', tipo: 'reuniao', de: mBia }])
    expect((await ler(ana)).selos[0].resta).toBeGreaterThan(1790)
    sql(`update public.selos set expira_em = now() where casa_id='${casa}'`)
    expect((await ler(ana)).selos).toEqual([])
  })

  test('só quem pôs ou o dono troca e tira; vencido, qualquer um', async () => {
    const tirar = async (p: Pessoa) => (await p.c.rpc('tirar_selo', { p_casa: casa, p_comodo: 'c1' })).error?.message
    await selar(bia)
    expect(await selar(caio)).toBe('comodo_selado')
    expect(await tirar(caio)).toBe('comodo_selado')
    expect(await tirar(estranho)).toBe('sem_acesso')
    expect(await tirar(bia)).toBeUndefined()
    await selar(bia)
    expect(await tirar(ana)).toBeUndefined()
    await selar(bia)
    sql(`update public.selos set expira_em = now() where casa_id='${casa}'`)
    expect(await selar(caio, 'c1', 'nao_perturbe')).toBeUndefined()
  })

  test('confere o cômodo, o tipo e o prazo', async () => {
    expect(await selar(ana, 'nao-existe')).toBe('comodo_apagado')
    expect(await selar(ana, 'c1', 'festa')).toBe('selo_invalido')
    expect(await selar(ana, 'c1', 'dormindo', 1)).toBe('prazo_invalido')
    expect(await selar(ana, 'c1', 'dormindo', 9999)).toBe('prazo_invalido')
    expect(await selar(estranho)).toBe('sem_acesso')
  })
})

describe('notificações', () => {
  const chave = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'
  const endereco = (nome: string) => `https://fcm.googleapis.com/fcm/send/${nome}-${casa}`
  const ligar = async (p: Pessoa, nome: string, mais: object = {}) =>
    (await p.c.rpc('ligar_aparelho', { p_endereco: endereco(nome), p_chave: chave, p_segredo: 'BTBZMqHH6r4Tts7J_aSIgg', p_coruja: true, p_sino: true, ...mais })).error

  /** A função de verdade, contra o banco de verdade; só o serviço de push é de mentira. */
  async function avisar(p: Pessoa | null, corpo: object, secreta = ambiente.SECRET_KEY) {
    const saiu: string[] = []
    const buscar = (async (url: string, init?: RequestInit) => {
      if (url.startsWith(ambiente.API_URL)) return fetch(url, init)
      saiu.push(url)
      return new Response(null, { status: url.includes('sumiu') ? 410 : 201 })
    }) as typeof fetch
    const token = p ? (await p.c.auth.getSession()).data.session!.access_token : 'nada'
    const r = await atender(
      new Request('https://x/avisar', { method: 'POST', body: JSON.stringify(corpo), headers: { Authorization: `Bearer ${token}` } }),
      { url: ambiente.API_URL, secreta, buscar },
    )
    return { status: r.status, corpo: await r.json(), saiu: saiu.map((u) => u.split('/').at(-1)!.replace(`-${casa}`, '')).sort() }
  }

  beforeEach(() => sql(`delete from public.aparelhos where endereco like '%${casa}'`))

  test('a coruja vai só para quem recebe, uma vez, e só a pedido de quem mandou', async () => {
    await Promise.all([ligar(bia, 'bia'), ligar(bia, 'bia-tablet'), ligar(caio, 'caio'), ligar(ana, 'ana')])
    const { id } = await coruja(ana, mBia, 'Oi')
    expect((await avisar(null, { id })).status).toBe(401)
    expect((await avisar(caio, { id })).saiu).toEqual([])
    const r = await avisar(ana, { id })
    expect(r.corpo).toEqual({ enviados: 1 })
    expect(r.saiu).toEqual(['bia', 'bia-tablet'])
    expect((await avisar(ana, { id })).saiu).toEqual([])
  })

  test('a chave secreta antiga também funciona', async () => {
    await ligar(bia, 'bia')
    const { id } = await coruja(ana, mBia, 'Antiga')
    expect((await avisar(ana, { id }, ambiente.SERVICE_ROLE_KEY)).saiu).toEqual(['bia'])
  })

  test('o sino vai para todos menos quem tocou, e respeita silêncio e escolhas', async () => {
    await Promise.all([
      ligar(ana, 'ana'), ligar(bia, 'bia'), ligar(bia, 'bia-mudo', { p_silencio: 3600 }), ligar(caio, 'caio-sem-sino', { p_sino: false }),
      ligar(caio, 'sumiu'), ligar(estranho, 'estranho'),
    ])
    const { id } = await sino(ana, 'Jantar')
    expect((await avisar(ana, { id })).saiu).toEqual(['bia', 'sumiu'])
    // O navegador disse que "sumiu" não existe mais.
    expect(sql(`select count(*) from public.aparelhos where endereco = '${endereco('sumiu')}'`)).toBe('0')
  })

  test('confirma a entrega com o app fechado, menos a de quem está invisível', async () => {
    const recibo = (id: string) => sql(`select recibo from public.recados where id='${id}'`)
    const { id } = await coruja(ana, mBia, 'Chegou?')
    expect((await avisar(null, { recibo: recibo(id) })).status).toBe(200)
    expect((await ler(ana)).recados[0].entregue_ha).toBe(0)
    await invisivel(bia, mBia, true)
    const outra = await coruja(ana, mBia, 'E agora?')
    await avisar(null, { recibo: recibo(outra.id) })
    expect((await ler(ana)).recados.find((r: { id: string }) => r.id === outra.id).entregue_ha).toBeNull()
  })

  test('o aparelho é de uma conta por vez, e ninguém desliga o do outro', async () => {
    await ligar(ana, 'dividido')
    await caio.c.rpc('desligar_aparelho', { p_endereco: endereco('dividido') })
    await ligar(bia, 'dividido')
    expect(sql(`select string_agg(user_id::text, ',') from public.aparelhos where endereco='${endereco('dividido')}'`)).toBe(bia.id)
    await bia.c.rpc('desligar_aparelho', { p_endereco: endereco('dividido') })
    expect(sql(`select count(*) from public.aparelhos where endereco='${endereco('dividido')}'`)).toBe('0')
  })

  test('recusa endereços que não são de navegadores', async () => {
    for (const p_endereco of ['http://fcm.googleapis.com/x', 'https://exemplo.com/x', 'https://fcm.googleapis.com.exemplo.com/x', 'https://exemplo.com/google.com/']) {
      expect((await ligar(ana, 'x', { p_endereco }))?.code).toBe('23514')
    }
  })

  test('o que é do servidor não abre para ninguém do app', async () => {
    for (const p of [ana, { c: visitante() }]) {
      expect((await p.c.rpc('pegar_envios', { p_autor: ana.id, p_id: crypto.randomUUID() })).error?.code).toBe('42501')
      expect((await p.c.rpc('confirmar_entrega', { p_recibo: crypto.randomUUID() })).error?.code).toBe('42501')
      expect((await p.c.rpc('esquecer_aparelho', { p_endereco: 'x' })).error?.code).toBe('42501')
    }
  })
})
