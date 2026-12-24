/** Conversas com o banco. Cada função lança o erro original; quem mostra usa `frase()`. */
import { VERSAO, conferir } from '../casa/loja'
import type {
  CasaId, ComodoId, DadosDaCasa, EstiloDePegada, Morador, MoradorId, Presenca, Tinta,
} from '../tipos'
import { supabase } from './cliente'
import type { Remoto } from './sincronia'

export interface Perfil {
  nome: string
  tinta: Tinta
  pegada: EstiloDePegada
}

export interface CasaCompartilhada {
  id: CasaId
  nome: string
  criadaEm: string
  moradores: Morador[]
  /** Qual dos moradores é a pessoa que está usando o app. */
  eu: Morador
}

export interface Convite {
  id: string
  expiraEm: string
}

export interface ConviteAberto {
  casaId: CasaId
  casaNome: string
  donoNome: string | null
  expiraEm: string
  jaMoro: boolean
}

export type MinhaPresenca = { situacao: Presenca['situacao']; comodoId: ComodoId | null; invisivel: boolean }

const db = () => {
  if (!supabase) throw new Error('Supabase não configurado')
  return supabase
}

function certo<T>({ data, error }: { data: T; error: unknown }): NonNullable<T> {
  if (error) throw error
  return data as NonNullable<T>
}

/** Recusa silenciosa das regras do banco: a mudança não pegou em linha nenhuma. */
function pegou(linhas: unknown[]) {
  if (!linhas.length) throw new Error('so_o_dono')
}

/* ---- Planta ---- */

/** A planta como fica no banco: sem o cadastro da casa, que tem tabela própria. */
export function paraBanco({ casa: _, ...listas }: DadosDaCasa, casaId: CasaId) {
  return { versao: VERSAO, ...listas, andares: listas.andares.map((a) => ({ ...a, casaId })) }
}

export function doBanco(texto: unknown, casa: DadosDaCasa['casa']): DadosDaCasa {
  const { versao, ...listas } = texto as ReturnType<typeof paraBanco>
  const dados = conferir(versao, { casa, ...listas })
  if (!dados) throw new Error('planta em formato desconhecido')
  return dados
}

export const plantaRemota = (casa: () => Pick<CasaCompartilhada, 'id' | 'nome' | 'criadaEm'>): Remoto => ({
  async ler() {
    const { id, nome, criadaEm } = casa()
    const { data, error } = await db().from('plantas').select('dados, versao, atualizada_em').eq('casa_id', id).maybeSingle()
    if (error) throw error
    if (!data) return null
    return { versao: data.versao, dados: doBanco(data.dados, { id, nome, criadaEm, atualizadaEm: data.atualizada_em }) }
  },
  async gravar(dados, base) {
    const { id } = casa()
    const linhas = certo(
      await db().from('plantas').update({ dados: paraBanco(dados, id) }).eq('casa_id', id).eq('versao', base).select('versao'),
    )
    return linhas[0]?.versao ?? null
  },
})

/* ---- Casas e moradores ---- */

export async function lerCasas(userId: string): Promise<CasaCompartilhada[]> {
  const linhas = certo(
    await db()
      .from('casas')
      .select('id, nome, criada_em, membros (id, user_id, papel, nome, tinta, pegada, entrou_em)')
      .order('criada_em')
      .order('entrou_em', { referencedTable: 'membros' }),
  )
  return linhas.flatMap((c) => {
    const moradores: Morador[] = c.membros.map((m) => ({
      id: m.id, casaId: c.id, nome: m.nome, tinta: m.tinta, pegada: m.pegada, papel: m.papel,
    }))
    const eu = moradores[c.membros.findIndex((m) => m.user_id === userId)]
    return eu ? [{ id: c.id, nome: c.nome, criadaEm: c.criada_em, moradores, eu }] : []
  })
}

export async function criarCasa(id: CasaId, nome: string, planta: DadosDaCasa, p: Perfil) {
  certo(await db().rpc('criar_casa', {
    p_id: id, p_nome: nome, p_planta: paraBanco(planta, id), p_morador: p.nome, p_tinta: p.tinta, p_pegada: p.pegada,
  }))
}

export async function mudarPerfil(eu: MoradorId, p: Perfil) {
  pegou(certo(await db().from('membros').update(p).eq('id', eu).select('id')))
}

/** Serve para sair e, se for o dono, para remover alguém. */
export async function tirarMorador(id: MoradorId) {
  certo(await db().from('membros').delete().eq('id', id).select('id'))
}

/* ---- Convites ---- */

export const criarConvite = async (casa: CasaId, horas: number) =>
  certo(await db().rpc('criar_convite', { p_casa: casa, p_horas: horas })) as string

export async function lerConvites(casa: CasaId): Promise<Convite[]> {
  const linhas = certo(
    await db().from('convites').select('id, expira_em').eq('casa_id', casa).gt('expira_em', new Date().toISOString()).order('expira_em'),
  )
  return linhas.map((c) => ({ id: c.id, expiraEm: c.expira_em }))
}

export async function cancelarConvite(id: string) {
  certo(await db().from('convites').delete().eq('id', id).select('id'))
}

export async function verConvite(segredo: string): Promise<ConviteAberto | null> {
  const [c] = certo(await db().rpc('ver_convite', { p_segredo: segredo }))
  return c
    ? { casaId: c.casa_id, casaNome: c.casa_nome, donoNome: c.dono_nome, expiraEm: c.expira_em, jaMoro: c.ja_moro }
    : null
}

export const aceitarConvite = async (segredo: string, p: Perfil) =>
  certo(await db().rpc('aceitar_convite', { p_segredo: segredo, p_nome: p.nome, p_tinta: p.tinta, p_pegada: p.pegada })) as CasaId

/* ---- Presenças ---- */

export async function lerPresencas(casa: CasaId, eu: MoradorId): Promise<{ presencas: Presenca[]; minha: MinhaPresenca }> {
  const linhas = certo(
    await db()
      .from('presencas')
      .select('membro_id, situacao, comodo_id, invisivel, desde, membros!inner (casa_id)')
      .eq('membros.casa_id', casa),
  )
  const minha = linhas.find((p) => p.membro_id === eu)
  return {
    presencas: linhas.map((p) => ({
      moradorId: p.membro_id, situacao: p.situacao, comodoId: p.comodo_id, desde: p.desde,
    }) as Presenca),
    minha: { situacao: minha?.situacao ?? 'desconhecida', comodoId: minha?.comodo_id ?? null, invisivel: minha?.invisivel ?? false },
  }
}

export async function mudarPresenca(eu: MoradorId, p: MinhaPresenca) {
  pegou(certo(
    await db()
      .from('presencas')
      .update({ situacao: p.situacao, comodo_id: p.situacao === 'em_casa' ? p.comodoId : null, invisivel: p.invisivel })
      .eq('membro_id', eu)
      .select('membro_id'),
  ))
}
