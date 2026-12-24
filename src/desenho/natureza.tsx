import { curvaAberta, mancha, sorteio, type Sorteio } from './traco'
import { Traco } from './Traco'
import type { Ponto } from '../tipos'

/** Gomos de folhagem em volta de um centro, do ângulo `de` até `ate` (graus). */
function folhagem(x: number, y: number, raio: number, gomo: number, de: number, ate: number, r: Sorteio) {
  const total = Math.max(2, Math.round((((ate - de) * Math.PI) / 180) * (raio / gomo)))
  const pontos = Array.from({ length: total + 1 }, (_, i) => {
    const fechando = ate - de === 360 && i === total
    const tremor = i === 0 || fechando ? 0 : (r() - 0.5) * 0.5
    const angulo = ((de + ((ate - de) * (i + tremor)) / total) * Math.PI) / 180
    const k = raio * (fechando || i === 0 ? 1 : 0.95 + r() * 0.1)
    return { x: x + Math.cos(angulo) * k, y: y + Math.sin(angulo) * k }
  })
  return pontos
    .map((p, i) => {
      const antes = pontos[i - 1]
      if (!antes) return `M${p.x.toFixed(1)} ${p.y.toFixed(1)}`
      // Dois pontos de controle empurrados para fora arredondam o gomo.
      const fora = (q: Ponto) => {
        const d = Math.hypot(q.x - x, q.y - y) || 1
        const k = 1 + (gomo * (0.75 + r() * 0.35)) / d
        return `${(x + (q.x - x) * k).toFixed(1)} ${(y + (q.y - y) * k).toFixed(1)}`
      }
      return `C${fora(antes)} ${fora(p)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
    })
    .join('')
}

/** Copa vista de cima: gomos de folha, luz a noroeste e sombra a sudeste. */
export function Arvore({ x, y, raio, semente }: { x: number; y: number; raio: number; semente: number }) {
  const r = sorteio(semente * 104729)
  const gomo = 5 + raio * 0.2
  const copa = folhagem(x, y, raio * 0.84, gomo, 0, 360, r)
  return (
    <g>
      <path d={mancha(x + raio * 0.2, y + raio * 0.24, raio, r, 0.08)} fill="currentColor" opacity={0.2} />
      <path d={copa} fill="var(--papel-claro)" />
      <path d={copa} fill="var(--folhagem)" opacity={0.42} />
      <Traco d={copa} strokeWidth={1.5} />
      <Traco
        d={
          folhagem(x, y, raio * 0.56, gomo * 0.75, -25, 130, r) +
          folhagem(x, y, raio * 0.26, gomo * 0.6, 0, 170, r) +
          folhagem(x, y, raio * 0.5, gomo * 0.7, 195, 245, r)
        }
        strokeWidth={1.1}
        opacity={0.8}
      />
    </g>
  )
}

/** Tufinhos de capim espalhados. */
export function Capim({ pontos, semente }: { pontos: Ponto[]; semente: number }) {
  const r = sorteio(semente)
  const d = pontos
    .map(({ x, y }) =>
      [-5, 0, 5]
        .map((dx) => `M${x + dx * 0.4} ${y}q${dx * 0.3} ${-4 - r() * 3} ${dx} ${-7 - r() * 4}`)
        .join(''),
    )
    .join('')
  return <Traco d={d} strokeWidth={1.1} opacity={0.7} />
}

/** Caminho batido: duas margens finas e pedrinhas no meio. */
export function Trilha({ pontos, semente, largura = 11 }: { pontos: Ponto[]; semente: number; largura?: number }) {
  const r = sorteio(semente)
  const margem = (lado: number) =>
    curvaAberta(
      pontos.map((p, i) => {
        const a = pontos[Math.max(0, i - 1)]!
        const b = pontos[Math.min(pontos.length - 1, i + 1)]!
        const c = Math.hypot(b.x - a.x, b.y - a.y) || 1
        const k = lado * (largura + (r() - 0.5) * 3)
        return { x: p.x - ((b.y - a.y) / c) * k, y: p.y + ((b.x - a.x) / c) * k }
      }),
    )
  return (
    <g>
      <Traco d={margem(1)} strokeWidth={1.2} opacity={0.8} />
      <Traco d={margem(-1)} strokeWidth={1.2} opacity={0.8} />
    </g>
  )
}

/** A marca de presença do mapa: uma pequena chama de tinta. */
export function Chama({ x, y, cor = 'var(--tinta-lacre)' }: { x: number; y: number; cor?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={17} fill={cor} opacity={0.13} />
      <g className="chama">
        <path d="M.5-15C2-9 8-6 7.6 1.2 7.3 6 4 9 0 9-4.2 9-7.4 6-7.6 1.5-7.8-3.5-2.5-6 .5-15Z" fill={cor} />
        <path d="M.3-3.5C1-1 3.6.3 3.4 3.3 3.2 5.5 1.7 6.5 0 6.5c-1.9 0-3.3-1.2-3.4-3C-3.5 1-.8-.3.3-3.5Z" fill="var(--papel-claro)" />
      </g>
    </g>
  )
}
