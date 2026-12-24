/**
 * Prova, contra um Supabase de verdade, que quem é de outra casa não lê nada.
 * Precisa de Docker e de `npx supabase start`. Rode com `npm run test:banco`.
 */
import { execFileSync } from 'node:child_process'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

const ambiente = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
) as { API_URL: string; PUBLISHABLE_KEY: string }

/** Executa SQL como administrador, por fora das políticas. Só para preparar e conferir. */
const sql = (texto: string) =>
  execFileSync('docker', ['exec', '-i', 'supabase_db_meu_mapa_do_maroto', 'psql', '-U', 'postgres', '-At', '-v', 'ON_ERROR_STOP=1'], {
    input: texto,
    encoding: 'utf8',
  }).trim()

const rodada = crypto.randomUUID().slice(0, 8)
const clientes: SupabaseClient[] = []

function visitante() {
  const c = createClient(ambiente.API_URL, ambiente.PUBLISHABLE_KEY, { auth: { persistSession: false } })
  clientes.push(c)
  return c
}

async function pessoa(nome: string) {
  const c = visitante()
  const { data, error } = await c.auth.signUp({ email: `${nome}-${rodada}@teste.local`, password: 'senha-de-teste' })
  if (error) throw error
  return { c, id: data.user!.id }
}

type Pessoa = Awaited<ReturnType<typeof pessoa>>

async function novaCasa(p: Pessoa, nome: string, planta: object = { segredo: nome }) {
  const id = crypto.randomUUID()
  const { error } = await p.c.rpc('criar_casa', {
    p_id: id, p_nome: nome, p_planta: planta, p_morador: 'Dono', p_tinta: 'anil', p_pegada: 'bota',
  })
  if (error) throw error
  return id
}

async function convite(p: Pessoa, casa: string, horas = 24) {
  const { data, error } = await p.c.rpc('criar_convite', { p_casa: casa, p_horas: horas })
  if (error) throw error
  return data as string
}

const aceitar = (p: Pessoa, segredo: string, nome = 'Morador') =>
  p.c.rpc('aceitar_convite', { p_segredo: segredo, p_nome: nome, p_tinta: 'lacre', p_pegada: 'pata' })

const membroDe = async (p: Pessoa, casa: string, user = p.id) =>
  (await p.c.from('membros').select('*').eq('casa_id', casa).eq('user_id', user).maybeSingle()).data

/** Entra no canal da casa e diz se o servidor deixou. */
function escutar(p: { c: SupabaseClient }, casa: string, recebidos: string[] = [], privado = true) {
  return new Promise<{ situacao: string; canal: ReturnType<SupabaseClient['channel']> }>((resolve) => {
    const canal = p.c.channel(`casa:${casa}`, { config: { private: privado } })
    canal
      .on('broadcast', { event: '*' }, (m) => recebidos.push(JSON.stringify(m)))
      .subscribe((situacao) => resolve({ situacao, canal }))
  })
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function ate(condicao: () => boolean, ms = 6000) {
  for (const fim = Date.now() + ms; Date.now() < fim && !condicao(); ) await esperar(50)
  return condicao()
}

let ana: Pessoa, bia: Pessoa, estranho: Pessoa
let casa: string, outraCasa: string, membroAna: string, membroBia: string

beforeAll(async () => {
  ;[ana, bia, estranho] = await Promise.all([pessoa('ana'), pessoa('bia'), pessoa('estranho')])
  ;[casa, outraCasa] = await Promise.all([novaCasa(ana, 'Casa da Ana'), novaCasa(estranho, 'Outra casa')])
  expect((await aceitar(bia, await convite(ana, casa), 'Bia')).error).toBeNull()
  membroAna = (await membroDe(ana, casa)).id
  membroBia = (await membroDe(bia, casa)).id
  await ana.c.from('presencas').update({ situacao: 'em_casa', comodo_id: 'c1' }).eq('membro_id', membroAna)
})

afterAll(async () => {
  await Promise.all(clientes.map((c) => c.removeAllChannels()))
  sql(`delete from auth.users where email like '%-${rodada}@teste.local'`)
})

describe('quem é de outra casa', () => {
  test('não lê nada, em nenhuma tabela', async () => {
    // Antes, a prova de que há o que ler: quem é da casa vê tudo.
    expect((await bia.c.from('plantas').select('*').eq('casa_id', casa)).data).toHaveLength(1)
    expect((await bia.c.from('membros').select('*').eq('casa_id', casa)).data).toHaveLength(2)
    expect((await bia.c.from('presencas').select('*').eq('membro_id', membroAna)).data).toHaveLength(1)

    for (const [tabela, coluna, valor] of [
      ['casas', 'id', casa],
      ['plantas', 'casa_id', casa],
      ['membros', 'casa_id', casa],
      ['presencas', 'membro_id', membroAna],
    ] as const) {
      const alvo = await estranho.c.from(tabela).select('*').eq(coluna, valor)
      expect(alvo.error, tabela).toBeNull()
      expect(alvo.data, tabela).toEqual([])
      const tudo = await estranho.c.from(tabela).select('*')
      expect(JSON.stringify(tudo.data), tabela).not.toMatch(new RegExp(`${casa}|${membroAna}|${membroBia}|Casa da Ana`))
    }
    await convite(ana, casa)
    expect((await estranho.c.from('convites').select('id, casa_id, criado_em, expira_em')).data).toEqual([])
  })

  test('não lê por junção, contagem nem ordenação', async () => {
    const junto = await estranho.c.from('casas').select('*, membros(*, presencas(*)), plantas(*)')
    expect(junto.data).toHaveLength(1)
    expect(JSON.stringify(junto.data)).not.toContain(casa)
    const { count } = await estranho.c.from('membros').select('*', { count: 'exact', head: true }).eq('casa_id', casa)
    expect(count).toBe(0)
  })

  test('não escreve nada', async () => {
    const e = estranho.c
    expect((await e.from('plantas').update({ dados: {} }).eq('casa_id', casa).select()).data).toEqual([])
    expect((await e.from('membros').update({ nome: 'X' }).eq('id', membroAna).select()).data).toEqual([])
    expect((await e.from('presencas').update({ situacao: 'fora' }).eq('membro_id', membroAna).select()).data).toEqual([])
    expect((await e.from('membros').delete().eq('casa_id', casa).select()).data).toEqual([])
    const entrar = { casa_id: casa, user_id: estranho.id, papel: 'dono', nome: 'X', tinta: 'anil', pegada: 'pe' }
    expect((await e.from('membros').insert(entrar)).error?.code).toBe('42501')
    expect((await e.from('casas').insert({ nome: 'X' })).error?.code).toBe('42501')
    expect((await e.from('casas').delete().eq('id', casa)).error?.code).toBe('42501')
    // Nem mudando a própria linha para apontar para a casa dos outros.
    expect((await e.from('membros').update({ casa_id: casa }).eq('user_id', estranho.id)).error?.code).toBe('42501')
    expect((await e.rpc('criar_convite', { p_casa: casa, p_horas: 1 })).error?.message).toBe('so_o_dono')
    // Pedir para criar uma casa com o id de outra não toma a casa.
    expect((await e.rpc('criar_casa', {
      p_id: casa, p_nome: 'X', p_planta: {}, p_morador: 'X', p_tinta: 'anil', p_pegada: 'pe',
    })).error?.code).toBe('23505')
    expect((await ana.c.from('plantas').select('dados').eq('casa_id', casa).single()).data).toEqual({ dados: { segredo: 'Casa da Ana' } })
    expect((await ana.c.from('membros').select('id').eq('casa_id', casa)).data).toHaveLength(2)
  })

  test('um canal público com o mesmo nome não recebe os avisos da casa', async () => {
    const intruso = visitante()
    const recebidos: string[] = []
    const daBia: string[] = []
    await Promise.all([escutar({ c: intruso }, casa, recebidos, false), escutar(bia, casa, daBia)])
    await ana.c.from('membros').update({ nome: 'Ana' }).eq('id', membroAna)
    expect(await ate(() => daBia.length > 0)).toBe(true)
    await esperar(500)
    expect(recebidos).toEqual([])
    await bia.c.removeAllChannels()
  })

  test('não escuta o canal da casa nem fala nele', async () => {
    const daBia: string[] = []
    const doEstranho: string[] = []
    const [dentro, fora, proprio] = await Promise.all([
      escutar(bia, casa, daBia), escutar(estranho, casa, doEstranho), escutar(estranho, outraCasa),
    ])
    expect(dentro.situacao).toBe('SUBSCRIBED')
    expect(proprio.situacao).toBe('SUBSCRIBED')
    expect(fora.situacao).toBe('CHANNEL_ERROR')

    await ana.c.from('plantas').update({ dados: { segredo: 'nova parede' } }).eq('casa_id', casa)
    expect(await ate(() => daBia.length > 0)).toBe(true)
    // O aviso diz só que mudou, sem o conteúdo.
    expect(daBia[0]).toContain('planta')
    expect(daBia[0]).not.toContain('nova parede')

    daBia.length = 0
    await fora.canal.httpSend('planta', { falso: true }).catch(() => {})
    await dentro.canal.send({ type: 'broadcast', event: 'planta', payload: { falso: true } })
    await ana.c.from('membros').update({ nome: 'Ana' }).eq('id', membroAna)
    expect(await ate(() => daBia.length > 0)).toBe(true)
    await esperar(500)
    expect(daBia.join()).not.toContain('falso')
    expect(doEstranho).toEqual([])
  })
})

test('sem login, nada abre', async () => {
  const v = visitante()
  for (const tabela of ['casas', 'plantas', 'membros', 'presencas', 'convites']) {
    expect((await v.from(tabela).select('*')).error?.code, tabela).toBe('42501')
  }
  expect((await v.rpc('ver_convite', { p_segredo: await convite(ana, casa) })).error?.code).toBe('42501')
  expect((await escutar({ c: v }, casa)).situacao).toBe('CHANNEL_ERROR')
})

describe('convites', () => {
  test('mostra a casa, deixa entrar, e entrar de novo não duplica', async () => {
    const caio = await pessoa('caio')
    const segredo = await convite(ana, casa)
    expect((await caio.c.rpc('ver_convite', { p_segredo: segredo })).data).toMatchObject([{ casa_nome: 'Casa da Ana', ja_moro: false }])
    await Promise.all([aceitar(caio, segredo), aceitar(caio, segredo)])
    expect((await caio.c.from('membros').select('id').eq('user_id', caio.id)).data).toHaveLength(1)
    expect((await membroDe(caio, casa)).papel).toBe('morador')
    await caio.c.from('membros').delete().eq('user_id', caio.id)
  })

  test('vencido, cancelado ou inventado não abre a casa', async () => {
    const dani = await pessoa('dani')
    const vencido = await convite(ana, casa, 1)
    sql(`update public.convites set expira_em = now() - interval '1 second' where casa_id = '${casa}'`)
    const cancelado = await convite(ana, casa)
    await ana.c.from('convites').delete().eq('casa_id', casa)
    for (const segredo of [vencido, cancelado, 'a'.repeat(64), '']) {
      expect((await dani.c.rpc('ver_convite', { p_segredo: segredo })).data).toEqual([])
      expect((await aceitar(dani, segredo)).error?.message).toBe('convite_invalido')
    }
    expect((await dani.c.from('casas').select('*')).data).toEqual([])
  })

  test('só o dono convida, com prazo de até 7 dias, e o segredo não fica no banco', async () => {
    expect((await bia.c.rpc('criar_convite', { p_casa: casa, p_horas: 1 })).error?.message).toBe('so_o_dono')
    expect((await ana.c.rpc('criar_convite', { p_casa: casa, p_horas: 9999 })).error?.message).toBe('prazo_invalido')
    const segredo = await convite(ana, casa)
    expect(sql(`select count(*) from public.convites c where c::text like '%${segredo}%'`)).toBe('0')
    expect((await ana.c.from('convites').select('resumo')).error?.code).toBe('42501')
    expect((await bia.c.from('convites').select('id')).data).toEqual([])
  })
})

describe('dentro da casa', () => {
  test('só o dono desenha, e ninguém mexe no perfil ou na presença do outro', async () => {
    expect((await bia.c.from('plantas').update({ dados: {} }).eq('casa_id', casa).select()).data).toEqual([])
    expect((await bia.c.from('membros').update({ nome: 'X' }).eq('id', membroAna).select()).data).toEqual([])
    expect((await ana.c.from('presencas').update({ situacao: 'fora' }).eq('membro_id', membroBia).select()).data).toEqual([])
    expect((await bia.c.from('membros').update({ papel: 'dono' }).eq('id', membroBia)).error?.code).toBe('42501')
    expect((await bia.c.from('membros').delete().eq('id', membroAna).select()).data).toEqual([])
    expect((await bia.c.from('membros').update({ nome: 'Bia', tinta: 'amora', pegada: 'ave' }).eq('id', membroBia).select()).data).toHaveLength(1)
  })

  test('invisível some para os outros, inclusive para o dono, e sem avisar onde anda', async () => {
    const minha = () => bia.c.from('presencas').select('*').eq('membro_id', membroBia).single()
    const vista = async () => (await ana.c.from('presencas').select('*').eq('membro_id', membroBia)).data
    const mudar = (m: object) => bia.c.from('presencas').update(m).eq('membro_id', membroBia)
    await mudar({ situacao: 'em_casa', comodo_id: 'c2' })
    expect(await vista()).toHaveLength(1)

    await mudar({ invisivel: true })
    expect(await vista()).toEqual([])
    expect((await minha()).data).toMatchObject({ comodo_id: 'c2', invisivel: true })

    const avisos: string[] = []
    const { situacao } = await escutar(ana, casa, avisos)
    expect(situacao).toBe('SUBSCRIBED')
    await mudar({ comodo_id: 'c3' })
    await esperar(1000)
    expect(avisos).toEqual([])

    await mudar({ invisivel: false })
    expect(await ate(() => avisos.length > 0)).toBe(true)
    expect(await vista()).toMatchObject([{ comodo_id: 'c3' }])
  })

  test('quem sai perde o acesso na hora, e quem é removido não volta pelo link antigo', async () => {
    const eva = await pessoa('eva')
    const segredo = await convite(ana, casa)
    await aceitar(eva, segredo)
    expect((await eva.c.from('plantas').select('*')).data).toHaveLength(1)
    await eva.c.from('membros').delete().eq('user_id', eva.id)
    expect((await eva.c.from('plantas').select('*')).data).toEqual([])
    expect((await eva.c.from('membros').select('*')).data).toEqual([])

    await aceitar(eva, segredo)
    await ana.c.from('membros').delete().eq('casa_id', casa).eq('user_id', eva.id)
    expect((await eva.c.from('casas').select('*')).data).toEqual([])
    expect((await aceitar(eva, segredo)).error?.message).toBe('convite_invalido')
  })

  test('se o dono sai, a casa passa a quem mora há mais tempo; vazia, ela some', async () => {
    const [fabio, gil] = await Promise.all([pessoa('fabio'), pessoa('gil')])
    const id = await novaCasa(fabio, 'Passageira')
    await aceitar(gil, await convite(fabio, id))
    await fabio.c.from('membros').delete().eq('user_id', fabio.id)
    expect((await membroDe(gil, id)).papel).toBe('dono')
    await gil.c.from('membros').delete().eq('user_id', gil.id)
    expect(sql(`select (select count(*) from public.casas where id = '${id}') + (select count(*) from public.plantas where casa_id = '${id}')`)).toBe('0')
  })

  test('conta apagada leva o perfil e a presença, e a casa ganha outro dono', async () => {
    const [hugo, iris] = await Promise.all([pessoa('hugo'), pessoa('iris')])
    const id = await novaCasa(hugo, 'Herdada')
    await aceitar(iris, await convite(hugo, id))
    sql(`delete from auth.users where id = '${hugo.id}'`)
    expect((await iris.c.from('membros').select('papel').eq('casa_id', id)).data).toEqual([{ papel: 'dono' }])
  })
})

/** Vale também para tabelas criadas depois: esquecer o RLS em uma quebra este teste. */
test('toda tabela pública tem RLS, e o visitante sem login não tem permissão em nenhuma', () => {
  expect(sql(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity`)).toBe('')
  expect(sql(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm')
    and has_any_column_privilege('anon', oid, 'select, insert, update')`)).toBe('')
  expect(sql(`select proname from pg_proc where pronamespace in ('public'::regnamespace, 'privado'::regnamespace) and has_function_privilege('anon', oid, 'execute')`)).toBe('')
})
