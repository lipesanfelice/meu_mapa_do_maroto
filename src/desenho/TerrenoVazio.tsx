import { arco, retangulo, sorteio } from './traco'
import { Arvore, Capim, Trilha } from './natureza'
import { RosaDosVentos } from './RosaDosVentos'
import { Traco } from './DesenhoDoTraco'

const r = sorteio(411)
const estacas = [[190, 130], [470, 130], [470, 330], [190, 330]].map(([x, y]) => retangulo(x! - 5, y! - 5, 10, 10, r))
const colinas = [
  arco(120, 98, 60, 205, 330, r), arco(210, 92, 46, 215, 325, r),
  arco(520, 96, 66, 210, 335, r), arco(610, 104, 48, 210, 320, r),
].join('')

/** O lote onde a casa vai aparecer: estacas nos cantos e nada no meio. */
export function TerrenoVazio() {
  return (
    <svg
      className="ilustracao"
      viewBox="0 0 660 480"
      role="img"
      aria-label="Desenho a tinta de um terreno vazio, marcado com estacas e cercado de árvores"
    >
      <Traco d={colinas} strokeWidth={1.3} opacity={0.75} />
      <path d="M190 130H470V330H190Z" fill="var(--papel-claro)" opacity={0.55} />
      <path className="pontilhado" d="M196 130C290 128 380 132 464 130M470 136C472 200 469 270 470 324M464 330C370 332 280 328 196 330M190 324C188 260 192 190 190 136" />
      {estacas.map((d) => (
        <Traco key={d} d={d} strokeWidth={1.8} />
      ))}
      <Arvore x={72} y={180} raio={36} semente={11} />
      <Arvore x={116} y={258} raio={24} semente={12} />
      <Arvore x={58} y={330} raio={29} semente={13} />
      <Arvore x={130} y={410} raio={34} semente={14} />
      <Arvore x={574} y={190} raio={38} semente={15} />
      <Arvore x={532} y={272} raio={22} semente={16} />
      <Capim
        semente={17}
        pontos={[
          { x: 236, y: 190 }, { x: 330, y: 170 }, { x: 420, y: 208 }, { x: 268, y: 284 }, { x: 398, y: 296 },
          { x: 620, y: 260 }, { x: 212, y: 392 }, { x: 28, y: 252 }, { x: 440, y: 392 }, { x: 206, y: 452 },
        ]}
      />
      <Trilha
        semente={18}
        pontos={[{ x: 326, y: 336 }, { x: 322, y: 366 }, { x: 334, y: 398 }, { x: 330, y: 430 }, { x: 312, y: 472 }]}
      />
      <g transform="translate(562 388)">
        <RosaDosVentos />
      </g>
    </svg>
  )
}
