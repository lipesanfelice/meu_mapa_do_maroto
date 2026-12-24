/**
 * Conta, casa aberta, moradores e presenças: o que vem do banco e muda ao vivo.
 *
 * O tempo real só traz avisos ("a planta mudou"), sem conteúdo. A cada aviso o
 * app lê de novo, e a leitura passa pelas regras de acesso do banco.
 */
import type { AuthChangeEvent, RealtimeChannel, Session } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { CHAVE_DO_APARELHO, armazemDoAparelho, lerGuardado, loja } from '../casa/loja'
import { limparPontos } from '../presenca/localizacao'
import type { CasaId, DadosDaCasa, MoradorId, Presenca } from '../tipos'
import * as banco from './banco'
import type { CasaCompartilhada, Convite, Perfil } from './banco'
import { enderecoDoApp, erroNoEndereco, pessoaGuardada, supabase } from './cliente'
import { frase } from './erros'
import { criarSincronia, igual, type SituacaoDaPlanta } from './sincronia'

export interface EstadoDaNuvem {
  /** desligada: o Supabase não foi configurado neste endereço. */
  conta: 'desligada' | 'carregando' | 'fora' | { id: string; email: string }
  /** A pessoa chegou por um link de "esqueci a senha". */
  trocandoSenha: boolean
  /** null: ainda não se sabe. */
  casas: CasaCompartilhada[] | null
  casa: CasaCompartilhada | null
  planta: SituacaoDaPlanta | null
  /** Como estão no banco. As telas usam `usePresencas()`, que soma o que ainda não foi enviado. */
  presencas: Presenca[]
  /** null: ainda não se sabe. */
  invisivel: boolean | null
  /** A última leitura das presenças falhou: o que está na tela pode ter mudado. */
  semNoticias: boolean
  convites: Convite[]
  /** Aviso geral, que não pertence a nenhum formulário. */
  aviso: string | null
}

const VAZIO = { casas: null, casa: null, planta: null, presencas: [], invisivel: null, semNoticias: false, convites: [] }

let estado: EstadoDaNuvem = {
  conta: supabase ? 'carregando' : 'desligada',
  trocandoSenha: false,
  aviso: supabase ? erroNoEndereco() : null,
  ...VAZIO,
}

const ouvintes = new Set<() => void>()
const mudar = (m: Partial<EstadoDaNuvem>) => {
  estado = { ...estado, ...m }
  ouvintes.forEach((avisar) => avisar())
}
const ouvir = (avisar: () => void) => {
  ouvintes.add(avisar)
  return () => void ouvintes.delete(avisar)
}

export const nuvem = { ler: () => estado, ouvir }
export const useNuvem = () => useSyncExternalStore(ouvir, nuvem.ler)

/** Só quem cuida da casa desenha. Sem casa compartilhada, a planta é da própria pessoa. */
export const podeDesenhar = (e: EstadoDaNuvem) => !e.casa || e.casa.eu.papel === 'dono'

/* ---- O que fica no aparelho ---- */

const armazem = armazemDoAparelho()
const ATUAL = 'mapa-da-casa:atual'
const DESTINO = 'mapa-da-casa:destino'
/** A própria presença, para o app abrir sem rede. */
const MINHA = 'mapa-da-casa:minha'
/** A última lista de casas lida, para o app abrir sem rede. */
const CASAS = 'mapa-da-casa:casas'
const chaveDaCasa = (id: CasaId) => `${CHAVE_DO_APARELHO}:${id}`

function tentar<T>(f: () => T): T | null {
  try {
    return f()
  } catch {
    return null
  }
}

/**
 * Convite ou etiqueta aberta sem login: a rota espera a pessoa entrar ou criar a
 * conta, mesmo que a confirmação do e-mail abra em outra aba.
 */
export const destinoGuardado = {
  ler: () => tentar(() => armazem?.getItem(DESTINO) ?? null),
  guardar: (rota: string) => void tentar(() => armazem?.setItem(DESTINO, rota)),
  esquecer: () => void tentar(() => armazem?.removeItem(DESTINO)),
}

/** Apaga deste aparelho as cópias de casas a que a pessoa não tem mais acesso. */
function limparCopias(manter: CasaId[]) {
  tentar(() => {
    const ficam = manter.map(chaveDaCasa)
    for (const k of Object.keys(localStorage)) {
      const deCasa = /^mapa-da-casa:casa:[0-9a-f-]{36}/.test(k)
      if (deCasa && !ficam.some((f) => k.startsWith(f))) localStorage.removeItem(k)
    }
    limparPontos(localStorage, manter)
  })
}

/** A planta desenhada sem login neste aparelho, se houver alguma. */
export function plantaDoAparelho(): DadosDaCasa | null {
  if (loja.chave() === CHAVE_DO_APARELHO) return loja.ler().dados.comodos.length ? loja.ler().dados : null
  const dados = lerGuardado(tentar(() => armazem?.getItem(CHAVE_DO_APARELHO)) ?? '')
  return dados?.comodos.length ? dados : null
}

/* ---- Quem mais usa a casa aberta (src/correio, src/vivo) ---- */

/** Chamados quando pode haver coruja, sino ou selo novo. */
export const aoMudarCorreio = new Set<() => void>()
const pedirCorreio = () => aoMudarCorreio.forEach((f) => f())
/** Chamados quando a cidade ou os animais da casa podem ter mudado. */
export const aoMudarEnfeites = new Set<() => void>()
const pedirEnfeites = () => aoMudarEnfeites.forEach((f) => f())
/** Chamados quando as visitas, os quadros ou o tema da casa podem ter mudado. */
export const aoMudarPortaria = new Set<() => void>()
const pedirPortaria = () => aoMudarPortaria.forEach((f) => f())
/** Chamados ao sair da conta, com a sessão ainda válida: o que precisa ser desfeito no servidor. */
export const antesDeSair = new Set<() => Promise<unknown>>()

/* ---- Casa aberta ---- */

let sincronia: ReturnType<typeof criarSincronia> | null = null
let canal: RealtimeChannel | null = null

function fecharCasa() {
  sincronia?.encerrar()
  sincronia = null
  if (canal) void supabase?.removeChannel(canal)
  canal = null
  loja.abrir(CHAVE_DO_APARELHO)
  mudar({ casa: null, planta: null, presencas: [], invisivel: null, semNoticias: false, convites: [] })
}

function abrirCasa(casa: CasaCompartilhada) {
  if (estado.casa?.id === casa.id) return
  fecharCasa()
  tentar(() => armazem?.setItem(ATUAL, casa.id))
  mudar({ casa })
  const daCasa = () => (estado.casa?.id === casa.id ? estado.casa : casa)
  sincronia = criarSincronia({
    loja,
    armazem,
    chave: chaveDaCasa(casa.id),
    remoto: banco.plantaRemota(daCasa),
    aoMudarSituacao: (planta) => mudar({ planta }),
  })
  void sincronia.abrir()
  void lerPresencas()
  void lerConvites()

  canal = supabase!
    .channel(`casa:${casa.id}`, { config: { private: true } })
    .on('broadcast', { event: 'planta' }, () => void sincronia?.sincronizar())
    .on('broadcast', { event: 'presencas' }, () => void lerPresencas())
    .on('broadcast', { event: 'membros' }, () => void atualizar())
    .on('broadcast', { event: 'correio' }, pedirCorreio)
    .on('broadcast', { event: 'enfeites' }, pedirEnfeites)
    .on('broadcast', { event: 'portaria' }, pedirPortaria)
    // Ao (re)conectar, lê tudo: os avisos de enquanto esteve fora se perderam.
    .subscribe((situacao) => {
      if (situacao === 'SUBSCRIBED') void atualizar()
    })
}

export async function lerPresencas() {
  const { casa } = estado
  if (!casa) return
  try {
    const lidas = await banco.lerPresencas(casa.id, casa.eu.id)
    if (estado.casa?.id !== casa.id) return
    mudar({ ...lidas, semNoticias: false })
    const presenca = lidas.presencas.find((p) => p.moradorId === casa.eu.id)
    tentar(() => armazem?.setItem(MINHA, JSON.stringify({ casaId: casa.id, presenca, invisivel: lidas.invisivel })))
  } catch {
    if (estado.casa?.id !== casa.id) return
    // Tenta de novo no próximo minuto. Até lá, vale o que já se sabia.
    const copia = estado.invisivel === null && tentar(() => JSON.parse(armazem?.getItem(MINHA) ?? 'null'))
    const minha = copia && copia.casaId === casa.id && copia.presenca
    mudar({ semNoticias: true, ...(minha && { presencas: [copia.presenca], invisivel: copia.invisivel }) })
  }
}

async function lerConvites() {
  const { casa } = estado
  if (!casa) return
  try {
    const convites = casa.eu.papel === 'dono' ? await banco.lerConvites(casa.id) : []
    if (estado.casa?.id === casa.id) mudar({ convites })
  } catch {
    /* idem */
  }
}

let pedido = 0

/** Lê as casas da pessoa e abre a que ela usava, ou a indicada. */
async function lerCasas(abrir?: CasaId) {
  if (typeof estado.conta === 'string') return
  const { id } = estado.conta
  const este = ++pedido
  const casas = await banco.lerCasas(id)
  // Uma leitura mais nova já respondeu, ou a pessoa saiu da conta.
  if (este !== pedido || typeof estado.conta === 'string' || estado.conta.id !== id) return
  const querida = abrir ?? estado.casa?.id ?? tentar(() => armazem?.getItem(ATUAL))
  const casa = casas.find((c) => c.id === querida) ?? casas[0]
  const perdida = estado.casa && !casas.some((c) => c.id === estado.casa!.id) ? estado.casa.nome : null
  if (!casa) fecharCasa()
  else if (estado.casa?.id === casa.id) mudar({ casa })
  else abrirCasa(casa)
  limparCopias(casas.map((c) => c.id))
  tentar(() => armazem?.setItem(CASAS, JSON.stringify({ de: id, casas })))
  mudar({ casas, ...(perdida && { aviso: `Você não mora mais em ${perdida}.` }) })
}

/** Traz tudo de novo: ao voltar para o app, ao reconectar, ou quando alguém entra ou sai. */
export async function atualizar() {
  try {
    await lerCasas()
  } catch (e) {
    if (!estado.casas) mudar({ aviso: frase(e) })
  }
  pedirCorreio()
  pedirEnfeites()
  pedirPortaria()
  await Promise.all([sincronia?.sincronizar(), lerPresencas(), lerConvites()])
}

/* ---- Conta ---- */

/** Durante a saída pedida pela pessoa, quem avisa as telas é `sairDaConta`, depois de limpar. */
let saindo = false

function aoMudarConta(evento: AuthChangeEvent, sessao: Session | null) {
  if (saindo) return
  if (evento === 'PASSWORD_RECOVERY') mudar({ trocandoSenha: true })
  const pessoa = sessao?.user ?? (evento === 'INITIAL_SESSION' ? pessoaGuardada() : null)
  if (!pessoa) {
    // Sessão vencida: a casa se fecha, mas mudanças ainda não enviadas ficam guardadas.
    if (estado.casa) fecharCasa()
    mudar({ conta: 'fora', ...VAZIO })
    return
  }
  const { id, email = '' } = pessoa
  if (typeof estado.conta !== 'string' && estado.conta.id === id) return
  if (estado.casa) fecharCasa()
  mudar({ conta: { id, email }, ...VAZIO })
  const copia = tentar(() => JSON.parse(armazem?.getItem(CASAS) ?? 'null'))
  if (copia?.de === id && copia.casas.length) {
    const casas: CasaCompartilhada[] = copia.casas
    const atual = tentar(() => armazem?.getItem(ATUAL))
    mudar({ casas })
    abrirCasa(casas.find((c) => c.id === atual) ?? casas[0]!)
  }
  void atualizar()
}

if (supabase) {
  // Fora do aviso do login: chamar o banco dentro dele trava a biblioteca.
  supabase.auth.onAuthStateChange((evento, sessao) => void setTimeout(() => aoMudarConta(evento, sessao), 0))
  const voltou = () => {
    if (document.visibilityState === 'visible' && typeof estado.conta !== 'string') void atualizar()
  }
  document.addEventListener('visibilitychange', voltou)
  window.addEventListener('online', voltou)
  window.addEventListener('offline', () => estado.casa && mudar({ semNoticias: true }))
  // Um aviso do tempo real pode se perder, por exemplo com o servidor acordando.
  setInterval(() => {
    if (document.visibilityState !== 'visible') return
    void lerPresencas()
    pedirCorreio()
    pedirPortaria()
  }, 60_000)
}

export async function entrar(email: string, password: string) {
  const { error } = await supabase!.auth.signInWithPassword({ email, password })
  if (error) throw error
}

/** Devolve false quando ainda falta abrir o link de confirmação no e-mail. */
export async function criarConta(email: string, password: string): Promise<boolean> {
  const { data, error } = await supabase!.auth.signUp({ email, password, options: { emailRedirectTo: enderecoDoApp() } })
  if (error) throw error
  return data.session !== null
}

export async function pedirSenhaNova(email: string) {
  const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: enderecoDoApp() })
  if (error) throw error
}

export async function trocarSenha(password: string) {
  const { error } = await supabase!.auth.updateUser({ password })
  if (error) throw error
  mudar({ trocandoSenha: false })
}

/**
 * Sai da conta e apaga deste aparelho as cópias das casas. Devolve false, sem
 * sair, se houver desenho que ainda não chegou ao banco e `mesmoAssim` não vier.
 */
export async function sairDaConta(mesmoAssim = false): Promise<boolean> {
  await sincronia?.sincronizar()
  if (sincronia?.pendente() && !mesmoAssim) return false
  // Sem rede, não segura a saída.
  await Promise.race([Promise.allSettled([...antesDeSair].map((f) => f())), new Promise((r) => setTimeout(r, 4000))])
  // "local": não derruba a sessão dos outros aparelhos da pessoa.
  saindo = true
  try {
    const { error } = await supabase!.auth.signOut({ scope: 'local' })
    if (error) throw error
  } finally {
    // O aviso da biblioteca chega em um setTimeout; espera passar.
    setTimeout(() => (saindo = false), 50)
  }
  if (estado.casa) fecharCasa()
  limparCopias([])
  tentar(() => armazem?.removeItem(ATUAL))
  tentar(() => armazem?.removeItem(CASAS))
  tentar(() => armazem?.removeItem(MINHA))
  destinoGuardado.esquecer()
  mudar({ conta: 'fora', ...VAZIO })
  return true
}

/* ---- Casa: o que as telas pedem ---- */

function minhaCasa() {
  if (!estado.casa) throw new Error('sem casa aberta')
  return estado.casa
}

/** UUID sem `crypto.randomUUID`, que não existe em http na rede local. */
export function uuid(): string {
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6]! & 0x0f) | 0x40
  b[8] = (b[8]! & 0x3f) | 0x80
  const h = Array.from(b, (n) => n.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** O mesmo id em cada nova tentativa: se só a resposta se perdeu, não nasce uma segunda casa. */
let idDaTentativa: CasaId | null = null

/**
 * Cria a casa e leva junto a planta deste aparelho. A cópia sem login só é
 * apagada depois de lida de volta do banco e conferida.
 */
export async function criarCasa(nome: string, perfil: Perfil, planta: DadosDaCasa) {
  const id = (idDaTentativa ??= uuid() as CasaId)
  await banco.criarCasa(id, nome, planta, perfil)
  const guardada = await banco.plantaRemota(() => ({ id, nome, criadaEm: '' })).ler()
  const chegou = guardada && igual(banco.paraBanco(guardada.dados, id), banco.paraBanco(planta, id))
  idDaTentativa = null
  await lerCasas(id)
  if (chegou) esquecerPlantaDoAparelho()
}

function esquecerPlantaDoAparelho() {
  if (loja.chave() !== CHAVE_DO_APARELHO) tentar(() => armazem?.removeItem(CHAVE_DO_APARELHO))
}

/** Põe a planta desenhada sem login em uma casa que ainda está vazia. */
export async function usarPlantaDoAparelho() {
  const planta = plantaDoAparelho()
  const { id } = minhaCasa()
  if (!planta || !sincronia) return
  const { casa, andares } = loja.ler().dados
  loja.mudar({ ...planta, casa, andares: planta.andares.map((a) => ({ ...a, casaId: id })) }, andares[0]!.id)
  await sincronia.sincronizar()
  if (sincronia.pendente()) throw new TypeError('Failed to fetch')
  esquecerPlantaDoAparelho()
}

export const irParaCasa = (id: CasaId) => {
  const casa = estado.casas?.find((c) => c.id === id)
  if (casa) abrirCasa(casa)
}

export async function mudarPerfil(perfil: Perfil) {
  await banco.mudarPerfil(minhaCasa().eu.id, perfil)
  await lerCasas()
}

/** Mostra na hora; se o banco não aceitar, volta ao que era. */
export async function mudarInvisivel(invisivel: boolean) {
  const { eu } = minhaCasa()
  const antes = estado.invisivel
  mudar({ invisivel })
  try {
    await banco.mudarInvisivel(eu.id, invisivel)
  } catch (e) {
    mudar({ invisivel: antes })
    throw e
  }
  await lerPresencas()
}

/** Abre uma casa que talvez ainda não esteja na lista deste aparelho. */
export async function verCasa(id: CasaId) {
  if (estado.casas?.some((c) => c.id === id)) irParaCasa(id)
  else await lerCasas(id)
}

/** O banco confere os cômodos pela planta dele: manda antes o que falta. */
export const enviarPlanta = async () => {
  if (sincronia?.pendente()) await sincronia.sincronizar()
}

export async function convidar(horas: number): Promise<string> {
  const segredo = await banco.criarConvite(minhaCasa().id, horas)
  void lerConvites()
  return `${enderecoDoApp()}#/convite/${segredo}`
}

export async function cancelarConvite(id: string) {
  await banco.cancelarConvite(id)
  await lerConvites()
}

export async function aceitarConvite(segredo: string, perfil: Perfil) {
  const id = await banco.aceitarConvite(segredo, perfil)
  destinoGuardado.esquecer()
  await lerCasas(id)
}

export async function sairDaCasa() {
  const { eu } = minhaCasa()
  await banco.tirarMorador(eu.id)
  // Fecha antes de ler de novo, para não parecer que alguém a removeu.
  fecharCasa()
  tentar(() => armazem?.removeItem(ATUAL))
  await lerCasas()
}

export async function removerMorador(id: MoradorId) {
  await banco.tirarMorador(id)
  await lerCasas()
}

export const dispensarAviso = () => mudar({ aviso: null })

export const escolherVersao = async (qual: 'deste_aparelho' | 'da_casa') => sincronia?.escolher(qual)
