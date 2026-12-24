import { useState, type KeyboardEvent } from 'react'
import { useLocation } from 'react-router'
import { uniao } from '../casa/geometria'
import { useLoja } from '../casa/loja'
import { caixaDoComodo, comodosDo } from '../casa/operacoes'
import { BotaoLink } from '../desenho/Botao'
import { MarcaDaPessoa, Pegadas } from '../desenho/Pegadas'
import { TerrenoVazio } from '../desenho/TerrenoVazio'
import { useTamanho } from '../desenho/useTamanho'
import { podeDesenhar, useNuvem } from '../nuvem/nuvem'
import { estouNoComodo, useAgora, usePresencas } from '../presenca/presenca'
import { descrever, retratar } from '../presenca/regras'
import { PlantaDoAndar } from '../planta/PlantaDoAndar'
import type { AndarId, Comodo, ComodoId, DadosDaCasa, Morador } from '../tipos'
import { Abrindo } from './Abrindo'
import { Esperando } from './moradores/MinhaPresenca'
import { Erro, usePedido } from './moradores/partes'

export function Mapa() {
  const { dados } = useLoja()
  const nuvem = useNuvem()
  if (nuvem.planta === 'abrindo') return <Abrindo />
  const temCasa = dados.comodos.length > 0
  const desenha = podeDesenhar(nuvem)
  return (
    <div className={`tela mapa${temCasa ? ' mapa--com-casa' : ''}`}>
      <header className="cabecalho">
        <h1 className="titulo">{nuvem.casa?.nome ?? 'Mapa'}</h1>
        {!nuvem.casa && (
          <p>{temCasa ? 'A sua casa, como está no editor.' : 'A casa inteira num só olhar, com quem está em cada cômodo.'}</p>
        )}
        {temCasa && nuvem.casa && <Quem />}
      </header>
      {temCasa ? (
        <Casa key={nuvem.casa?.id} dados={dados} />
      ) : (
        <>
          <TerrenoVazio />
          <div className="vazio">
            <h2>O terreno está vazio</h2>
            <p>{desenha ? 'O mapa aparece quando a casa for desenhada.' : 'O mapa aparece aqui assim que alguém desenhar a planta.'}</p>
            {desenha && <BotaoLink para="/editor" semente={5}>Ir para o editor</BotaoLink>}
          </div>
        </>
      )}
    </div>
  )
}

/** Quem é cada par de pegadas, e onde está. */
function Quem() {
  const { casa, invisivel, semNoticias } = useNuvem()
  const { dados } = useLoja()
  const { de } = usePresencas()
  const agora = useAgora()
  return (
    <>
      <ul className="quem">
        {casa!.moradores.map((m) => (
          <li key={m.id}>
            <MarcaDaPessoa estilo={m.pegada} tinta={m.tinta} />
            <span>
              <strong>{m.nome}</strong>
              <small>
                {descrever(de(m.id), (id) => dados.comodos.find((c) => c.id === id)?.nome, agora)}
                {m.id === casa!.eu.id && invisivel && ' (só você vê)'}
              </small>
            </span>
          </li>
        ))}
      </ul>
      {semNoticias && <p className="sem-noticias" role="status">Sem internet: as pessoas podem ter mudado de lugar.</p>}
    </>
  )
}

interface NoLugar {
  pessoa: Morador
  /** false: visto por último aqui, mas a notícia já é velha. */
  atual: boolean
}

/** Planta de um andar por vez, com as pegadas de quem está em cada cômodo. Tocar em um cômodo o escolhe. */
function Casa({ dados }: { dados: DadosDaCasa }) {
  const { casa } = useNuvem()
  const { de } = usePresencas()
  const agora = useAgora()
  // Quem chega pela etiqueta já encontra o cômodo escolhido.
  const pedido = (useLocation().state as { comodoId?: ComodoId } | null)?.comodoId
  const [comodoId, setComodoId] = useState(pedido)
  const [andarId, setAndarId] = useState<AndarId | undefined>(() => dados.comodos.find((q) => q.id === pedido)?.andarId)
  const [area, { largura, altura }] = useTamanho<SVGSVGElement>()
  const andares = dados.andares.filter((a) => comodosDo(dados, a.id).length).sort((a, b) => b.nivel - a.nivel)
  const andar = andares.find((a) => a.id === andarId) ?? andares.find((a) => a.nivel === 0) ?? andares.at(-1)!
  const comodos = comodosDo(dados, andar.id)
  const escolhido = comodos.find((q) => q.id === comodoId)
  const c = uniao(comodos.map(caixaDoComodo))!
  const escala = Math.max(0.05, Math.min((largura - 16) / (c.l + 40), (altura - 16) / (c.a + 40), 0.9))
  const em = (comodo: Comodo): NoLugar[] =>
    casa?.moradores.flatMap((pessoa) => {
      const r = retratar(de(pessoa.id), agora)
      return r.comodoId === comodo.id ? [{ pessoa, atual: r.comodoAtual }] : []
    }) ?? []

  return (
    <>
      <svg ref={area} className="mapa__planta" role={casa ? 'group' : 'img'} aria-label={`Planta do ${andar.nome}`}>
        {largura > 0 && (
          <g transform={`translate(${largura / 2} ${altura / 2}) scale(${escala}) translate(${-c.x - c.l / 2} ${-c.y - c.a / 2})`}>
            <PlantaDoAndar dados={dados} andarId={andar.id} escala={escala} />
            {comodos.map((q) => <NoComodo key={q.id} comodo={q} gente={em(q)} escala={escala} />)}
            {casa && comodos.map((q) => (
              <Toque key={q.id} comodo={q} escolhido={q.id === comodoId} escala={escala} aoTocar={() => setComodoId(q.id === comodoId ? undefined : q.id)} />
            ))}
          </g>
        )}
      </svg>
      {andares.length > 1 && (
        <div className="etiquetas mapa__andares" role="group" aria-label="Andar">
          {andares.map((a) => {
            const gente = comodosDo(dados, a.id).flatMap(em).filter((g) => g.atual).length
            return (
              <button key={a.id} type="button" className="etiqueta" aria-pressed={a.id === andar.id} onClick={() => setAndarId(a.id)}>
                {a.nome}
                {gente > 0 && <small> · {gente === 1 ? '1 pessoa' : `${gente} pessoas`}</small>}
              </button>
            )
          })}
        </div>
      )}
      {casa && <EstouAqui comodo={escolhido} gente={escolhido ? em(escolhido) : []} />}
    </>
  )
}

/** Área de toque de um cômodo inteiro, também para o teclado. */
function Toque({ comodo, escolhido, escala, aoTocar }: { comodo: Comodo; escolhido: boolean; escala: number; aoTocar: () => void }) {
  const { x, y, l, a } = caixaDoComodo(comodo)
  return (
    <rect
      className="toque"
      x={x} y={y} width={l} height={a}
      strokeWidth={3 / escala}
      strokeDasharray={`${9 / escala} ${6 / escala}`}
      role="button"
      tabIndex={0}
      aria-label={comodo.nome}
      aria-pressed={escolhido}
      onClick={aoTocar}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        aoTocar()
      }}
    />
  )
}

const nomes = new Intl.ListFormat('pt-BR')

/** Escolher é um toque; dizer aos outros é o segundo. Assim, olhar o mapa não move ninguém. */
function EstouAqui({ comodo, gente }: { comodo?: Comodo; gente: NoLugar[] }) {
  const { casa, invisivel } = useNuvem()
  const { ocupado, erro, rodar } = usePedido()
  const eu = gente.find((g) => g.pessoa.id === casa!.eu.id)
  const outros = gente.filter((g) => g !== eu && g.atual).map((g) => g.pessoa.nome)
  return (
    <div className="estou-aqui">
      {comodo ? (
        <>
          <p>
            <strong>{comodo.nome}</strong>
            <span>
              {eu?.atual ? (invisivel ? 'Você está aqui, e só você vê' : 'Você está aqui') : outros.length ? '' : 'Ninguém marcado agora'}
              {outros.length > 0 && `${eu?.atual ? ', com ' : 'Aqui: '}${nomes.format(outros)}`}
            </span>
          </p>
          <button type="button" className="etiqueta etiqueta--cheia" disabled={ocupado} onClick={() => rodar(() => estouNoComodo(casa!.id, comodo.id))}>
            {eu ? 'Ainda estou aqui' : 'Estou aqui'}
          </button>
        </>
      ) : (
        <p><span>Toque em um cômodo para dizer que você está nele.</span></p>
      )}
      <Erro>{erro}</Erro>
      <Esperando />
    </div>
  )
}

/** As pegadas em fileiras no pé do cômodo, encolhendo para caberem todas. */
function NoComodo({ comodo, gente, escala }: { comodo: Comodo; gente: NoLugar[]; escala: number }) {
  if (!gente.length) return null
  const { x, y, l, a } = caixaDoComodo(comodo)
  const n = gente.length
  let lado = Math.min(34 / escala, a * 0.42, l * 0.8)
  while (Math.ceil(n / Math.max(1, Math.floor((l - 16) / lado))) * lado > a * 0.6) lado *= 0.9
  const porLinha = Math.min(n, Math.max(1, Math.floor((l - 16) / lado)))
  return (
    <g>
      {gente.map(({ pessoa: m, atual }, i) => {
        const linha = Math.floor(i / porLinha)
        const nesta = Math.min(porLinha, n - linha * porLinha)
        const px = x + l / 2 + ((i % porLinha) - (nesta - 1) / 2) * lado
        const py = y + a - 12 - lado * (linha + 0.5)
        return (
          <g key={m.id} className={atual ? 'presente' : 'presente presente--velho'}>
            <circle
              cx={px} cy={py} r={lado * 0.48}
              fill="var(--papel-claro)"
              stroke={`var(--tinta-${m.tinta})`}
              strokeWidth={1.4 / escala}
              strokeDasharray={atual ? undefined : `${4 / escala} ${3 / escala}`}
            />
            <Pegadas x={px} y={py} tamanho={lado * 0.68} estilo={m.pegada} tinta={m.tinta} />
          </g>
        )
      })}
    </g>
  )
}
