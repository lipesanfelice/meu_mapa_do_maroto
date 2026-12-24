import { useState } from 'react'
import { Erro } from './partes'

/** Um link recém-criado: enviar, copiar e guardar, porque ele não aparece de novo. */
export function LinkPronto({ link, rotulo, titulo, texto, aoFechar }: { link: string; rotulo: string; titulo: string; texto: string; aoFechar: () => void }) {
  const [copiado, setCopiado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopiado(true)
    } catch {
      setErro('Não deu para copiar sozinho. Toque no link e copie.')
    }
  }
  // Fechar a janela de compartilhar também "falha"; não é erro para mostrar.
  const compartilhar = () => navigator.share({ title: titulo, text: texto, url: link }).catch(() => {})
  return (
    <div className="convite-pronto">
      <input readOnly aria-label={rotulo} value={link} onFocus={(e) => e.target.select()} />
      <div className="etiquetas">
        {'share' in navigator && <button type="button" className="etiqueta" onClick={compartilhar}>Enviar</button>}
        <button type="button" className="etiqueta" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar'}</button>
        <button type="button" className="etiqueta" onClick={aoFechar}>Pronto</button>
      </div>
      <small>Guarde agora: por segurança, o link não aparece de novo.</small>
      <Erro>{erro}</Erro>
    </div>
  )
}
