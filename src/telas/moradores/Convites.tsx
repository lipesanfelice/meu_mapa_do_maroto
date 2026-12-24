import { useState } from 'react'
import { Botao } from '../../desenho/Botao'
import { cancelarConvite, convidar, useNuvem } from '../../nuvem/nuvem'
import { Erro, usePedido } from './partes'

const PRAZOS = [
  { horas: 1, nome: '1 hora' },
  { horas: 24, nome: '1 dia' },
  { horas: 168, nome: '7 dias' },
]

export const quando = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function Convites() {
  const { convites, casa } = useNuvem()
  const [horas, setHoras] = useState(24)
  const [link, setLink] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)
  const { ocupado, erro, setErro, rodar } = usePedido()

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link!)
      setCopiado(true)
    } catch {
      setErro('Não deu para copiar sozinho. Toque no link e copie.')
    }
  }

  // Fechar a janela de compartilhar também "falha"; não é erro para mostrar.
  const compartilhar = () => navigator.share({ title: casa!.nome, text: `Venha para o mapa de ${casa!.nome}:`, url: link! }).catch(() => {})

  return (
    <section className="bloco">
      <h2>Convidar moradores</h2>
      <p>Quem abrir o link pode entrar na casa até ele vencer. Mande só para quem mora com você.</p>
      {link ? (
        <div className="convite-pronto">
          <input readOnly aria-label="Link do convite" value={link} onFocus={(e) => e.target.select()} />
          <div className="etiquetas">
            {'share' in navigator && <button type="button" className="etiqueta" onClick={compartilhar}>Enviar</button>}
            <button type="button" className="etiqueta" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar'}</button>
            <button type="button" className="etiqueta" onClick={() => { setLink(null); setCopiado(false) }}>Pronto</button>
          </div>
          <small>Guarde agora: por segurança, o link não aparece de novo.</small>
        </div>
      ) : (
        <>
          <fieldset className="escolha">
            <legend>O link vale por</legend>
            {PRAZOS.map((p) => (
              <label key={p.horas} className="opcao">
                <input type="radio" name="prazo" checked={horas === p.horas} onChange={() => setHoras(p.horas)} />
                <span>{p.nome}</span>
              </label>
            ))}
          </fieldset>
          <Botao semente={9} disabled={ocupado} onClick={() => rodar(async () => setLink(await convidar(horas)))}>Criar link</Botao>
        </>
      )}
      <Erro>{erro}</Erro>
      {convites.length > 0 && (
        <ul className="convites">
          {convites.map((c) => (
            <li key={c.id}>
              <span>Link aberto até {quando(c.expiraEm)}</span>
              <button type="button" className="ligacao ligacao--perigo" onClick={() => rodar(async () => {
                await cancelarConvite(c.id)
                setLink(null)
              })}>Cancelar</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
