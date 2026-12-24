import { BotaoLink } from '../desenho/Botao'
import { TerrenoVazio } from '../desenho/TerrenoVazio'

export function Mapa() {
  return (
    <div className="tela mapa">
      <header className="cabecalho">
        <h1 className="titulo">Mapa</h1>
        <p>A casa inteira num só olhar, com quem está em cada cômodo.</p>
      </header>
      <TerrenoVazio />
      <div className="vazio">
        <h2>O terreno está vazio</h2>
        <p>O mapa aparece quando a casa for desenhada.</p>
        <BotaoLink para="/editor" semente={5}>Ir para o editor</BotaoLink>
      </div>
    </div>
  )
}
