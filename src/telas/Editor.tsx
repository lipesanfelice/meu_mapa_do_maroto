import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ESCADA, MOVEIS, emMetros } from '../casa/catalogo'
import { GRADE, LADO_MINIMO, uniao, type Caixa } from '../casa/geometria'
import { loja, useLoja } from '../casa/loja'
import {
  andarVizinho,
  apagarAndar,
  apagarComodo,
  apagarEscada,
  apagarMovel,
  apagarPorta,
  cabe,
  caixaDaEscada,
  caixaDoComodo,
  caixaDoMovel,
  comodoEm,
  comodosDo,
  criarAndar,
  criarDoModelo,
  criarEscada,
  criarMovel,
  escadasDo,
  girarEscada,
  girarMovel,
  moverComodo,
  moverEscada,
  moverMovel,
  mudarPorta,
  redimensionarComodo,
  renomearAndar,
  renomearComodo,
  virarPorta,
} from '../casa/operacoes'
import { BotaoLink } from '../desenho/Botao'
import { Moldura } from '../desenho/Moldura'
import { TerrenoVazio } from '../desenho/TerrenoVazio'
import { useTamanho } from '../desenho/useTamanho'
import { podeDesenhar, useNuvem } from '../nuvem/nuvem'
import type { SituacaoDaPlanta } from '../nuvem/sincronia'
import type { AndarId, DadosDaCasa } from '../tipos'
import { Abrindo } from './Abrindo'
import type { Selecao } from '../editor/alvo'
import { GavetaDeAndares, GavetaDeModelos, GavetaDeMoveis, GavetaDoNome } from '../editor/gavetas'
import {
  IconeApagar,
  IconeComodo,
  IconeDesfazer,
  IconeEscada,
  IconeGirar,
  IconeMais,
  IconeMenos,
  IconeMovel,
  IconeNome,
  IconePorta,
  IconeRefazer,
  IconeVao,
  IconeVerTudo,
} from '../editor/icones'
import { Prancheta, type Rascunho } from '../editor/Prancheta'
import { ancorar, enquadrar, paraPlanta, paraTela, type Vista } from '../editor/vista'

type QualGaveta = 'modelos' | 'moveis' | 'andares' | 'nome' | 'nome-novo'

/** Espaço da folha coberto pelos botões que flutuam sobre ela. */
const margensPara = (altura: number) =>
  altura < 330 ? { cima: 100, baixo: 26, lados: 50 } : { cima: 108, baixo: 106, lados: 48 }

export function Editor() {
  const nuvem = useNuvem()
  if (nuvem.planta === 'abrindo') return <Abrindo />
  if (!podeDesenhar(nuvem)) {
    return (
      <div className="tela mapa">
        <header className="cabecalho">
          <h1 className="titulo">Editor</h1>
          <p>Quem desenha a planta desta casa é {nuvem.casa!.moradores.find((m) => m.papel === 'dono')?.nome}.</p>
        </header>
        <TerrenoVazio />
        <div className="vazio">
          <h2>Aqui você só olha</h2>
          <p>O desenho aparece no mapa assim que muda.</p>
          <BotaoLink para="/mapa" semente={5}>Ver o mapa</BotaoLink>
        </div>
      </div>
    )
  }
  // Outra casa é outra folha: zoom, andar e seleção começam de novo.
  return <Mesa key={nuvem.casa?.id} planta={nuvem.planta} />
}

const NO_BANCO: Record<SituacaoDaPlanta, string> = {
  abrindo: '',
  salva: 'salvo',
  salvando: 'salvando',
  sem_rede: 'só neste aparelho',
  conflito: 'duas versões',
}

function Mesa({ planta }: { planta: SituacaoDaPlanta | null }) {
  const { dados, passado, futuro, salvo } = useLoja()
  const [andarEscolhido, setAndarEscolhido] = useState<AndarId | null>(null)
  const [selecaoBruta, setSelecao] = useState<Selecao | null>(null)
  const [abrindoPortas, setAbrindoPortas] = useState(false)
  const [gaveta, setGaveta] = useState<QualGaveta | null>(null)
  const [vista, setVista] = useState<Vista | null>(null)
  const [rascunho, setRascunho] = useState<Rascunho | null>(null)
  const [aviso, setAviso] = useState('')
  const svg = useRef<SVGSVGElement>(null)
  const [area, tamanho] = useTamanho<HTMLDivElement>()

  // O desfazer pode levar embora o andar ou a coisa escolhida.
  const andar =
    dados.andares.find((a) => a.id === andarEscolhido) ?? dados.andares.find((a) => a.nivel === 0) ?? dados.andares[0]!
  const selecao = selecaoBruta && existe(dados, andar.id, selecaoBruta) ? selecaoBruta : null
  const comodos = comodosDo(dados, andar.id)
  const comodoEscolhido = selecao?.tipo === 'comodo' ? comodos.find((c) => c.id === selecao.id) : undefined

  /* ---- Vista ---- */

  const { largura, altura } = tamanho
  const verTudo = useCallback((d: DadosDaCasa, andarId: AndarId) => {
    if (!largura || !altura) return
    const abaixo = andarVizinho(d, andarId, -1)
    const casa = uniao([
      ...comodosDo(d, andarId).map(caixaDoComodo),
      ...(abaixo ? comodosDo(d, abaixo.id).map(caixaDoComodo) : []),
      ...escadasDo(d, andarId).map(caixaDaEscada),
    ])
    // Folha vazia: uns 8 metros de papel na largura de um celular.
    setVista(enquadrar(casa ?? { x: 0, y: 0, l: 800, a: 600 }, largura, altura, margensPara(altura), casa ? 0.9 : 0.6))
  }, [largura, altura])

  const medido = useRef(false)
  useLayoutEffect(() => {
    if (!largura || !altura || medido.current) return
    medido.current = true
    verTudo(dados, andar.id)
  }, [largura, altura, verTudo, dados, andar.id])

  /** Se o que acabou de nascer ficou fora da vista, afasta para mostrar a casa toda. */
  const garantirVisivel = (d: DadosDaCasa, caixa: Caixa) => {
    if (!vista) return
    const a = paraTela(vista, caixa)
    const b = paraTela(vista, { x: caixa.x + caixa.l, y: caixa.y + caixa.a })
    const m = margensPara(altura)
    if (a.x < 12 || a.y < m.cima - 40 || b.x > largura - 12 || b.y > altura - m.baixo + 24) verTudo(d, andar.id)
  }

  const zoom = (vezes: number) => {
    if (!vista) return
    const px = { x: largura / 2, y: altura / 2 }
    setVista(ancorar(paraPlanta(vista, px), px, vista.escala * vezes))
  }

  const meioDaVista = () => (vista ? paraPlanta(vista, { x: largura / 2, y: altura / 2 }) : { x: 0, y: 0 })

  /* ---- Mudanças ---- */

  const mudar = (novos: DadosDaCasa) => {
    setAviso('')
    loja.mudar(novos, andar.id)
  }

  const irPara = (id: AndarId, d = loja.ler().dados) => {
    setAndarEscolhido(id)
    setSelecao(null)
    setAviso('')
    if (id !== andar.id && comodosDo(d, id).length) verTudo(d, id)
  }

  const voltarNoTempo = useCallback((qual: 'desfazer' | 'refazer') => {
    const andarId = loja[qual]()
    if (!andarId) return
    setAviso('')
    setGaveta(null)
    if (loja.ler().dados.andares.some((a) => a.id === andarId)) setAndarEscolhido(andarId)
  }, [])

  const abrirGaveta = (qual: QualGaveta) => {
    setAbrindoPortas(false)
    setAviso('')
    setGaveta((g) => (g === qual ? null : qual))
  }

  const alternarPortas = () => {
    setGaveta(null)
    setAviso('')
    if (!comodos.length) return setAviso('Crie um cômodo primeiro: a porta precisa de uma parede.')
    setSelecao(null)
    setAbrindoPortas((v) => !v)
  }

  const porEscada = () => {
    setGaveta(null)
    setAbrindoPortas(false)
    const meio = meioDaVista()
    const criada = criarEscada(dados, andar.id, comodoEscolhido ?? comodoEm(dados, andar.id, meio) ?? comodos[0], meio)
    mudar(criada.dados)
    setSelecao({ tipo: 'escada', id: criada.id })
    garantirVisivel(criada.dados, caixaDaEscada(criada.dados.escadas.at(-1)!))
  }

  const porModelo: Parameters<typeof GavetaDeModelos>[0]['aoEscolher'] = (modelo) => {
    const criado = criarDoModelo(dados, andar.id, modelo, meioDaVista())
    mudar(criado.dados)
    setSelecao({ tipo: 'comodo', id: criado.id })
    setGaveta(null)
    garantirVisivel(criado.dados, caixaDoComodo(criado.dados.comodos.at(-1)!))
  }

  const comodoDosMoveis = comodoEscolhido ?? comodoDaSelecao(dados, andar.id, selecao)

  const porMovel: Parameters<typeof GavetaDeMoveis>[0]['aoEscolher'] = (tipo) => {
    const meio = meioDaVista()
    const criado = criarMovel(dados, andar.id, tipo, comodoDosMoveis ?? comodoEm(dados, andar.id, meio) ?? comodos[0], meio)
    mudar(criado.dados)
    setSelecao({ tipo: 'movel', id: criado.id })
    setGaveta(null)
    garantirVisivel(criado.dados, caixaDoMovel(criado.dados.moveis.at(-1)!))
  }

  const apagar = () => {
    if (!selecao) return
    mudar(
      selecao.tipo === 'comodo' ? apagarComodo(dados, selecao.id)
      : selecao.tipo === 'porta' ? apagarPorta(dados, selecao.id)
      : selecao.tipo === 'movel' ? apagarMovel(dados, selecao.id)
      : apagarEscada(dados, selecao.id),
    )
    setSelecao(null)
    setGaveta(null)
  }

  const girar = () => {
    if (selecao?.tipo === 'movel') mudar(girarMovel(dados, selecao.id))
    if (selecao?.tipo === 'escada') mudar(girarEscada(dados, selecao.id))
    if (selecao?.tipo === 'porta') mudar(virarPorta(dados, selecao.id))
  }

  /** Vai ao andar que a escada liga a este, criando o de cima se ainda não existir. */
  const seguirEscada = () => {
    if (selecao?.tipo !== 'escada') return
    const escada = dados.escadas.find((e) => e.id === selecao.id)
    if (!escada) return
    if (escada.andarId !== andar.id) return irPara(escada.andarId)
    const acima = andarVizinho(dados, andar.id, 1)
    if (acima) return irPara(acima.id)
    const criado = criarAndar(dados, 1)
    mudar(criado.dados)
    irPara(criado.id)
  }

  /* ---- Teclado ---- */

  useEffect(() => {
    const aoTeclar = (e: globalThis.KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.target instanceof HTMLInputElement) return
      const tecla = e.key.toLowerCase()
      if (tecla !== 'z' && tecla !== 'y') return
      e.preventDefault()
      voltarNoTempo(tecla === 'y' || e.shiftKey ? 'refazer' : 'desfazer')
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [voltarNoTempo])

  const aoTeclarNaFolha = (e: KeyboardEvent) => {
    if (!(e.target instanceof SVGSVGElement) || e.ctrlKey || e.metaKey) return
    if (e.key === 'Escape') {
      setSelecao(null)
      setAbrindoPortas(false)
      setGaveta(null)
    } else if (e.key === 'Enter') {
      const todos = itensDo(dados, andar.id)
      const i = todos.findIndex((s) => s.id === selecao?.id)
      setSelecao(todos[(i + 1) % todos.length] ?? null)
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selecao) {
      apagar()
    } else if (e.key.startsWith('Arrow') && selecao) {
      const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
      const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
      const novos = empurrar(dados, selecao, dx, dy, e.shiftKey)
      if (novos) mudar(novos)
    } else return
    e.preventDefault()
  }

  /* ---- Tela ---- */

  const vazio = !comodos.length && !rascunho && !gaveta && !abrindoPortas

  return (
    <div className="editor" data-gaveta={gaveta ?? undefined}>
      <h1 className="so-leitor">Editor da planta</h1>

      <div className="ferramentas" role="toolbar" aria-label="Adicionar à planta">
        <Ferramenta nome="Cômodos" icone={<IconeComodo />} ligada={gaveta === 'modelos'} aoTocar={() => abrirGaveta('modelos')} />
        <Ferramenta nome="Portas" icone={<IconePorta />} ligada={abrindoPortas} aoTocar={alternarPortas} />
        <Ferramenta nome="Móveis" icone={<IconeMovel />} ligada={gaveta === 'moveis'} aoTocar={() => abrirGaveta('moveis')} />
        <Ferramenta nome="Escada" icone={<IconeEscada />} aoTocar={porEscada} />
      </div>

      <div className="prancheta com-moldura" ref={area} onKeyDown={aoTeclarNaFolha}>
        <Prancheta
          svg={svg}
          dados={dados}
          andarId={andar.id}
          rascunho={rascunho}
          selecao={selecao}
          vista={vista}
          abrindoPortas={abrindoPortas}
          aoRascunhar={(r) => {
            setRascunho(r)
            if (r) setAviso('')
          }}
          aoConcluir={(novos, nova, criou) => {
            mudar(novos)
            if (abrindoPortas) return
            setSelecao(nova)
            setGaveta(criou ? 'nome-novo' : null)
          }}
          aoSelecionar={(s) => {
            setSelecao(s)
            setGaveta(null)
            setAviso('')
            if (s) setAbrindoPortas(false)
          }}
          aoVer={setVista}
          aoErrarPorta={() => setAviso('Toque mais perto de uma parede livre.')}
        />
        <Moldura estilo="simples" semente={21} />

        <div className="flutua flutua--cima">
          <button type="button" className="ficha com-moldura" aria-expanded={gaveta === 'andares'} onClick={() => abrirGaveta('andares')}>
            <Moldura semente={31} />
            <span className="ficha__nome">
              {andar.nome}
              {salvo && planta && <small>{NO_BANCO[planta]}</small>}
              {salvo && !planta && passado.length + futuro.length > 0 && <small>salvo</small>}
            </span>
            <svg className="ficha__seta" viewBox="0 0 12 8" aria-hidden="true"><path d="M1.5 1.5 6 6.3l4.6-4.9" /></svg>
          </button>
          <div className="flutua__grupo">
            <BotaoRedondo nome="Desfazer" desligado={!passado.length} aoTocar={() => voltarNoTempo('desfazer')}><IconeDesfazer /></BotaoRedondo>
            <BotaoRedondo nome="Refazer" desligado={!futuro.length} aoTocar={() => voltarNoTempo('refazer')}><IconeRefazer /></BotaoRedondo>
            <BotaoRedondo nome="Ver a casa toda" aoTocar={() => verTudo(dados, andar.id)}><IconeVerTudo /></BotaoRedondo>
          </div>
        </div>
        {!salvo && <p className="falhou" role="alert">Este aparelho não deixou salvar a planta.</p>}

        <div className="flutua flutua--zoom">
          <BotaoRedondo nome="Aproximar" aoTocar={() => zoom(1.35)}><IconeMais /></BotaoRedondo>
          <BotaoRedondo nome="Afastar" aoTocar={() => zoom(1 / 1.35)}><IconeMenos /></BotaoRedondo>
        </div>

        {vazio && (
          <div className="dica">
            <svg viewBox="0 0 180 120" aria-hidden="true">
              <path className="dica__comodo" pathLength={1} d="M22 20C70 18 110 21 158 19 160 45 157 70 159 98 110 100 70 97 21 99 23 70 20 45 22 20" />
              <g className="dica__dedo"><circle r="13" /><circle r="5" /></g>
            </svg>
            <p>
              {andar.nivel === 0 ? 'Arraste no papel para criar um cômodo.' : `Arraste no papel para criar um cômodo no ${andar.nome}.`}
              <br />
              Ou toque em <strong>Cômodos</strong> para usar um pronto.
            </p>
          </div>
        )}

        <div className="rodape" role="status">
          {aviso ? (
            <Tira titulo={aviso} />
          ) : abrindoPortas ? (
            <Tira titulo="Toque nas paredes para abrir portas">
              <Acao nome="Pronto" aoTocar={() => setAbrindoPortas(false)} />
            </Tira>
          ) : selecao && !rascunho && !gaveta ? (
            <TiraDaSelecao
              dados={dados}
              andarId={andar.id}
              selecao={selecao}
              aoRenomear={() => abrirGaveta('nome')}
              aoGirar={girar}
              aoTrocarPorta={(tipo) => selecao.tipo === 'porta' && mudar(mudarPorta(dados, selecao.id, { tipo }))}
              aoSeguirEscada={seguirEscada}
              aoApagar={apagar}
            />
          ) : null}
        </div>

        {gaveta === 'modelos' && <GavetaDeModelos aoEscolher={porModelo} aoFechar={() => setGaveta(null)} />}
        {gaveta === 'moveis' && (
          <GavetaDeMoveis onde={comodoDosMoveis?.nome} aoEscolher={porMovel} aoFechar={() => setGaveta(null)} />
        )}
        {(gaveta === 'nome' || gaveta === 'nome-novo') && comodoEscolhido && (
          <GavetaDoNome
            key={comodoEscolhido.id}
            comodo={comodoEscolhido}
            novo={gaveta === 'nome-novo'}
            aoNomear={(nome, tipo) => {
              mudar(renomearComodo(dados, comodoEscolhido.id, nome, tipo))
              setGaveta(null)
            }}
            aoFechar={() => setGaveta(null)}
          />
        )}
        {gaveta === 'andares' && (
          <GavetaDeAndares
            andares={dados.andares}
            atual={andar}
            aoIr={(id) => {
              irPara(id)
              setGaveta(null)
            }}
            aoCriar={(onde) => {
              const criado = criarAndar(dados, onde)
              mudar(criado.dados)
              irPara(criado.id)
              setGaveta(null)
            }}
            aoRenomear={(nome) => mudar(renomearAndar(dados, andar.id, nome))}
            aoApagar={() => {
              mudar(apagarAndar(dados, andar.id))
              setAndarEscolhido((andarVizinho(dados, andar.id, -1) ?? andarVizinho(dados, andar.id, 1))?.id ?? null)
              setSelecao(null)
              setGaveta(null)
            }}
            aoFechar={() => setGaveta(null)}
          />
        )}
      </div>
    </div>
  )
}

/* ---- Contas da tela ---- */

const itensDo = (d: DadosDaCasa, andarId: AndarId): Selecao[] => [
  ...comodosDo(d, andarId).map(({ id }) => ({ tipo: 'comodo', id }) as const),
  ...d.portas.filter((p) => p.andarId === andarId).map(({ id }) => ({ tipo: 'porta', id }) as const),
  ...escadasDo(d, andarId).map(({ id }) => ({ tipo: 'escada', id }) as const),
  ...d.moveis.filter((m) => m.andarId === andarId).map(({ id }) => ({ tipo: 'movel', id }) as const),
]

const existe = (d: DadosDaCasa, andarId: AndarId, s: Selecao) => itensDo(d, andarId).some((i) => i.id === s.id)

function comodoDaSelecao(d: DadosDaCasa, andarId: AndarId, s: Selecao | null) {
  const coisa =
    s?.tipo === 'movel' ? d.moveis.find((m) => m.id === s.id)
    : s?.tipo === 'escada' ? d.escadas.find((e) => e.id === s.id)
    : undefined
  return coisa && comodoEm(d, andarId, coisa.centro)
}

/** Uma seta do teclado: move ou, com Shift, muda o tamanho. null se não há espaço. */
function empurrar(d: DadosDaCasa, s: Selecao, dx: number, dy: number, tamanho: boolean): DadosDaCasa | null {
  if (s.tipo === 'comodo') {
    const comodo = d.comodos.find((c) => c.id === s.id)
    if (!comodo) return null
    const c = caixaDoComodo(comodo)
    const nova = tamanho
      ? { ...c, l: Math.max(LADO_MINIMO, c.l + dx * GRADE), a: Math.max(LADO_MINIMO, c.a + dy * GRADE) }
      : { ...c, x: c.x + dx * GRADE, y: c.y + dy * GRADE }
    if (!cabe(d, comodo.andarId, nova, s.id)) return null
    return tamanho ? redimensionarComodo(d, s.id, nova) : moverComodo(d, s.id, dx * GRADE, dy * GRADE)
  }
  if (s.tipo === 'movel') {
    const m = d.moveis.find((q) => q.id === s.id)
    return m ? moverMovel(d, s.id, { x: m.centro.x + dx * 10, y: m.centro.y + dy * 10 }, 0) : null
  }
  if (s.tipo === 'escada') {
    const e = d.escadas.find((q) => q.id === s.id)
    return e ? moverEscada(d, s.id, { x: e.centro.x + dx * 10, y: e.centro.y + dy * 10 }, 0) : null
  }
  return null
}

/* ---- Pedaços ---- */

function Ferramenta({ nome, icone, ligada, aoTocar }: { nome: string; icone: ReactNode; ligada?: boolean; aoTocar: () => void }) {
  return (
    <button type="button" className="ferramenta com-moldura" aria-pressed={ligada} onClick={aoTocar}>
      <Moldura estilo={ligada ? 'cheia' : 'simples'} semente={nome.length * 7} />
      {icone}
      <span>{nome}</span>
    </button>
  )
}

function BotaoRedondo({ nome, desligado, aoTocar, children }: { nome: string; desligado?: boolean; aoTocar: () => void; children: ReactNode }) {
  return (
    <button type="button" className="redondo" aria-label={nome} title={nome} disabled={desligado} onClick={aoTocar}>
      {children}
    </button>
  )
}

function Tira({ titulo, detalhe, children }: { titulo: string; detalhe?: string; children?: ReactNode }) {
  return (
    <div className="tira com-moldura">
      <Moldura semente={41} />
      <p className="tira__texto">
        <strong>{titulo}</strong>
        {detalhe && <span>{detalhe}</span>}
      </p>
      {children}
    </div>
  )
}

function Acao({ nome, icone, aoTocar }: { nome: string; icone?: ReactNode; aoTocar: () => void }) {
  return (
    <button type="button" className="acao" onClick={aoTocar}>
      {icone}
      <span>{nome}</span>
    </button>
  )
}

function TiraDaSelecao({ dados, andarId, selecao, aoRenomear, aoGirar, aoTrocarPorta, aoSeguirEscada, aoApagar }: {
  dados: DadosDaCasa
  andarId: AndarId
  selecao: Selecao
  aoRenomear: () => void
  aoGirar: () => void
  aoTrocarPorta: (tipo: 'porta' | 'passagem') => void
  aoSeguirEscada: () => void
  aoApagar: () => void
}) {
  const lixo = <Acao nome="Apagar" icone={<IconeApagar />} aoTocar={aoApagar} />
  if (selecao.tipo === 'comodo') {
    const comodo = dados.comodos.find((c) => c.id === selecao.id)!
    const { l, a } = caixaDoComodo(comodo)
    return (
      <Tira titulo={comodo.nome} detalhe={`${emMetros(l)} × ${emMetros(a)} m`}>
        <Acao nome="Nome" icone={<IconeNome />} aoTocar={aoRenomear} />
        {lixo}
      </Tira>
    )
  }
  if (selecao.tipo === 'porta') {
    const porta = dados.portas.find((p) => p.id === selecao.id)!
    const [de, para] = porta.liga.map((id) => dados.comodos.find((c) => c.id === id)?.nome ?? 'lado de fora')
    const aberta = porta.tipo === 'passagem'
    return (
      <Tira titulo={aberta ? 'Passagem' : 'Porta'} detalhe={`${de} e ${para}`}>
        {!aberta && <Acao nome="Virar" icone={<IconeGirar />} aoTocar={aoGirar} />}
        <Acao
          nome={aberta ? 'Pôr porta' : 'Só o vão'}
          icone={aberta ? <IconePorta /> : <IconeVao />}
          aoTocar={() => aoTrocarPorta(aberta ? 'porta' : 'passagem')}
        />
        {lixo}
      </Tira>
    )
  }
  if (selecao.tipo === 'movel') {
    const movel = dados.moveis.find((m) => m.id === selecao.id)!
    return (
      <Tira titulo={MOVEIS[movel.tipo].nome}>
        <Acao nome="Girar" icone={<IconeGirar />} aoTocar={aoGirar} />
        {lixo}
      </Tira>
    )
  }
  const escada = dados.escadas.find((e) => e.id === selecao.id)!
  const chega = escada.andarId !== andarId
  const outro = chega ? andarVizinho(dados, andarId, -1) : andarVizinho(dados, andarId, 1)
  return (
    <Tira titulo={ESCADA.nome} detalhe={outro ? `${chega ? 'desce para' : 'sobe para'}: ${outro.nome}` : undefined}>
      <Acao nome={chega ? 'Descer' : outro ? 'Subir' : 'Criar andar'} icone={<IconeEscada />} aoTocar={aoSeguirEscada} />
      <Acao nome="Girar" icone={<IconeGirar />} aoTocar={aoGirar} />
      {lixo}
    </Tira>
  )
}
