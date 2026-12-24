import { pontoDoToque } from '../abertura/Abertura'
import { useAbertura } from '../abertura/contexto'
import { abrirAjustes } from '../ajustes/ajustes'
import { useInstalacao } from '../ajustes/instalar'
import { useLoja } from '../casa/loja'
import { BotaoLink } from '../desenho/Botao'
import { PlantaIlustrada } from '../desenho/PlantaIlustrada'

export function Inicio() {
  const { recolher } = useAbertura()
  const instalacao = useInstalacao()
  const temCasa = useLoja().dados.comodos.length > 0
  return (
    <div className="tela inicio">
      <div className="inicio__texto">
        <h1 className="titulo titulo--capa">Mapa da Casa</h1>
        <p className="lide">
          Um pergaminho com os andares, os cômodos e as portas da sua casa, e um par de pegadas
          para cada pessoa que mora nela.
        </p>
        <div className="acoes">
          <BotaoLink para="/editor" estilo="cheio">{temCasa ? 'Continuar a planta' : 'Desenhar a casa'}</BotaoLink>
          <button type="button" className="ligacao" onClick={(e) => recolher(pontoDoToque(e))}>
            Recolher a tinta
          </button>
          <button type="button" className="ligacao" onClick={() => abrirAjustes(true)}>
            {instalacao === 'pronto' || instalacao === 'iphone' ? 'Instalar e ajustar' : 'Ajustes'}
          </button>
        </div>
      </div>
      <PlantaIlustrada />
    </div>
  )
}
