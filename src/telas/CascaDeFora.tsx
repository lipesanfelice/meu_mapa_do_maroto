import { useEffect, type ReactNode } from 'react'
import { FolhaDeAjustes } from '../ajustes/FolhaDeAjustes'
import { abrirAjustes, useAjustesAbertos } from '../ajustes/ajustes'
import { BordaDoMapa } from '../desenho/BordaDoMapa'

/** A folha de quem olha de fora: a mesma borda, sem a navegação da casa. */
export function CascaDeFora({ titulo, children }: { titulo: string; children: ReactNode }) {
  const ajustesAbertos = useAjustesAbertos()
  useEffect(() => {
    document.title = `${titulo} · Mapa da Casa`
    return () => abrirAjustes(false)
  }, [titulo])
  return (
    <div className="casca casca--fora">
      <BordaDoMapa />
      <main className="conteudo" tabIndex={-1}>{children}</main>
      {ajustesAbertos && <FolhaDeAjustes deFora />}
    </div>
  )
}
