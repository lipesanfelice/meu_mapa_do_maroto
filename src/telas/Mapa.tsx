import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { abrirAjustes, useAjustes, useAjustesAbertos } from '../ajustes/ajustes'
import { useLoja } from '../casa/loja'
import { comodosDo } from '../casa/operacoes'
import { abrirCorreio, useCorreio, useTelaDoCorreio } from '../correio/correio'
import { IconeCoruja, Selinho } from '../correio/desenhos'
import { NOME_DO_SELO, fechadas, hora, seloDe, type Selo } from '../correio/regras'
import { BotaoLink } from '../desenho/Botao'
import { BotaoRedondo } from '../desenho/BotaoRedondo'
import { IconeAjustes, IconeLupa } from '../desenho/icones'
import { MarcaDaPessoa } from '../desenho/Pegadas'
import { TerrenoVazio } from '../desenho/TerrenoVazio'
import { FolhaDoMapa, type Foco } from '../mapa/FolhaDoMapa'
import type { Pessoa } from '../mapa/Gente'
import { podeDesenhar, useNuvem } from '../nuvem/nuvem'
import { estouNoComodo, useAgora, usePresencas } from '../presenca/presenca'
import { descrever, retratar, type Retrato } from '../presenca/regras'
import { tocar } from '../som/sons'
import type { AndarId, Comodo, ComodoId, DadosDaCasa, Morador, MoradorId } from '../tipos'
import { explicar, ondeEsta } from '../vivo/animais'
import { descreverCeu } from '../vivo/ceu'
import { CREDITO } from '../vivo/clima'
import { comNomesMagicos } from '../vivo/nomes'
import { abrirVivo, useCeu, useVivo } from '../vivo/vivo'
import { Abrindo } from './Abrindo'
import { Esperando } from './moradores/MinhaPresenca'
import { Erro, usePedido } from './moradores/partes'

export function Mapa() {
  const { dados } = useLoja()
  const nuvem = useNuvem()
  if (nuvem.planta === 'abrindo') return <Abrindo />
  if (dados.comodos.length) return <MapaDaCasa key={nuvem.casa?.id} dados={dados} />
  const desenha = podeDesenhar(nuvem)
  return (
    <div className="tela mapa">
      <header className="cabecalho">
        <h1 className="titulo">{nuvem.casa?.nome ?? 'Mapa'}</h1>
        {!nuvem.casa && <p>A casa inteira num só olhar, com quem está em cada cômodo.</p>}
      </header>
      <TerrenoVazio />
      <div className="vazio">
        <h2>O terreno está vazio</h2>
        <p>{desenha ? 'O mapa aparece quando a casa for desenhada.' : 'O mapa aparece aqui assim que alguém desenhar a planta.'}</p>
        {desenha && <BotaoLink para="/editor" semente={5}>Ir para o editor</BotaoLink>}
      </div>
    </div>
  )
}

interface NaLista {
  morador: Morador
  retrato: Retrato
  /** "Cozinha", "fora de casa", "visto por último há 40 min: Sala"… */
  texto: string
}

const NENHUM: never[] = []

function MapaDaCasa({ dados }: { dados: DadosDaCasa }) {
  const { casa, invisivel, semNoticias } = useNuvem()
  const { de } = usePresencas()
  const agora = useAgora()
  // Quem chega pela etiqueta já encontra o cômodo escolhido.
  const pedido = (useLocation().state as { comodoId?: ComodoId } | null)?.comodoId
  const [comodoId, setComodoId] = useState(pedido)
  const [andarPedido, setAndarPedido] = useState<AndarId | undefined>(() => dados.comodos.find((q) => q.id === pedido)?.andarId)
  const [seguido, setSeguido] = useState<MoradorId | null>(null)
  const [foco, setFoco] = useState<Foco | null>(null)
  const [recadoSobre, setRecadoSobre] = useRecado<MoradorId>()
  const { parado, vivo, nomesMagicos } = useAjustes()
  const ceu = useCeu(agora, vivo)
  const { animais } = useVivo()
  const [animalId, setAnimalId] = useState<string>()
  const batizada = useMemo(() => (nomesMagicos ? comNomesMagicos(dados) : dados), [dados, nomesMagicos])
  const correio = useCorreio()
  const vencidos = correio.selos.filter((s) => s.expiraEm <= agora).length
  const selos = useMemo(() => correio.selos.filter((s) => s.expiraEm > Date.now()), [correio.selos, vencidos])

  const andares = dados.andares.filter((a) => comodosDo(dados, a.id).length).sort((a, b) => b.nivel - a.nivel)
  const andar = andares.find((a) => a.id === andarPedido) ?? andares.find((a) => a.nivel === 0) ?? andares.at(-1)!
  const escolhido = comodosDo(dados, andar.id).find((q) => q.id === comodoId)
  const nomeDo = (id: ComodoId) => dados.comodos.find((c) => c.id === id)?.nome

  const lista: NaLista[] = (casa?.moradores ?? []).map((morador) => {
    const p = de(morador.id)
    return { morador, retrato: retratar(p, agora), texto: descrever(p, nomeDo, agora) }
  })
  const pessoas: Pessoa[] = lista.map(({ morador, retrato: r }) => ({
    morador,
    alvo: { id: morador.id, onde: r.situacao === 'fora' ? 'fora' : r.comodoId, atual: r.comodoId ? r.comodoAtual : r.atual },
    vistoEm: r.desde,
  }))
  const em = (c: Comodo) => lista.filter((q) => q.retrato.comodoId === c.id)

  const irPara = useCallback((id: AndarId) => {
    setAndarPedido((antes) => {
      if (antes !== id) tocar('papel')
      return id
    })
  }, [])

  function procurar({ morador: m, retrato: r }: NaLista) {
    setAnimalId(undefined)
    if (seguido === m.id) {
      setSeguido(null)
      return setRecadoSobre(null)
    }
    setSeguido(m.id)
    const comodo = dados.comodos.find((c) => c.id === r.comodoId)
    if (comodo) {
      irPara(comodo.andarId)
      setFoco((f) => ({ comodoId: comodo.id, vez: (f?.vez ?? 0) + 1 }))
      tocar('achou')
    }
    setRecadoSobre(m.id)
  }

  // Sem ninguém caminhando, a folha vai direto ao cômodo novo de quem foi procurado.
  const daVez = lista.find((q) => q.morador.id === seguido)?.retrato.comodoId ?? null
  const antes = useRef({ seguido, daVez })
  useEffect(() => {
    const mudou = antes.current.seguido === seguido && antes.current.daVez !== daVez
    antes.current = { seguido, daVez }
    const comodo = dados.comodos.find((c) => c.id === daVez)
    if (!mudou || !seguido) return
    setRecadoSobre(seguido)
    if (!parado || !comodo) return
    irPara(comodo.andarId)
    setFoco((f) => ({ comodoId: comodo.id, vez: (f?.vez ?? 0) + 1 }))
  }, [seguido, daVez])
  // Com alguém escolhido, a etiqueta fica: é dela que sai a coruja.
  const outro = lista.find((q) => q.morador.id === seguido && seguido !== casa?.eu.id)
  const animal = vivo ? animais.find((a) => a.id === animalId) : undefined
  const sobre = animal ? undefined : outro ?? lista.find((q) => q.morador.id === recadoSobre)

  function tocarPessoa(id: MoradorId) {
    if (id === casa?.eu.id) return false
    setAnimalId(undefined)
    setSeguido(id === seguido ? null : id)
    setRecadoSobre(null)
    return true
  }

  return (
    <div className="mapa mapa--com-casa">
      <div className="mapa__lado">
        <Topo titulo={casa?.nome ?? 'Mapa'} lista={lista} euId={casa?.eu.id} invisivel={!!invisivel} seguido={seguido} aoProcurar={procurar} cartas={fechadas(correio.recados, casa?.eu.id).length} />
        {semNoticias && <p className="sem-noticias" role="status">Sem internet: as pessoas podem ter mudado de lugar.</p>}
        {casa ? (
          <EstouAqui comodo={escolhido} apelido={nomesMagicos ? escolhido?.nomeMagico : undefined} comAnimais={vivo && animais.length > 0} selo={seloDe(selos, escolhido?.id, agora)} gente={escolhido ? em(escolhido) : []} semPorta={!!escolhido && semPorta(dados, escolhido)} />
        ) : (
          <p className="mapa__sozinho">A sua casa, como está no editor. <Link to="/moradores">Convide quem mora com você</Link> para ver as pessoas aqui.</p>
        )}
        {vivo && ceu.cidade && ceu.tempo && (
          <p className="clima"><span>{descreverCeu(ceu.cidade.nome, ceu.tempo, ceu.graus)}</span> <a href={CREDITO} target="_blank" rel="noreferrer">Open-Meteo.com</a></p>
        )}
      </div>
      <FolhaDoMapa
        dados={batizada}
        andarId={andar.id}
        nomeDoAndar={andar.nome}
        pessoas={pessoas}
        escolhe={!!casa}
        comodoId={comodoId}
        aoEscolher={(id) => {
          setAnimalId(undefined)
          setComodoId(id)
        }}
        aoTocarPessoa={tocarPessoa}
        selos={selos}
        voos={correio.voos}
        ceu={vivo ? ceu : null}
        animais={vivo ? animais : NENHUM}
        animalId={animal?.id}
        aoTocarAnimal={(id) => setAnimalId(id === animalId ? undefined : id)}
        arranjo={animal?.id ?? sobre?.morador.id ?? ''}
        foco={foco}
        seguido={seguido}
        aoTrocarDeAndar={irPara}
      >
        {andares.length > 1 && (
          <div className="etiquetas mapa__andares sobre-o-mapa" role="group" aria-label="Andar">
            {andares.map((a) => {
              const n = comodosDo(dados, a.id).flatMap(em).filter((g) => g.retrato.comodoAtual).length
              return (
                <button key={a.id} type="button" className="etiqueta" aria-pressed={a.id === andar.id} onClick={() => irPara(a.id)}>
                  {a.nome}
                  {n > 0 && <span className="mapa__conta"><span aria-hidden="true">{n}</span><span className="so-leitor">, {n === 1 ? '1 pessoa' : `${n} pessoas`}</span></span>}
                </button>
              )
            })}
          </div>
        )}
        <div className="mapa__recado">
          <div className={sobre || animal ? 'sobre-o-mapa' : undefined}>
            <p role="status">
              {sobre && <span>{sobre.morador.nome}: {sobre.texto}</span>}
              {animal && <span>{explicar(animal, !!ondeEsta(animal, dados.comodos, agora)?.posto, agora)}</span>}
            </p>
            {animal && <button type="button" className="mapa__mudar" onClick={() => abrirVivo({ qual: 'animal', id: animal.id })}>Mudar</button>}
            {outro && !animal && (
              <button type="button" onClick={() => abrirCorreio({ qual: 'coruja', para: outro.morador.id })}><IconeCoruja />Mandar coruja</button>
            )}
          </div>
        </div>
      </FolhaDoMapa>
      <Novidades lista={lista} />
    </div>
  )
}

/** Um recado que some sozinho. */
function useRecado<T>() {
  const [recado, setRecado] = useState<T | null>(null)
  useEffect(() => {
    if (!recado) return
    const t = setTimeout(() => setRecado(null), 5000)
    return () => clearTimeout(t)
  }, [recado])
  return [recado, setRecado] as const
}

const semPorta = (d: DadosDaCasa, c: Comodo) => d.comodos.length > 1 && !d.portas.some((p) => p.liga.includes(c.id))

/* ---- Título, busca e quem mora aqui ---- */

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

interface PropsDoTopo {
  titulo: string
  lista: NaLista[]
  euId?: MoradorId
  invisivel: boolean
  seguido: MoradorId | null
  aoProcurar: (q: NaLista) => void
  /** Quantas cartas fechadas esperam. */
  cartas: number
}

function Topo({ titulo, lista, euId, invisivel, seguido, aoProcurar, cartas }: PropsDoTopo) {
  const [busca, setBusca] = useState('')
  const [buscando, setBuscando] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const ajustesAbertos = useAjustesAbertos()
  const correioAberto = useTelaDoCorreio() !== null
  const achados = useMemo(() => lista.filter((q) => simples(q.morador.nome).includes(simples(busca))), [lista, busca])

  const fechar = () => {
    setBusca('')
    setBuscando(false)
  }
  const aoTeclar = (e: KeyboardEvent) => {
    if (e.key === 'Escape') fechar()
    if (e.key === 'Enter' && busca && achados[0]) {
      e.preventDefault()
      if (achados[0].morador.id !== seguido) aoProcurar(achados[0])
      // Recolhe o teclado do celular, que cobriria o mapa.
      campo.current?.blur()
    }
  }

  return (
    <>
      <header className="mapa__topo" data-buscando={buscando}>
        <h1 className="titulo">{titulo}</h1>
        {lista.length > 0 && (
          <>
            <div className="busca" role="search">
              <IconeLupa />
              <input
                ref={campo}
                type="search"
                aria-label="Procurar morador"
                placeholder="Procurar morador"
                autoComplete="off"
                enterKeyHint="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                onKeyDown={aoTeclar}
              />
              <button type="button" className="ligacao busca__fechar" onClick={fechar}>Fechar</button>
            </div>
            <span className="busca__abrir">
              <BotaoRedondo
                nome="Procurar morador"
                aoTocar={() => {
                  setBuscando(true)
                  // Depois de aparecer: o iPhone só abre o teclado dentro do toque.
                  requestAnimationFrame(() => campo.current?.focus())
                }}
              >
                <IconeLupa />
              </BotaoRedondo>
            </span>
          </>
        )}
        {lista.length > 0 && (
          <span className="mapa__correio">
            <BotaoRedondo
              nome={cartas ? `Correio, ${cartas === 1 ? '1 carta fechada' : `${cartas} cartas fechadas`}` : 'Correio'}
              aberto={correioAberto}
              aoTocar={() => abrirCorreio(correioAberto ? null : { qual: 'caixa' })}
            >
              <IconeCoruja />
            </BotaoRedondo>
            {cartas > 0 && <span className="mapa__conta" aria-hidden="true"><span aria-hidden="true">{cartas}</span></span>}
          </span>
        )}
        <BotaoRedondo nome="Ajustes" aberto={ajustesAbertos} aoTocar={() => abrirAjustes(!ajustesAbertos)}><IconeAjustes /></BotaoRedondo>
      </header>
      {lista.length > 0 && (
        <ul className="quem" aria-label="Moradores">
          {achados.map((q) => (
            <li key={q.morador.id}>
              <button type="button" className="pessoa" aria-pressed={seguido === q.morador.id} onClick={() => aoProcurar(q)}>
                <MarcaDaPessoa estilo={q.morador.pegada} tinta={q.morador.tinta} />
                <span>
                  <strong>{q.morador.nome}</strong>
                  <small>
                    {q.texto}
                    {q.morador.id === euId && invisivel && ' (só você vê)'}
                  </small>
                </span>
              </button>
            </li>
          ))}
          {!achados.length && <li className="quem__ninguem" role="status">Ninguém com esse nome mora aqui.</li>}
        </ul>
      )}
    </>
  )
}

/** Conta em voz alta quem mudou de lugar. O desenho não diz nada a um leitor de tela. */
function Novidades({ lista }: { lista: NaLista[] }) {
  const [frase, setFrase] = useState('')
  const antes = useRef<Map<MoradorId, string> | null>(null)
  const chave = (q: NaLista) => `${q.retrato.situacao}|${q.retrato.comodoId}`
  const agora = lista.map((q) => `${q.morador.id}=${chave(q)}`).join()
  useEffect(() => {
    const novos = antes.current ? lista.filter((q) => antes.current!.get(q.morador.id) !== chave(q)) : []
    antes.current = new Map(lista.map((q) => [q.morador.id, chave(q)]))
    if (novos.length) setFrase(novos.map((q) => `${q.morador.nome}: ${q.texto}`).join('. '))
  }, [agora])
  return <p className="so-leitor" role="status">{frase}</p>
}

const nomes = new Intl.ListFormat('pt-BR')

/** Escolher é um toque; dizer aos outros é o segundo. Assim, olhar o mapa não move ninguém. */
function EstouAqui({ comodo, apelido, comAnimais, selo, gente, semPorta }: { comodo?: Comodo; apelido?: string; comAnimais: boolean; selo?: Selo; gente: NaLista[]; semPorta: boolean }) {
  const nuvem = useNuvem()
  const { casa, invisivel } = nuvem
  const { ocupado, erro, rodar } = usePedido()
  const eu = gente.find((g) => g.morador.id === casa!.eu.id)
  const outros = gente.filter((g) => g !== eu && g.retrato.comodoAtual).map((g) => g.morador.nome)
  const estou = eu?.retrato.comodoAtual
  return (
    <div className="estou-aqui">
      {comodo ? (
        <>
          <p>
            <strong>{apelido ?? comodo.nome}</strong>
            {apelido && <span>{comodo.nome}</span>}
            <span>
              {estou ? (invisivel ? 'Você está aqui, e só você vê' : 'Você está aqui') : outros.length ? '' : 'Ninguém marcado agora'}
              {outros.length > 0 && `${estou ? ', com ' : 'Aqui: '}${nomes.format(outros)}`}
            </span>
            {selo && <span className="estou-aqui__selo">{NOME_DO_SELO[selo.tipo]} até {hora(selo.expiraEm)}</span>}
          </p>
          <button type="button" className="redondo" aria-label={`Selo na porta: ${comodo.nome}`} title="Selo na porta" onClick={() => abrirCorreio({ qual: 'selo', comodoId: comodo.id })}>
            <Selinho tipo={selo?.tipo ?? 'nao_perturbe'} />
          </button>
          <button type="button" className="etiqueta etiqueta--cheia" disabled={ocupado} onClick={() => rodar(() => estouNoComodo(casa!.id, comodo.id))}>
            {eu ? 'Ainda estou aqui' : 'Estou aqui'}
          </button>
          {semPorta && podeDesenhar(nuvem) && (
            <p className="estou-aqui__porta">Sem porta na planta, ninguém chega aqui caminhando. <Link to="/editor">Abrir uma</Link></p>
          )}
        </>
      ) : (
        <p><span>Toque em um cômodo para dizer que você está nele.{comAnimais && <i className="so-com-altura"> Os animais são só enfeite.</i>}</span></p>
      )}
      <Erro>{erro}</Erro>
      <Esperando />
    </div>
  )
}
