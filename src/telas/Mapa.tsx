import { useState } from 'react'
import { uniao } from '../casa/geometria'
import { useLoja } from '../casa/loja'
import { caixaDoComodo, comodosDo } from '../casa/operacoes'
import { BotaoLink } from '../desenho/Botao'
import { MarcaDaPessoa, Pegadas } from '../desenho/Pegadas'
import { TerrenoVazio } from '../desenho/TerrenoVazio'
import { useTamanho } from '../desenho/useTamanho'
import { podeDesenhar, useNuvem } from '../nuvem/nuvem'
import { PlantaDoAndar } from '../planta/PlantaDoAndar'
import type { AndarId, Comodo, DadosDaCasa, Morador } from '../tipos'
import { Abrindo } from './Abrindo'
import { ondeEsta } from './moradores/Casa'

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
  const { casa, presencas, minha } = useNuvem()
  const { dados } = useLoja()
  return (
    <ul className="quem">
      {casa!.moradores.map((m) => (
        <li key={m.id}>
          <MarcaDaPessoa estilo={m.pegada} tinta={m.tinta} />
          <span>
            <strong>{m.nome}</strong>
            <small>
              {ondeEsta(presencas.find((p) => p.moradorId === m.id), dados)}
              {m.id === casa!.eu.id && minha?.invisivel && ' (só você vê)'}
            </small>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Planta só para ver, um andar por vez, com as pegadas de quem está em cada cômodo. */
function Casa({ dados }: { dados: DadosDaCasa }) {
  const { casa, presencas } = useNuvem()
  const [area, { largura, altura }] = useTamanho<SVGSVGElement>()
  const andares = dados.andares.filter((a) => comodosDo(dados, a.id).length).sort((a, b) => b.nivel - a.nivel)
  const [escolhido, setEscolhido] = useState<AndarId>()
  const andar = andares.find((a) => a.id === escolhido) ?? andares.find((a) => a.nivel === 0) ?? andares.at(-1)!
  const comodos = comodosDo(dados, andar.id)
  const c = uniao(comodos.map(caixaDoComodo))!
  const escala = Math.max(0.05, Math.min((largura - 16) / (c.l + 40), (altura - 16) / (c.a + 40), 0.9))
  const em = (comodo: Comodo) =>
    casa?.moradores.filter((m) => presencas.some((p) => p.moradorId === m.id && p.situacao === 'em_casa' && p.comodoId === comodo.id)) ?? []

  return (
    <>
      <svg ref={area} className="mapa__planta" role="img" aria-label={`Planta do ${andar.nome}`}>
        {largura > 0 && (
          <g transform={`translate(${largura / 2} ${altura / 2}) scale(${escala}) translate(${-c.x - c.l / 2} ${-c.y - c.a / 2})`}>
            <PlantaDoAndar dados={dados} andarId={andar.id} escala={escala} />
            {comodos.map((q) => <NoComodo key={q.id} comodo={q} pessoas={em(q)} escala={escala} />)}
          </g>
        )}
      </svg>
      {andares.length > 1 && (
        <div className="etiquetas mapa__andares" role="group" aria-label="Andar">
          {andares.map((a) => {
            const gente = comodosDo(dados, a.id).flatMap(em)
            return (
              <button key={a.id} type="button" className="etiqueta" aria-pressed={a.id === andar.id} onClick={() => setEscolhido(a.id)}>
                {a.nome}
                {gente.length > 0 && <small> · {gente.length === 1 ? '1 pessoa' : `${gente.length} pessoas`}</small>}
              </button>
            )
          })}
        </div>
      )}
    </>
  )
}

/** As pegadas em fileiras no pé do cômodo, encolhendo para caberem todas. */
function NoComodo({ comodo, pessoas, escala }: { comodo: Comodo; pessoas: Morador[]; escala: number }) {
  if (!pessoas.length) return null
  const { x, y, l, a } = caixaDoComodo(comodo)
  const n = pessoas.length
  let lado = Math.min(34 / escala, a * 0.42, l * 0.8)
  while (Math.ceil(n / Math.max(1, Math.floor((l - 16) / lado))) * lado > a * 0.6) lado *= 0.9
  const porLinha = Math.min(n, Math.max(1, Math.floor((l - 16) / lado)))
  return (
    <g>
      {pessoas.map((m, i) => {
        const linha = Math.floor(i / porLinha)
        const nesta = Math.min(porLinha, n - linha * porLinha)
        const px = x + l / 2 + ((i % porLinha) - (nesta - 1) / 2) * lado
        const py = y + a - 12 - lado * (linha + 0.5)
        return (
          <g key={m.id} className="presente">
            <title>{m.nome}</title>
            <circle cx={px} cy={py} r={lado * 0.48} fill="var(--papel-claro)" stroke={`var(--tinta-${m.tinta})`} strokeWidth={1.4 / escala} />
            <Pegadas x={px} y={py} tamanho={lado * 0.68} estilo={m.pegada} tinta={m.tinta} />
          </g>
        )
      })}
    </g>
  )
}
