import { useLoja } from '../../casa/loja'
import { comodosDo } from '../../casa/operacoes'
import { mudarInvisivel, useNuvem } from '../../nuvem/nuvem'
import { estouEmCasa, estouFora, estouNoComodo, useAgora, usePresencas } from '../../presenca/presenca'
import { descrever, retratar } from '../../presenca/regras'
import { Erro, usePedido } from './partes'

/** Conta o que falta para os outros verem. */
export function Esperando() {
  const { esperando, motivo } = usePresencas()
  return esperando && motivo ? (
    <p className="esperando" role="status">
      {motivo === 'internet' ? 'Sem internet. ' : 'O servidor não respondeu. '}
      {esperando.onde === 'etiqueta' ? 'A etiqueta foi lida' : 'Isto ficou guardado aqui'}, e envio sozinho assim que der.
    </p>
  ) : null
}

export function MinhaPresenca() {
  const { casa, invisivel } = useNuvem()
  const { dados } = useLoja()
  const { de } = usePresencas()
  const agora = useAgora()
  const { erro, rodar } = usePedido()
  const casaId = casa!.id
  const minha = de(casa!.eu.id)
  const r = retratar(minha, agora)
  const nomeDo = (id: string) => dados.comodos.find((c) => c.id === id)?.nome
  const andares = [...dados.andares].sort((a, b) => a.nivel - b.nivel).filter((a) => comodosDo(dados, a.id).length)
  // Só o que ainda vale fica marcado: o velho aparece no texto.
  const noComodo = r.comodoAtual && r.comodoId && nomeDo(r.comodoId) ? r.comodoId : null

  return (
    <section className="bloco">
      <h2>Onde você está</h2>
      <p>{r.situacao === 'desconhecida' ? 'Você ainda não disse. ' : `${primeira(descrever(minha, nomeDo, agora))}. `}Dá para tocar no cômodo no mapa ou ler a etiqueta da parede.</p>
      <div className="etiquetas" role="group" aria-label="Situação">
        <button type="button" className="etiqueta" aria-pressed={r.atual && r.situacao === 'fora'} onClick={() => rodar(() => estouFora(casaId))}>
          Fora
        </button>
        <button type="button" className="etiqueta" aria-pressed={r.atual && r.situacao === 'em_casa' && !noComodo} onClick={() => rodar(() => estouEmCasa(casaId))}>
          Em casa
        </button>
      </div>
      {andares.map((andar) => (
        <div key={andar.id} className="etiquetas" role="group" aria-label={andar.nome}>
          {andares.length > 1 && <small>{andar.nome}</small>}
          {comodosDo(dados, andar.id).map((c) => (
            <button key={c.id} type="button" className="etiqueta" aria-pressed={noComodo === c.id} onClick={() => rodar(() => estouNoComodo(casaId, c.id))}>
              {c.nome}
            </button>
          ))}
        </div>
      ))}
      <Esperando />
      {invisivel !== null && (
        <label className="chave">
          <input type="checkbox" role="switch" checked={invisivel} onChange={(e) => rodar(() => mudarInvisivel(e.target.checked))} />
          <span>
            <strong>Ficar invisível</strong>
            <small>
              {invisivel
                ? 'Ninguém vê onde você está. Para os outros, aparece "sem informação".'
                : 'Quem mora com você vê o que está marcado acima.'}
            </small>
          </span>
        </label>
      )}
      <Erro>{erro}</Erro>
    </section>
  )
}

const primeira = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
