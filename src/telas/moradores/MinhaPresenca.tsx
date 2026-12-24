import { useLoja } from '../../casa/loja'
import { comodosDo } from '../../casa/operacoes'
import { mudarPresenca, useNuvem } from '../../nuvem/nuvem'
import { Erro, usePedido } from './partes'

export function MinhaPresenca() {
  const { minha } = useNuvem()
  const { dados } = useLoja()
  const { erro, rodar } = usePedido()
  if (!minha) return null
  const andares = [...dados.andares].sort((a, b) => a.nivel - b.nivel).filter((a) => comodosDo(dados, a.id).length)
  const emCasa = minha.situacao === 'em_casa'
  // O cômodo pode ter sido apagado da planta: aí a pessoa só está "em casa".
  const comodo = emCasa ? dados.comodos.find((c) => c.id === minha.comodoId) : undefined

  return (
    <section className="bloco">
      <h2>Onde você está</h2>
      <div className="etiquetas" role="group" aria-label="Situação">
        <button type="button" className="etiqueta" aria-pressed={minha.situacao === 'fora'} onClick={() => rodar(() => mudarPresenca({ situacao: 'fora', comodoId: null }))}>
          Fora
        </button>
        <button type="button" className="etiqueta" aria-pressed={emCasa && !comodo} onClick={() => rodar(() => mudarPresenca({ situacao: 'em_casa', comodoId: null }))}>
          Em casa
        </button>
      </div>
      {andares.map((andar) => (
        <div key={andar.id} className="etiquetas" role="group" aria-label={andar.nome}>
          {andares.length > 1 && <small>{andar.nome}</small>}
          {comodosDo(dados, andar.id).map((c) => (
            <button key={c.id} type="button" className="etiqueta" aria-pressed={comodo?.id === c.id} onClick={() => rodar(() => mudarPresenca({ situacao: 'em_casa', comodoId: c.id }))}>
              {c.nome}
            </button>
          ))}
        </div>
      ))}
      <label className="chave">
        <input type="checkbox" role="switch" checked={minha.invisivel} onChange={(e) => rodar(() => mudarPresenca({ invisivel: e.target.checked }))} />
        <span>
          <strong>Ficar invisível</strong>
          <small>
            {minha.invisivel
              ? 'Ninguém vê onde você está. Para os outros, aparece "sem informação".'
              : 'Quem mora com você vê o que está marcado acima.'}
          </small>
        </span>
      </label>
      <Erro>{erro}</Erro>
    </section>
  )
}
