import { mancha, sorteio } from '../desenho/traco'
import { Traco } from '../desenho/Traco'

const MEDALHOES = [7, 8, 9].map((semente) => {
  const r = sorteio(semente * 31)
  return {
    semente,
    fora: mancha(70, 88, 62, r, 0.012, 22, 1.27),
    dentro: mancha(70, 88, 54, r, 0.012, 22, 1.29),
    laco: `M70 9C62-1 50 1 52 7S64 11 70 9C78-1 90 1 88 7S76 11 70 9`,
  }
})

export function Moradores() {
  return (
    <div className="tela moradores">
      <header className="cabecalho">
        <h1 className="titulo">Moradores</h1>
        <p>Cada pessoa da casa terá um nome, uma cor de tinta e uma chama no mapa.</p>
      </header>
      <div className="galeria" aria-hidden="true">
        {MEDALHOES.map((m) => (
          <svg key={m.semente} viewBox="0 -4 140 176">
            <path d={m.dentro} fill="var(--papel-claro)" opacity={0.6} />
            <Traco d={m.fora} strokeWidth={2} />
            <Traco d={m.dentro} strokeWidth={1} opacity={0.75} />
            <Traco d={m.laco} strokeWidth={1.4} />
            <path
              className="pontilhado"
              d="M70 55c12 0 18 9 17 20s-8 19-17 19-17-8-17-19 5-20 17-20ZM33 134c3-20 18-31 37-31s34 11 37 31"
            />
          </svg>
        ))}
      </div>
      <div className="vazio">
        <h2>Ninguém mora aqui ainda</h2>
        <p>Os retratos esperam pelos seus donos.</p>
      </div>
    </div>
  )
}
