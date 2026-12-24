/** Conversas com o banco. Cada função lança o erro original; quem mostra usa `frase()`. */
import { VERSAO, conferir } from '../casa/loja'
import type {
  CasaId, ComodoId, DadosDaCasa, EstiloDePegada, Morador, MoradorId, Presenca, Tinta,
} from '../tipos'
import type { Aviso, Correspondencia, Recado, Selo, TipoDeSelo } from '../correio/regras'
import type { EscolhaDeTema } from '../epoca/epoca'
import type { LinkAberto, LinkDeFora, Portaria, Quadro, TipoDeOlhar, Visita, Vista } from '../portaria/regras'
import type { Leitura } from '../presenca/leitura'
import type { Animal } from '../vivo/animais'
import type { Cidade, Enfeites } from '../vivo/vivo'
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

/** Rede ruim às vezes nem falha: depois disto, conta como sem internet. */
const PACIENCIA = 12_000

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

const emMs = (haSegundos: number | null) => (haSegundos === null ? null : Date.now() - haSegundos * 1000)

export interface PresencasLidas {
  presencas: Presenca[]
  invisivel: boolean
}

export async function lerPresencas(casa: CasaId, eu: MoradorId): Promise<PresencasLidas> {
  const linhas = certo(
    await db()
      .from('presencas')
      .select('membro_id, situacao, comodo_id, invisivel, visto_ha, comodo_ha, membros!inner (casa_id)')
      .eq('membros.casa_id', casa)
      .abortSignal(AbortSignal.timeout(PACIENCIA)),
  )
  return {
    presencas: linhas.map((p) => ({
      moradorId: p.membro_id,
      situacao: p.situacao,
      vistoEm: emMs(p.visto_ha) ?? 0,
      ...(p.situacao === 'em_casa' && { comodoId: p.comodo_id, comodoEm: emMs(p.comodo_ha) }),
    }) as Presenca),
    invisivel: linhas.find((p) => p.membro_id === eu)?.invisivel ?? false,
  }
}

export async function mudarInvisivel(eu: MoradorId, invisivel: boolean) {
  pegou(certo(await db().from('presencas').update({ invisivel }).eq('membro_id', eu).select('membro_id')))
}

/** Leva uma leitura ao banco e devolve onde a pessoa ficou. `ha`: idade da leitura, em segundos. */
export async function marcarPresenca(l: Leitura, ha: number): Promise<{ casaId: CasaId; comodoId: ComodoId | null }> {
  if (l.onde === 'etiqueta') {
    const [r] = certo(
      await db().rpc('marcar_por_etiqueta', { p_segredo: l.segredo, p_ha: ha }).abortSignal(AbortSignal.timeout(PACIENCIA)),
    )
    return { casaId: r.casa_id, comodoId: r.comodo_id }
  }
  const comodoId = l.onde === 'comodo' ? l.comodoId : null
  const { error } = await db()
    .rpc('marcar_presenca', {
      p_casa: l.casaId,
      p_situacao: l.onde === 'fora' ? 'fora' : 'em_casa',
      p_comodo: comodoId,
      p_manter_comodo: l.certeza === 'sensor',
      p_ha: ha,
    })
    .abortSignal(AbortSignal.timeout(PACIENCIA))
  if (error) throw error
  return { casaId: l.casaId, comodoId }
}

/* ---- Etiquetas dos cômodos ---- */

export interface Etiqueta {
  comodoId: ComodoId
  segredo: string
}

/** Cria as que faltam e devolve todas. */
export async function lerEtiquetas(casa: CasaId): Promise<Etiqueta[]> {
  const { error } = await db().rpc('gerar_etiquetas', { p_casa: casa })
  if (error) throw error
  const linhas = certo(await db().from('etiquetas').select('comodo_id, segredo').eq('casa_id', casa))
  return linhas.map((e) => ({ comodoId: e.comodo_id, segredo: e.segredo }))
}

export async function trocarEtiqueta(casa: CasaId, comodo: ComodoId) {
  const { error } = await db().rpc('trocar_etiqueta', { p_casa: casa, p_comodo: comodo })
  if (error) throw error
}

/* ---- Corujas, sino e selos ---- */

/** Funções que não devolvem nada. */
async function pedir(funcao: string, dados: object) {
  const { error } = await db().rpc(funcao, dados).abortSignal(AbortSignal.timeout(PACIENCIA))
  if (error) throw error
}

/** Lê tudo de uma vez. Para o banco, ler também confirma que as corujas chegaram. */
export async function lerCorreio(casa: CasaId): Promise<Correspondencia> {
  const lido = certo(await db().rpc('ler_correio', { p_casa: casa }).abortSignal(AbortSignal.timeout(PACIENCIA)))
  return {
    recados: lido.recados.map((r: any): Recado => ({
      id: r.id, de: r.de, para: r.para, texto: r.texto, aberto: r.aberto,
      enviadoEm: emMs(r.ha)!, entregueEm: emMs(r.entregue_ha), lidoEm: emMs(r.lido_ha),
    })),
    avisos: lido.avisos.map((a: any): Aviso => ({ id: a.id, de: a.de, texto: a.texto, tocadoEm: emMs(a.ha)! })),
    selos: lido.selos.map((s: any): Selo => ({
      comodoId: s.comodo_id, tipo: s.tipo, de: s.de, expiraEm: Date.now() + Number(s.resta) * 1000,
    })),
  }
}

export const mandarCoruja = (id: string, para: MoradorId, texto: string) => pedir('mandar_coruja', { p_id: id, p_para: para, p_texto: texto })
export const abrirCoruja = (id: string) => pedir('abrir_coruja', { p_id: id })
export const tocarSino = (id: string, casa: CasaId, texto: string) => pedir('tocar_sino', { p_id: id, p_casa: casa, p_texto: texto })
export const selarComodo = (casa: CasaId, comodo: ComodoId, tipo: TipoDeSelo, minutos: number) =>
  pedir('selar_comodo', { p_casa: casa, p_comodo: comodo, p_tipo: tipo, p_minutos: minutos })
export const tirarSelo = (casa: CasaId, comodo: ComodoId) => pedir('tirar_selo', { p_casa: casa, p_comodo: comodo })

/* ---- Cidade do céu e animais ---- */

export async function lerEnfeites(casa: CasaId): Promise<Enfeites> {
  const lido = certo(await db().rpc('ler_enfeites', { p_casa: casa }).abortSignal(AbortSignal.timeout(PACIENCIA)))
  return {
    cidade: lerCidade(lido.cidade),
    animais: lerAnimais(lido.animais),
  }
}

export const mudarCidade = (casa: CasaId, c: Cidade | null) =>
  pedir('mudar_cidade', { p_casa: casa, p_cidade: c?.nome ?? null, p_latitude: c?.latitude ?? null, p_longitude: c?.longitude ?? null })
export const guardarAnimal = (casa: CasaId, a: Pick<Animal, 'id' | 'nome' | 'especie' | 'tinta'>) =>
  pedir('guardar_animal', { p_id: a.id, p_casa: casa, p_nome: a.nome, p_especie: a.especie, p_tinta: a.tinta })
export const porAnimal = (id: string, comodo: ComodoId | null) => pedir('por_animal', { p_id: id, p_comodo: comodo })
export const tirarAnimal = (id: string) => pedir('tirar_animal', { p_id: id })

/* ---- Portaria: visitas, quadros e tema, para quem mora na casa ---- */

const daqui = (segundos: number | null) => (segundos === null ? null : Date.now() + Number(segundos) * 1000)
const lerCidade = (c: any): Cidade | null => c && { nome: c.nome, latitude: Number(c.latitude), longitude: Number(c.longitude) }
const lerAnimais = (lista: any[]) => lista.map((a): Animal => ({
  id: a.id, nome: a.nome, especie: a.especie, tinta: a.tinta, comodoId: a.comodo_id, postoEm: emMs(a.posto_ha),
}))
const lerVisitas = (lista: any[]) => lista.map((v): Visita => ({
  id: v.id, nome: v.nome, tinta: v.tinta, pegada: v.pegada, comodoId: v.comodo_id, comodoEm: emMs(v.comodo_ha), acabaEm: daqui(v.resta ?? null),
}))

export async function lerPortaria(casa: CasaId): Promise<Portaria> {
  const lido = certo(await db().rpc('ler_portaria', { p_casa: casa }).abortSignal(AbortSignal.timeout(PACIENCIA)))
  return {
    tema: lido.tema,
    visitas: lerVisitas(lido.visitas),
    quadros: lido.quadros.map((q: any): Quadro => ({ id: q.id, nome: q.nome, vistoEm: emMs(q.visto_ha)! })),
    links: lido.links.map((l: any): LinkDeFora => ({ id: l.id, tipo: l.tipo, nome: l.nome, acabaEm: daqui(l.resta)! })),
  }
}

export const criarLinkDeFora = async (casa: CasaId, tipo: TipoDeOlhar, { nome, horas }: { nome?: string; horas?: number }) =>
  certo(await db().rpc('criar_link_de_fora', { p_casa: casa, p_tipo: tipo, p_nome: nome ?? null, p_horas: horas ?? 1 })) as string
export const cancelarLinkDeFora = (id: string) => pedir('cancelar_link_de_fora', { p_id: id })
export const encerrarOlhar = (id: string) => pedir('encerrar_olhar', { p_id: id })
export const mudarTema = (casa: CasaId, tema: EscolhaDeTema) => pedir('mudar_tema', { p_casa: casa, p_tema: tema })

/* ---- Quem olha de fora: funciona sem conta, só com o segredo do aparelho ---- */

export async function verLinkDeFora(segredo: string): Promise<LinkAberto | null> {
  const { data, error } = await db().rpc('ver_link_de_fora', { p_segredo: segredo }).abortSignal(AbortSignal.timeout(PACIENCIA))
  if (error) throw error
  return data && { tipo: data.tipo, casa: data.casa, nome: data.nome, acabaEm: daqui(data.resta)! }
}

export const entrarDeFora = (link: string, segredo: string, p?: Perfil) =>
  pedir('entrar_de_fora', { p_link: link, p_segredo: segredo, p_nome: p?.nome ?? null, p_tinta: p?.tinta ?? null, p_pegada: p?.pegada ?? null })
export const marcarVisita = (segredo: string, comodo: ComodoId | null) => pedir('marcar_visita', { p_segredo: segredo, p_comodo: comodo })
export const sairDeFora = (segredo: string) => pedir('sair_de_fora', { p_segredo: segredo })

/** `antes`: a planta só vem de novo se a versão for outra. */
export async function lerDeFora(segredo: string, antes: Vista | null): Promise<Vista> {
  const v = certo(await db().rpc('ler_de_fora', { p_segredo: segredo, p_versao: antes?.versao ?? null }).abortSignal(AbortSignal.timeout(PACIENCIA)))
  const id = 'de-fora' as CasaId
  return {
    eu: { id: v.eu.id, tipo: v.eu.tipo, nome: v.eu.nome, acabaEm: daqui(v.eu.resta) },
    casa: v.casa,
    versao: v.planta.versao,
    dados: v.planta.dados ? doBanco(v.planta.dados, { id, nome: v.casa, criadaEm: '', atualizadaEm: '' }) : antes!.dados,
    pessoas: v.pessoas.map((p: any) => ({
      morador: { id: p.id, casaId: id, nome: p.nome, tinta: p.tinta, pegada: p.pegada, papel: 'morador' } as Morador,
      presenca: {
        moradorId: p.id, situacao: p.situacao, vistoEm: emMs(p.visto_ha) ?? 0,
        ...(p.situacao === 'em_casa' && { comodoId: p.comodo_id, comodoEm: emMs(p.comodo_ha) }),
      } as Presenca,
    })),
    visitas: lerVisitas(v.visitas),
    selos: v.selos.map((s: any): Selo => ({ comodoId: s.comodo_id, tipo: s.tipo, de: null, expiraEm: daqui(s.resta)! })),
    cidade: lerCidade(v.cidade),
    animais: lerAnimais(v.animais),
    tema: v.tema,
  }
}

/* ---- Notificações ---- */

export interface Aparelho {
  endereco: string
  chave: string
  segredo: string
  coruja: boolean
  sino: boolean
  /** Por mais quantos segundos ficar em silêncio. */
  silencio: number
}

export const ligarAparelho = (a: Aparelho) =>
  pedir('ligar_aparelho', { p_endereco: a.endereco, p_chave: a.chave, p_segredo: a.segredo, p_coruja: a.coruja, p_sino: a.sino, p_silencio: a.silencio })
export const desligarAparelho = (endereco: string) => pedir('desligar_aparelho', { p_endereco: endereco })

/** A função "avisar" do Supabase. Dá a chave pública com que o navegador liga as notificações. */
export async function chaveDeAviso(): Promise<string> {
  const { data, error } = await db().functions.invoke('avisar', { method: 'GET' })
  if (error || typeof data?.chave !== 'string') throw error ?? new Error('sem_funcao')
  return data.chave
}

/** Leva um recado ou um toque de sino aos aparelhos com o app fechado. */
export async function notificar(id: string) {
  const { error } = await db().functions.invoke('avisar', { body: { id } })
  if (error) throw error
}
