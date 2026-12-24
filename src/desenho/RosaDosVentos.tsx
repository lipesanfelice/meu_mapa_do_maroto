import { arco, linha, sorteio } from './traco'
import { Traco } from './DesenhoDoTraco'

const r = sorteio(32)
const pontaEm = (graus: number, raio: number) => ({
  x: Math.cos((graus * Math.PI) / 180) * raio,
  y: Math.sin((graus * Math.PI) / 180) * raio,
})

const pontas = [45, 135, 225, 315, 0, 90, 180, 270].map((graus) => {
  const longa = graus % 90 === 0
  const bico = pontaEm(graus, longa ? 58 : 36)
  const antes = pontaEm(graus - 45, longa ? 13 : 11)
  const depois = pontaEm(graus + 45, longa ? 13 : 11)
  const triangulo = (lado: typeof bico) =>
    `M0 0L${lado.x.toFixed(1)} ${lado.y.toFixed(1)}L${bico.x.toFixed(1)} ${bico.y.toFixed(1)}Z`
  return { graus, clara: triangulo(antes), escura: triangulo(depois) }
})

const aneis = [arco(0, 0, 44, -90, 272, r, 0.7), arco(0, 0, 48, 10, 370, r, 0.7)]
const marcas = Array.from({ length: 24 }, (_, i) =>
  linha(pontaEm(i * 15, 44), pontaEm(i * 15, 48), r, { tremor: 0.2 }),
).join('')

/** Centrada em (0, 0), com raio de cerca de 80. Use dentro de um <g transform>. */
export function RosaDosVentos() {
  return (
    <g>
      {aneis.map((d) => (
        <Traco key={d} d={d} strokeWidth={1} opacity={0.8} />
      ))}
      <Traco d={marcas} strokeWidth={0.9} opacity={0.8} />
      {pontas.map((p) => (
        <g key={p.graus} strokeWidth={1}>
          <path d={p.clara} fill="var(--papel-claro)" stroke="currentColor" />
          <path d={p.escura} fill="currentColor" stroke="currentColor" />
        </g>
      ))}
      <g className="letra" fontSize={19} textAnchor="middle">
        <text y={-64}>N</text>
        <text y={78}>S</text>
        <text x={69} y={6}>L</text>
        <text x={-69} y={6}>O</text>
      </g>
    </g>
  )
}
