/** O que os testes contra o Supabase local têm em comum. */
import { execFileSync } from 'node:child_process'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const ambiente = JSON.parse(
  execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
) as { API_URL: string; PUBLISHABLE_KEY: string; SECRET_KEY: string; SERVICE_ROLE_KEY: string }

/** Executa SQL como administrador, por fora das políticas. Só para preparar e conferir. */
export const sql = (texto: string) =>
  execFileSync('docker', ['exec', '-i', 'supabase_db_meu_mapa_do_maroto', 'psql', '-U', 'postgres', '-At', '-v', 'ON_ERROR_STOP=1'], {
    input: texto,
    encoding: 'utf8',
  }).trim()

export const rodada = crypto.randomUUID().slice(0, 8)
const clientes: SupabaseClient[] = []

export function visitante() {
  const c = createClient(ambiente.API_URL, ambiente.PUBLISHABLE_KEY, { auth: { persistSession: false } })
  clientes.push(c)
  return c
}

export async function pessoa(nome: string) {
  const c = visitante()
  const { data, error } = await c.auth.signUp({ email: `${nome}-${rodada}@teste.local`, password: 'senha-de-teste' })
  if (error) throw error
  return { c, id: data.user!.id }
}

export type Pessoa = Awaited<ReturnType<typeof pessoa>>

/** Uma planta com o mínimo que as regras do banco olham. */
export const comComodos = (nome: string) => ({ segredo: nome, comodos: ['c1', 'c2', 'c3'].map((id) => ({ id })) })

export async function novaCasa(p: Pessoa, nome: string, planta: object = comComodos(nome)) {
  const id = crypto.randomUUID()
  const { error } = await p.c.rpc('criar_casa', {
    p_id: id, p_nome: nome, p_planta: planta, p_morador: 'Dono', p_tinta: 'anil', p_pegada: 'bota',
  })
  if (error) throw error
  return id
}

export async function convite(p: Pessoa, casa: string, horas = 24) {
  const { data, error } = await p.c.rpc('criar_convite', { p_casa: casa, p_horas: horas })
  if (error) throw error
  return data as string
}

export const aceitar = (p: Pessoa, segredo: string, nome = 'Morador') =>
  p.c.rpc('aceitar_convite', { p_segredo: segredo, p_nome: nome, p_tinta: 'lacre', p_pegada: 'pata' })

export const marcar = (p: Pessoa, casa: string, situacao: string, comodo: string | null = null, mais: object = {}) =>
  p.c.rpc('marcar_presenca', { p_casa: casa, p_situacao: situacao, p_comodo: comodo, ...mais })

export const membroDe = async (p: Pessoa, casa: string, user = p.id) =>
  (await p.c.from('membros').select('*').eq('casa_id', casa).eq('user_id', user).maybeSingle()).data

/** Entra no canal da casa e diz se o servidor deixou. */
export function escutar(p: { c: SupabaseClient }, casa: string, recebidos: string[] = [], privado = true) {
  return new Promise<{ situacao: string; canal: ReturnType<SupabaseClient['channel']> }>((resolve) => {
    const canal = p.c.channel(`casa:${casa}`, { config: { private: privado } })
    canal
      .on('broadcast', { event: '*' }, (m) => recebidos.push(JSON.stringify(m)))
      .subscribe((situacao) => resolve({ situacao, canal }))
  })
}

export const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))
export async function ate(condicao: () => boolean, ms = 6000) {
  for (const fim = Date.now() + ms; Date.now() < fim && !condicao(); ) await esperar(50)
  return condicao()
}

/** Fecha as conexões e apaga as contas desta rodada. */
export async function limpar() {
  await Promise.all(clientes.map((c) => c.removeAllChannels()))
  sql(`delete from auth.users where email like '%-${rodada}@teste.local'`)
}
