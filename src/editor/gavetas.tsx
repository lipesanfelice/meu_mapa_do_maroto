import { useMemo, useState } from 'react'
import { MODELOS, MOVEIS, NOME_DO_COMODO, emMetros, type Modelo } from '../casa/catalogo'
import { casaNova, criarDoModelo } from '../casa/operacoes'
import { Botao } from '../desenho/Botao'
import { DesenhoDoMovel } from '../planta/DesenhoDoMovel'
import { PlantaDoAndar } from '../planta/PlantaDoAndar'
import {
  TIPOS_DE_COMODO,
  TIPOS_DE_MOVEL,
  type Andar,
  type AndarId,
  type Comodo,
  type TipoDeComodo,
  type TipoDeMovel,
} from '../tipos'
import { Gaveta } from './Gaveta'

export function GavetaDeModelos({ aoEscolher, aoFechar }: { aoEscolher: (m: Modelo) => void; aoFechar: () => void }) {
  return (
    <Gaveta titulo="Cômodos prontos" aoFechar={aoFechar}>
      <div className="modelos">
        {MODELOS.map((m) => (
          <button key={m.tipo} type="button" className="cartao" onClick={() => aoEscolher(m)}>
            <Miniatura modelo={m} />
            <strong>{NOME_DO_COMODO[m.tipo]}</strong>
            <span>{`${emMetros(m.l)} × ${emMetros(m.a)} m`}</span>
          </button>
        ))}
      </div>
    </Gaveta>
  )
}

function Miniatura({ modelo }: { modelo: Modelo }) {
  // O modelo desenhado pela mesma planta do editor: o que se vê é o que se ganha.
  const casa = useMemo(() => {
    const vazia = casaNova()
    const { dados } = criarDoModelo(vazia, vazia.andares[0]!.id, modelo, { x: modelo.l / 2, y: modelo.a / 2 })
    return { ...dados, comodos: dados.comodos.map((c) => ({ ...c, nome: ' ' })) }
  }, [modelo])
  const { x, y } = casa.comodos[0]!.contorno[0]!
  return (
    <svg viewBox={`${x - 25} ${y - 25} 500 450`} aria-hidden="true">
      <g transform={`translate(${(450 - modelo.l) / 2} ${(400 - modelo.a) / 2})`}>
        <PlantaDoAndar dados={casa} andarId={casa.andares[0]!.id} escala={0.28} />
      </g>
    </svg>
  )
}

export function GavetaDeMoveis({ onde, aoEscolher, aoFechar }: {
  onde: string | undefined
  aoEscolher: (t: TipoDeMovel) => void
  aoFechar: () => void
}) {
  return (
    <Gaveta titulo={onde ? `Móveis para: ${onde}` : 'Móveis'} aoFechar={aoFechar}>
      <div className="moveis">
        {TIPOS_DE_MOVEL.map((tipo) => {
          const { l, a, nome } = MOVEIS[tipo]
          // Escala comum até certo ponto: a cama continua maior que o vaso.
          const lado = Math.max(l, a, 110) + 16
          return (
            <button key={tipo} type="button" className="cartao" onClick={() => aoEscolher(tipo)}>
              <svg viewBox={`${-lado / 2} ${-lado / 2} ${lado} ${lado}`} aria-hidden="true">
                <DesenhoDoMovel tipo={tipo} x={0} y={0} giro={0} fio={lado / 48} />
              </svg>
              <span>{nome}</span>
            </button>
          )
        })}
      </div>
    </Gaveta>
  )
}

export function GavetaDoNome({ comodo, novo, aoNomear, aoFechar }: {
  comodo: Comodo
  /** Acabou de ser criado: a pergunta é outra. */
  novo: boolean
  aoNomear: (nome: string, tipo?: TipoDeComodo) => void
  aoFechar: () => void
}) {
  const [nome, setNome] = useState(novo ? '' : comodo.nome)
  return (
    <Gaveta titulo={novo ? 'Que cômodo é este?' : 'Nome do cômodo'} aoFechar={aoFechar}>
      <div className="etiquetas">
        {TIPOS_DE_COMODO.filter((t) => t !== 'outro').map((tipo) => (
          <button key={tipo} type="button" className="etiqueta" onClick={() => aoNomear(NOME_DO_COMODO[tipo], tipo)}>
            {NOME_DO_COMODO[tipo]}
          </button>
        ))}
      </div>
      <form
        className="campo"
        onSubmit={(e) => {
          e.preventDefault()
          if (nome.trim()) aoNomear(nome)
          else aoFechar()
        }}
      >
        <label htmlFor="nome-do-comodo">Ou escreva outro nome</label>
        <div className="campo__linha">
          <input
            id="nome-do-comodo"
            value={nome}
            maxLength={24}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(e) => setNome(e.target.value)}
          />
          <Botao type="submit" semente={12}>Pronto</Botao>
        </div>
      </form>
    </Gaveta>
  )
}

export function GavetaDeAndares({ andares, atual, aoIr, aoCriar, aoRenomear, aoApagar, aoFechar }: {
  andares: Andar[]
  atual: Andar
  aoIr: (id: AndarId) => void
  aoCriar: (onde: 1 | -1) => void
  aoRenomear: (nome: string) => void
  aoApagar: () => void
  aoFechar: () => void
}) {
  return (
    <Gaveta titulo="Andares" aoFechar={aoFechar}>
      <div className="andares">
        <button type="button" className="andar andar--novo" onClick={() => aoCriar(1)}>Novo andar em cima</button>
        {[...andares].sort((a, b) => b.nivel - a.nivel).map((a) => (
          <button
            key={a.id}
            type="button"
            className="andar"
            aria-current={a.id === atual.id ? 'true' : undefined}
            onClick={() => aoIr(a.id)}
          >
            {a.nome}
          </button>
        ))}
        <button type="button" className="andar andar--novo" onClick={() => aoCriar(-1)}>Novo andar embaixo</button>
      </div>
      <NomeDoAndar key={`${atual.id}${atual.nome}`} andar={atual} aoRenomear={aoRenomear} />
      {andares.length > 1 && (
        <button type="button" className="ligacao ligacao--perigo" onClick={aoApagar}>
          {`Apagar “${atual.nome}” e tudo o que há nele`}
        </button>
      )}
    </Gaveta>
  )
}

function NomeDoAndar({ andar, aoRenomear }: { andar: Andar; aoRenomear: (nome: string) => void }) {
  const [nome, setNome] = useState(andar.nome)
  return (
    <form
      className="campo"
      onSubmit={(e) => {
        e.preventDefault()
        aoRenomear(nome)
      }}
    >
      <label htmlFor="nome-do-andar">Nome deste andar</label>
      <div className="campo__linha">
        <input
          id="nome-do-andar"
          value={nome}
          maxLength={24}
          autoComplete="off"
          enterKeyHint="done"
          onChange={(e) => setNome(e.target.value)}
        />
        <Botao type="submit" semente={13} disabled={!nome.trim() || nome.trim() === andar.nome}>Renomear</Botao>
      </div>
    </form>
  )
}
