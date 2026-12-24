import { pontoDoToque } from '../abertura/Abertura'
import { useAbertura } from '../abertura/contexto'
import { BotaoLink } from '../desenho/Botao'
import { PlantaIlustrada } from '../desenho/PlantaIlustrada'

export function Inicio() {
  const { recolher } = useAbertura()
  return (
    <div className="tela inicio">
      <div className="inicio__texto">
        <h1 className="titulo titulo--capa">Mapa da Casa</h1>
        <p className="lide">
          Um pergaminho com os andares, os cômodos e as portas da sua casa, e uma pequena chama para
          cada pessoa que mora nela.
        </p>
        <div className="acoes">
          <BotaoLink para="/editor" estilo="cheio">Desenhar a casa</BotaoLink>
          <button type="button" className="ligacao" onClick={(e) => recolher(pontoDoToque(e))}>
            Recolher a tinta
          </button>
        </div>
      </div>
      <PlantaIlustrada />
    </div>
  )
}
