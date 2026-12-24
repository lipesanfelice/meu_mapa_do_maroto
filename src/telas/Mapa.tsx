import { useState } from 'react'
import { uniao } from '../casa/geometria'
import { useLoja } from '../casa/loja'
import { caixaDoComodo, comodosDo } from '../casa/operacoes'
import { BotaoLink } from '../desenho/Botao'
import { TerrenoVazio } from '../desenho/TerrenoVazio'
import { useTamanho } from '../desenho/useTamanho'
import { PlantaDoAndar } from '../planta/PlantaDoAndar'
import type { AndarId, DadosDaCasa } from '../tipos'

export function Mapa() {
  const { dados } = useLoja()
  const temCasa = dados.comodos.length > 0
  return (
    <div className={`tela mapa${temCasa ? ' mapa--com-casa' : ''}`}>
      <header className="cabecalho">
        <h1 className="titulo">Mapa</h1>
        <p>{temCasa ? 'A sua casa, como está no editor.' : 'A casa inteira num só olhar, com quem está em cada cômodo.'}</p>
      </header>
      {temCasa ? (
        <Casa dados={dados} />
      ) : (
        <>
          <TerrenoVazio />
          <div className="vazio">
            <h2>O terreno está vazio</h2>
            <p>O mapa aparece quando a casa for desenhada.</p>
            <BotaoLink para="/editor" semente={5}>Ir para o editor</BotaoLink>
          </div>
        </>
      )}
    </div>
  )
}

/** Planta só para ver, um andar por vez. */
function Casa({ dados }: { dados: DadosDaCasa }) {
  const [area, { largura, altura }] = useTamanho<SVGSVGElement>()
  const andares = dados.andares.filter((a) => comodosDo(dados, a.id).length).sort((a, b) => b.nivel - a.nivel)
  const [escolhido, setEscolhido] = useState<AndarId>()
  const andar = andares.find((a) => a.id === escolhido) ?? andares.find((a) => a.nivel === 0) ?? andares.at(-1)!
  const c = uniao(comodosDo(dados, andar.id).map(caixaDoComodo))!
  const escala = Math.max(0.05, Math.min((largura - 16) / (c.l + 40), (altura - 16) / (c.a + 40), 0.9))

  return (
    <>
      <svg ref={area} className="mapa__planta" role="img" aria-label={`Planta do ${andar.nome}`}>
        {largura > 0 && (
          <g transform={`translate(${largura / 2} ${altura / 2}) scale(${escala}) translate(${-c.x - c.l / 2} ${-c.y - c.a / 2})`}>
            <PlantaDoAndar dados={dados} andarId={andar.id} escala={escala} />
          </g>
        )}
      </svg>
      {andares.length > 1 && (
        <div className="etiquetas mapa__andares" role="group" aria-label="Andar">
          {andares.map((a) => (
            <button key={a.id} type="button" className="etiqueta" aria-pressed={a.id === andar.id} onClick={() => setEscolhido(a.id)}>
              {a.nome}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
