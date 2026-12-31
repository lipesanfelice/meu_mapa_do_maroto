import { useCallback, useEffect, useMemo, useState } from 'react'
import { abrirAjustes, useAjustes, useAjustesAbertos } from '../ajustes/ajustes'
import { comodosDo } from '../casa/operacoes'
import { NOME_DO_SELO, hora, seloDe } from '../correio/regras'
import { BotaoRedondo } from '../desenho/BotaoRedondo'
import { IconeAjustes } from '../desenho/icones'
import { MarcaDaPessoa } from '../desenho/Pegadas'
import { TerrenoVazio } from '../desenho/TerrenoVazio'
import { IconeVerTudo } from '../editor/icones'
import { temaDaCasa } from '../epoca/epoca'
import { FolhaDoMapa } from '../mapa/FolhaDoMapa'
import { marcar, sair, useCeuDeFora, useFora } from '../portaria/fora'
import { ateQuando, visitasNoMapa, type Vista } from '../portaria/regras'
import { useRecargaDaMadrugada, useTelaCheia, useTelaLigada } from '../portaria/telaLigada'
import { useAgora } from '../presenca/presenca'
import { AvisoDeAnoNovo } from '../epoca/AnoNovo'
import { tocar } from '../som/sons'
import type { AndarId, ComodoId } from '../tipos'
import { explicar, ondeEsta } from '../vivo/animais'
import { useDescanso } from '../vivo/descanso'
import { comNomesMagicos } from '../vivo/nomes'
import { Andares, Clima, naLista, paraOMapa, type NaLista } from './partesDoMapa'
import { Confirmar, Erro, usePedido } from './moradores/partes'

const NENHUM: never[] = []

/** O que o quadro e a visita mostram do mesmo jeito. */
function useMapaDeFora(vista: Vista) {
  const agora = useAgora()
  const { vivo, nomesMagicos, epoca } = useAjustes()
  const ceu = useCeuDeFora(agora, vivo)
  const { dados } = vista
  const batizada = useMemo(() => (nomesMagicos ? comNomesMagicos(dados) : dados), [dados, nomesMagicos])
  const andares = dados.andares.filter((a) => comodosDo(dados, a.id).length).sort((a, b) => b.nivel - a.nivel)
  const nomeDo = (id: ComodoId) => dados.comodos.find((c) => c.id === id)?.nome
  const lista = [...vista.pessoas, ...visitasNoMapa(vista.visitas, agora)].map((p) => naLista(p, nomeDo, agora))
  const vencidos = vista.selos.filter((s) => s.expiraEm <= agora).length
  const selos = useMemo(() => vista.selos.filter((s) => s.expiraEm > Date.now()), [vista.selos, vencidos])
  const tema = epoca ? temaDaCasa(vista.tema, agora) : null
  return { agora, vivo, nomesMagicos, ceu, dados, batizada, andares, lista, selos, tema, animais: vivo ? vista.animais : NENHUM }
}

const gente = (lista: NaLista[], id: ComodoId) => lista.filter((q) => q.retrato.comodoId === id)
const terreo = (andares: { id: AndarId; nivel: number; nome: string }[]) => andares.find((a) => a.nivel === 0) ?? andares.at(-1)!

function SemPlanta({ casa }: { casa: string }) {
  return (
    <div className="tela mapa">
      <header className="cabecalho"><h1 className="titulo">{casa}</h1></header>
      <TerrenoVazio />
      <div className="vazio"><h2>O terreno está vazio</h2><p>O mapa aparece aqui assim que alguém desenhar a planta.</p></div>
    </div>
  )
}

function SemNoticias() {
  const { falhas, lidoEm } = useFora()
  if (!falhas || !lidoEm) return null
  return <p className="sem-noticias" role="status">Sem internet desde {hora(lidoEm)}. Tentando de novo sozinho.</p>
}

function Pessoas({ lista, euId }: { lista: NaLista[]; euId?: string }) {
  if (!lista.length) return <p className="quem__ninguem">Ninguém à vista no mapa agora.</p>
  return (
    <ul className="quem" aria-label="Quem está à vista">
      {lista.map((q) => (
        <li key={q.morador.id} className="pessoa pessoa--parada">
          <MarcaDaPessoa estilo={q.morador.pegada} tinta={q.morador.tinta} />
          <span><strong>{q.morador.nome}{q.morador.id === euId && ' (você)'}</strong><small>{q.texto}</small></span>
        </li>
      ))}
    </ul>
  )
}

/* ---- Visita ---- */

export function MapaDaVisita({ vista }: { vista: Vista }) {
  const m = useMapaDeFora(vista)
  const [andarPedido, setAndarPedido] = useState<AndarId>()
  const [comodoId, setComodoId] = useState<ComodoId>()
  const [animalId, setAnimalId] = useState<string>()
  const ajustesAbertos = useAjustesAbertos()
  const { ocupado, erro, rodar } = usePedido()
  const irPara = useCallback((id: AndarId) => {
    setAndarPedido(id)
    tocar('papel')
  }, [])
  if (!m.andares.length) return <SemPlanta casa={vista.casa} />

  const andar = m.andares.find((a) => a.id === andarPedido) ?? terreo(m.andares)
  const comodo = comodosDo(m.dados, andar.id).find((c) => c.id === comodoId)
  const eu = m.lista.find((q) => q.morador.id === vista.eu.id)
  const estouAqui = !!comodo && eu?.retrato.comodoId === comodo.id && eu.retrato.comodoAtual
  const outros = comodo ? gente(m.lista, comodo.id).filter((q) => q !== eu).map((q) => q.morador.nome) : []
  const selo = seloDe(m.selos, comodo?.id, m.agora)
  const animal = m.animais.find((a) => a.id === animalId)

  return (
    <div className="mapa mapa--com-casa">
      <div className="mapa__lado">
        <header className="mapa__topo">
          <h1 className="titulo">{vista.casa}</h1>
          <BotaoRedondo nome="Ajustes" aberto={ajustesAbertos} aoTocar={() => abrirAjustes(!ajustesAbertos)}><IconeAjustes /></BotaoRedondo>
        </header>
        <Pessoas lista={m.lista} euId={vista.eu.id} />
        <SemNoticias />
        <div className="estou-aqui">
          <p>
            {comodo ? (
              <>
                <strong>{(m.nomesMagicos && comodo.nomeMagico) || comodo.nome}</strong>
                {m.nomesMagicos && comodo.nomeMagico && <span>{comodo.nome}</span>}
                <span>{estouAqui ? 'Você está aqui' : outros.length ? '' : 'Ninguém à vista agora'}{outros.length > 0 && `${estouAqui ? ', com ' : 'Aqui: '}${outros.join(', ')}`}</span>
                {selo && <span className="estou-aqui__selo">{NOME_DO_SELO[selo.tipo]} até {hora(selo.expiraEm)}</span>}
              </>
            ) : <span>Toque em um cômodo para dizer que você está nele.{m.animais.length > 0 && <i className="so-com-altura"> Os animais são só enfeite.</i>}</span>}
          </p>
          {comodo && !estouAqui && <button type="button" className="etiqueta etiqueta--cheia" disabled={ocupado} onClick={() => rodar(() => marcar(comodo.id))}>Estou aqui</button>}
          {eu && (!comodo || estouAqui) && <button type="button" className="etiqueta" disabled={ocupado} onClick={() => rodar(() => marcar(null))}>Sair do mapa</button>}
          <Erro>{erro}</Erro>
        </div>
        <AvisoDeAnoNovo tema={m.tema} />
        {m.vivo && <Clima ceu={m.ceu} tema={m.tema} />}
        <div className="visita__fim">
          <span>Visita {vista.eu.acabaEm && ateQuando(vista.eu.acabaEm, m.agora)}</span>
          <Confirmar rotulo="Encerrar" explicacao="O mapa se fecha neste aparelho e o seu nome sai dele. Para voltar, só com o link, se ele ainda valer." sim="Encerrar a visita" aoConfirmar={() => sair('visita')} />
        </div>
      </div>
      <FolhaDoMapa
        dados={m.batizada}
        andarId={andar.id}
        nomeDoAndar={andar.nome}
        pessoas={m.lista.map(paraOMapa)}
        escolhe
        comodoId={comodoId}
        aoEscolher={(id) => {
          setAnimalId(undefined)
          setComodoId(id)
        }}
        aoTocarPessoa={() => false}
        selos={m.selos}
        voos={NENHUM}
        ceu={m.vivo ? m.ceu : null}
        tema={m.tema}
        animais={m.animais}
        animalId={animal?.id}
        aoTocarAnimal={(id) => setAnimalId(id === animalId ? undefined : id)}
        arranjo={animal?.id ?? ''}
        foco={null}
        seguido={null}
        aoTrocarDeAndar={irPara}
      >
        <Andares andares={m.andares} atual={andar.id} dados={m.dados} lista={m.lista} aoIr={irPara} />
        <div className="mapa__recado">
          <div className={animal ? 'sobre-o-mapa' : undefined}>
            <p role="status">{animal && <span>{explicar(animal, !!ondeEsta(animal, m.dados.comodos, m.agora)?.posto, m.agora)}</span>}</p>
          </div>
        </div>
      </FolhaDoMapa>
    </div>
  )
}

/* ---- Quadro ---- */

const CADA_ANDAR = 20_000
/** Depois de alguém tocar em um andar, o rodízio espera. */
const ESPERA_DO_TOQUE = 120_000

/** Mostra um por vez os andares com gente; sem ninguém, o térreo. */
function useRodizio(comGente: AndarId[], padrao: AndarId) {
  const [tocado, setTocado] = useState<{ id: AndarId; em: number } | null>(null)
  const [vez, setVez] = useState(0)
  const quais = comGente.join()
  useEffect(() => {
    const t = setInterval(() => {
      if (tocado && Date.now() - tocado.em < ESPERA_DO_TOQUE) return
      setTocado(null)
      setVez((v) => v + 1)
    }, CADA_ANDAR)
    return () => clearInterval(t)
  }, [tocado, quais])
  const escolher = useCallback((id: AndarId) => setTocado({ id, em: Date.now() }), [])
  return [tocado?.id ?? comGente[vez % (comGente.length || 1)] ?? padrao, escolher] as const
}

/** O mapa na parede: só para olhar. Os botões somem quando ninguém toca. */
export function MapaDoQuadro({ vista }: { vista: Vista }) {
  const m = useMapaDeFora(vista)
  const calmo = useDescanso(12_000)
  const tela = useTelaLigada()
  const { cheia, trocar, tem } = useTelaCheia()
  const ajustesAbertos = useAjustesAbertos()
  useRecargaDaMadrugada()
  useEffect(() => {
    if (calmo) abrirAjustes(false)
  }, [calmo])
  const comGente = m.andares.filter((a) => comodosDo(m.dados, a.id).some((c) => gente(m.lista, c.id).some((q) => q.retrato.comodoAtual))).map((a) => a.id)
  const [andarId, escolher] = useRodizio(comGente, m.andares.length ? terreo(m.andares).id : ('' as AndarId))
  if (!m.andares.length) return <SemPlanta casa={vista.casa} />

  const andar = m.andares.find((a) => a.id === andarId) ?? terreo(m.andares)
  const d = new Date(m.agora)
  return (
    <div className="mapa mapa--com-casa quadro" data-calmo={calmo && !ajustesAbertos}>
      <div className="mapa__lado">
        <header className="quadro__topo">
          <h1 className="titulo">{vista.casa}</h1>
          <p className="quadro__hora"><time>{hora(m.agora)}</time> <span>{d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</span></p>
        </header>
        <Pessoas lista={m.lista} />
        <SemNoticias />
        <AvisoDeAnoNovo tema={m.tema} />
        {m.vivo && <Clima ceu={m.ceu} tema={m.tema} />}
        <div className="quadro__botoes">
          <div className="etiquetas">
            {tem && <button type="button" className="etiqueta" onClick={() => void trocar()}><IconeVerTudo />{cheia ? 'Sair da tela cheia' : 'Tela cheia'}</button>}
            <button type="button" className="etiqueta" onClick={() => abrirAjustes(true)}><IconeAjustes />Ajustes</button>
          </div>
          {tela === 'pode_apagar' && <p><small>Este aparelho pode apagar a tela. Se isso acontecer, aumente o tempo nos ajustes de tela dele.</small></p>}
          <Confirmar rotulo="Desligar este quadro" explicacao="O mapa se fecha neste aparelho. Para voltar, só com um link novo." sim="Desligar o quadro" aoConfirmar={() => sair('quadro')} />
        </div>
      </div>
      <FolhaDoMapa
        fixo
        dados={m.batizada}
        andarId={andar.id}
        nomeDoAndar={andar.nome}
        pessoas={m.lista.map(paraOMapa)}
        escolhe={false}
        aoEscolher={() => {}}
        aoTocarPessoa={() => false}
        selos={m.selos}
        voos={NENHUM}
        ceu={m.vivo ? m.ceu : null}
        tema={m.tema}
        animais={m.animais}
        aoTocarAnimal={() => {}}
        arranjo=""
        foco={null}
        seguido={null}
        aoTrocarDeAndar={escolher}
      >
        <Andares andares={m.andares} atual={andar.id} dados={m.dados} lista={m.lista} aoIr={escolher} />
      </FolhaDoMapa>
    </div>
  )
}
