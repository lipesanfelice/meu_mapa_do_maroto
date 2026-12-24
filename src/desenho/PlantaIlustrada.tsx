import { arco, cantos, linha, mancha, poligono, retangulo, sorteio } from './traco'
import { Arvore, Capim, Trilha } from './natureza'
import { Pegadas } from './Pegadas'
import { RosaDosVentos } from './RosaDosVentos'
import { Traco } from './DesenhoDoTraco'

/*
 * Casa inventada, só para ilustrar a capa: cozinha (alto, à esquerda), sala
 * (alto, à direita), quarto (baixo) e um hall com escada.
 */
const r = sorteio(1897)
const seg = (x1: number, y1: number, x2: number, y2: number) =>
  linha({ x: x1, y: y1 }, { x: x2, y: y2 }, r, { tremor: 0.9 })

const paredesDeFora = [
  [110, 90, 168, 90], [232, 90, 372, 90], [448, 90, 530, 90],
  [530, 90, 530, 170], [530, 240, 530, 330],
  [530, 330, 370, 330], [370, 330, 370, 440],
  [370, 440, 334, 440], [288, 440, 190, 440], [140, 440, 110, 440],
  [110, 440, 110, 375], [110, 315, 110, 90],
].map(([a, b, c, d]) => seg(a!, b!, c!, d!))

const paredesDeDentro = [
  [290, 90, 290, 146], [290, 192, 290, 330],
  [110, 250, 290, 250],
  [250, 250, 250, 352], [250, 396, 250, 440],
  [290, 330, 312, 330], [354, 330, 370, 330],
].map(([a, b, c, d]) => seg(a!, b!, c!, d!))

const janela = (x1: number, y1: number, x2: number, y2: number) => {
  const emPe = x1 === x2
  return [-4.5, 0, 4.5]
    .map((k) => (emPe ? seg(x1 + k, y1, x2 + k, y2) : seg(x1, y1 + k, x2, y2 + k)))
    .join('')
}
const janelas =
  janela(168, 90, 232, 90) + janela(372, 90, 448, 90) + janela(530, 170, 530, 240) +
  janela(110, 315, 110, 375) + janela(140, 440, 190, 440)

const folha = (cx: number, cy: number, raio: number, de: number, ate: number) => {
  const a = (de * Math.PI) / 180
  return seg(cx, cy, cx + Math.cos(a) * raio, cy + Math.sin(a) * raio) + arco(cx, cy, raio, de, ate, r)
}
const portas =
  folha(290, 146, 44, 180, 90) + folha(312, 330, 41, 270, 360) +
  folha(250, 396, 43, 180, 270) + folha(288, 440, 45, 270, 360)

const escada = Array.from({ length: 7 }, (_, i) => seg(255, 260 + i * 10, 285, 260 + i * 10)).join('')

const cozinha =
  retangulo(118, 98, 34, 118, r) + arco(135, 118, 9, 0, 360, r) + arco(135, 142, 9, 0, 360, r) +
  retangulo(123, 170, 24, 32, r) +
  retangulo(188, 158, 62, 44, r) +
  [[204, 149], [234, 149], [204, 211], [234, 211]].map(([x, y]) => arco(x!, y!, 6.5, 0, 360, r)).join('')

const sala =
  // lareira, tapete, sofá, poltrona e mesinha
  retangulo(466, 98, 46, 16, r) + seg(474, 106, 504, 106) +
  poligono(cantos(368, 190, 104, 74), r) + poligono(cantos(375, 197, 90, 60), r) +
  retangulo(372, 276, 96, 26, r) + seg(420, 278, 420, 300) +
  retangulo(318, 212, 32, 34, r) +
  arco(420, 227, 15, 0, 360, r) + arco(420, 227, 10, 20, 340, r)

const quarto =
  retangulo(122, 262, 62, 88, r) + retangulo(127, 267, 24, 17, r) + retangulo(156, 267, 24, 17, r) +
  seg(122, 296, 184, 296) + seg(122, 303, 184, 303) +
  retangulo(192, 262, 22, 22, r) + arco(203, 273, 5, 0, 360, r) +
  retangulo(200, 416, 44, 18, r)

const lago = [mancha(66, 262, 30, r, 0.12, 12, 1.5), mancha(66, 262, 21, r, 0.12, 12, 1.5)]

export function PlantaIlustrada() {
  return (
    <svg
      className="ilustracao"
      viewBox="0 0 660 580"
      role="img"
      aria-label="Desenho a tinta da planta de uma casa, com jardim, lago, árvores e rosa dos ventos"
    >
      <g className="aguada">
        <path d={mancha(320, 268, 262, sorteio(5), 0.09, 20, 0.82)} opacity={0.1} />
        <path d="M110 90H530V330H370V440H110Z" fill="var(--papel-claro)" opacity={0.7} />
        <path d="M110 90H290V250H110Z" opacity={0.07} />
        <path d="M368 190H472V264H368Z" opacity={0.16} />
        <path d="M250 250H290V330H250Z" opacity={0.14} />
        <path d="M122 303H184V350H122Z" opacity={0.13} />
        <path d={lago[0]} fill="var(--tinta-azinhavre)" opacity={0.28} />
        {/* sombra da casa, a sudeste */}
        <path d="M534 100h10v244H384v110H122v-10h252V334h160Z" opacity={0.25} />
      </g>

      <Arvore x={62} y={70} raio={40} semente={1} />
      <Arvore x={48} y={160} raio={26} semente={2} />
      <Arvore x={590} y={62} raio={34} semente={3} />
      <Arvore x={612} y={140} raio={24} semente={4} />
      <Arvore x={56} y={390} raio={30} semente={5} />
      <Arvore x={96} y={504} raio={42} semente={6} />
      <Arvore x={176} y={528} raio={25} semente={7} />
      <Arvore x={425} y={386} raio={22} semente={8} />
      <Capim
        semente={9}
        pontos={[
          { x: 170, y: 50 }, { x: 330, y: 44 }, { x: 480, y: 52 }, { x: 594, y: 226 }, { x: 588, y: 312 },
          { x: 230, y: 492 }, { x: 40, y: 330 }, { x: 410, y: 548 }, { x: 452, y: 440 }, { x: 24, y: 450 },
        ]}
      />
      {lago.map((d) => (
        <Traco key={d} d={d} strokeWidth={1.3} />
      ))}
      <Trilha
        semente={10}
        pontos={[
          { x: 311, y: 448 }, { x: 314, y: 478 }, { x: 332, y: 506 },
          { x: 366, y: 524 }, { x: 390, y: 548 }, { x: 396, y: 576 },
        ]}
      />

      <Traco d={cozinha + sala + quarto} strokeWidth={1.2} opacity={0.85} />
      <Traco d={escada} strokeWidth={1.2} />
      <Traco d={janelas} strokeWidth={1.1} />
      <Traco d={portas} strokeWidth={1.2} />
      {paredesDeFora.map((d) => (
        <Traco key={d} d={d} strokeWidth={9} strokeLinecap="square" />
      ))}
      {paredesDeDentro.map((d) => (
        <Traco key={d} d={d} strokeWidth={6} strokeLinecap="square" />
      ))}

      {/* o passeio de alguém, do portão até a sala */}
      <path
        className="rota"
        d="M396 572C388 530 330 520 312 470S342 380 333 340 318 268 350 178"
      />
      <Pegadas x={352} y={160} tamanho={34} estilo="pe" tinta="lacre" />

      <g className="letra" fontSize={27}>
        <text x={170} y={237}>Cozinha</text>
        <text x={400} y={162}>Sala</text>
        <text x={130} y={394}>Quarto</text>
      </g>

      <g transform="translate(545 474)">
        <RosaDosVentos />
      </g>
    </svg>
  )
}
