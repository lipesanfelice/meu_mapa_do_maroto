import type { ReactNode } from 'react'
import type { Tinta } from '../tipos'
import type { Especie } from './animais'
import type { Reacao } from './reacoes'

/**
 * Animais: silhuetas em uma cor só, como um carimbo, andando para a direita. O
 * chão é y = 0, e cabem em uma caixa de 28 × 24.
 */
const SILHUETA: Record<Especie, ReactNode> = {
  gato: (
    <>
      <path d="M-9.5-9.5C-6-11.5 1-11.3 4.5-10.5 4.7-13 4.5-16 5.3-18.5 6.5-17.7 7.3-16.7 8-15.7c1.3-.3 2.6-.3 3.8 0 .8-1 1.6-1.9 2.8-2.600.6 2.400.6 4.700.2 6.6-.5 2.4-2.3 3.7-5.1 3.9-.6 2.5-.9 5.2-.8 7.9H6.6L6-5.5C3-4.6-1.5-4.5-5-5.2L-6.300.1h-2.3C-9-2.2-9.7-4.5-9.5-9.5Z" />
      <path d="M4.2-6C4.3-4 4-2 3.3 0H1.2C1.8-2 1.7-4 1.5-6ZM-5-6.5C-3.8-4.5-3.2-2.3-3.2 0h-2.2C-5.7-2-6.5-4-7.5-5.5Z" />
      <path d="M-8.8-8.5C-12-9-13.3-11.5-12.6-14.3c.5-2 1.5-3.700.6-5.7" fill="none" strokeWidth="2" />
    </>
  ),
  cachorro: (
    <>
      <path d="M-9.3-11.3C-5-12.8 1-12.6 4.3-12.3 5-15.3 6.5-17.7 9.3-17.9c2 0 3.200.8 3.9 2.3 1.300.2 2.500.8 3.3 1.700.2 1.5-.8 2.6-2.6 2.8-1.200.2-2.200.3-3.300.9C9.5-8 8.9-6.6 8.3-5.8L8.8 0H6.5L5.4-5C2.5-4.5-2-4.4-4.8-5.2L-6.2 0h-2.3L-8.6-5.5C-9.6-7-9.9-9.5-9.3-11.3Z" />
      <path d="M3.6-6 3.9 0H1.7L1-6ZM-4.5-6.5-3.2 0h-2.2L-7.5-6Z" />
      <path d="M8.8-17.3C6.4-17.3 5-15.5 5-12.3 5-10.5 6.6-9.8 7.7-11 8.8-12.5 9-15 8.8-17.3Z" className="animal__vao" />
      <path d="M-8.8-10.3C-11.5-11.5-12.8-14-12.3-16.8" fill="none" strokeWidth="2.2" />
    </>
  ),
  coelho: (
    <>
      <path d="M-8.8-6.5C-8.8-10.5-5-12.6-1-12.3 2.5-12 4.5-10.7 5.5-9.8 6-12.5 7.6-14 9.5-14c2.9 0 4.7 2 4.5 4.4-.2 2.3-2 3.7-4.7 3.7C9-4.5 8.4-2.5 7.5-1.3H10V0H4.5C3.3 0 2.5-.6 2-1.5-.5-.7-1.5 0-3 0H-6.5C-8.5-1.5-8.9-4.3-8.8-6.5Z" />
      <path d="M8.6-13C6-15.5 4.3-19 4.9-22c2.600.7 4.6 4.3 5.4 8ZM10-13.3C9.3-16.5 9.3-20 11-22.6c2.2 1.7 2.2 5.700.9 9.3Z" />
      <circle cx="-9.3" cy="-6" r="2.3" />
    </>
  ),
  passaro: (
    <>
      <path d="M-12.5-9.8C-8-10.3-5-12.8-1.5-13.5 1-14 2.3-14.5 3-16c.9-2 2.8-3 4.8-2.7 1.800.3 3 1.5 3.3 3L14-14.3 11-13.2C10.7-7.7 6.5-3.6 1-3.6-4-3.6-7-6-12.5-9.8Z" />
      <path d="M.3-4 0 0M3.4-4.5 3.6 0M-1.8 0H2M1.8 0H5.7" fill="none" strokeWidth="1.3" />
      <path d="M-6-9.5C-3-7.5 1.5-7.5 4.5-10.5" className="animal__risco" />
    </>
  ),
  tartaruga: (
    <>
      <path d="M-9.5-3.5C-9.3-9.5-5-12.8 0-12.8S8.8-9.5 9-3.5C4-2.3-4.5-2.3-9.5-3.5Z" />
      <path d="M8.5-5C10-8.5 11.5-9.8 13.3-9.6c1.800.3 2.5 1.7 2 3.2C14.6-4.4 11.8-3.3 8.7-3ZM-6.8-3.5-7.5 0H-4L-3-3ZM3-3 4 0H7.5L6.8-3.5ZM-9-4.5-12-2.3-8.8-2.8Z" />
      <path d="M-4.5-11.3C-3-8.5-3-5.8-4.3-3M4.3-11.3C3-8.5 3-5.8 4.3-3M-8.8-6.5C-3-5.5 3-5.5 8.5-6.5" className="animal__risco" />
    </>
  ),
  roedor: (
    <>
      <path d="M-9-3.5C-8.5-8-4-10.300.5-10 5.5-9.7 9.5-7 13.5-3.2 12.5-1.5 9.5-1 7.5-1L8 0H4.5L3.5-1C.5-.7-2-.7-4-1L-3.5 0H-7L-7-1.3C-8.5-1.7-9.2-2.5-9-3.5Z" />
      <circle cx="4.3" cy="-9.7" r="2.9" />
      <circle cx="4.3" cy="-9.7" r="1.2" className="animal__vao" />
      <path d="M-8.5-3C-12-2-12-5.5-14.5-5" fill="none" strokeWidth="1.3" />
    </>
  ),
}

const OLHO: Record<Especie, [number, number]> = { gato: [11.3, -12.7], cachorro: [11, -14.7], coelho: [10.9, -10.4], passaro: [8, -15.7], tartaruga: [13.5, -7.5], roedor: [9, -5.4] }

/** `altura`: a da caixa inteira, na unidade do desenho em volta. */
export function DesenhoDoAnimal({ especie, tinta, altura }: { especie: Especie; tinta: Tinta; altura: number }) {
  const [x, y] = OLHO[especie]
  const cor = `var(--tinta-${tinta})`
  return (
    <g className="animal__tinta" transform={`scale(${altura / 24})`} fill={cor} stroke={cor}>
      {SILHUETA[especie]}
      <circle cx={x} cy={y} r={1} className="animal__vao" />
    </g>
  )
}

export const FichaDoAnimal = ({ especie, tinta }: { especie: Especie; tinta: Tinta }) => (
  <svg className="marca" viewBox="-17 -27 34 32" aria-hidden="true"><DesenhoDoAnimal especie={especie} tinta={tinta} altura={24} /></svg>
)

/** As marcas que cada um deixa ao andar, com a ponta para cima, em uma caixa de 10 × 10. */
const PATINHA: Record<Especie, ReactNode> = {
  gato: <><ellipse cy="1.8" rx="2.7" ry="2.3" /><circle cx="-3.2" cy="-.9" r="1.2" /><circle cx="-1.2" cy="-2.9" r="1.2" /><circle cx="1.2" cy="-2.9" r="1.2" /><circle cx="3.2" cy="-.9" r="1.2" /></>,
  cachorro: <><path d="M0-.5C2.5-.5 3.5 2 3 3.6 2.2 4.7-2.2 4.7-3 3.6-3.5 2-2.5-.5 0-.5Z" /><ellipse cx="-3.4" cy="-1.2" rx="1.2" ry="1.7" /><ellipse cx="-1.3" cy="-3.3" rx="1.2" ry="1.7" /><ellipse cx="1.3" cy="-3.3" rx="1.2" ry="1.7" /><ellipse cx="3.4" cy="-1.2" rx="1.2" ry="1.7" /></>,
  coelho: <><ellipse cx="-2" cy="-1.5" rx="1.4" ry="3.2" /><ellipse cx="2" cy="-1.5" rx="1.4" ry="3.2" /><circle cx="0" cy="3.5" r="1.2" /></>,
  passaro: <path d="M0 4V-4M0 1.5-3.2-2M0 1.5 3.2-2" fill="none" strokeWidth="1.3" />,
  tartaruga: <><ellipse cy="1" rx="2.6" ry="3" /><path d="M-1.8-2-2.6-4M0-2.4V-4.4M1.8-2 2.6-4" fill="none" strokeWidth="1.1" /></>,
  roedor: <><circle cy="1.2" r="1.5" /><path d="M-2.2-1-3-2.2M-.8-1.5-1-3M.8-1.5 1-3M2.2-1 3-2.2" fill="none" strokeWidth=".9" /></>,
}

export function Patinha({ especie, tinta, x, y, angulo, pe, altura }: { especie: Especie; tinta: Tinta; x: number; y: number; angulo: number; pe: 1 | -1; altura: number }) {
  const cor = `var(--tinta-${tinta})`
  return (
    <g className="animal__tinta" transform={`translate(${x} ${y}) rotate(${angulo + pe * 6}) scale(${altura / 10})`} fill={cor} stroke={cor} strokeWidth={0}>
      {PATINHA[especie]}
    </g>
  )
}

/** Vela em um pires, em uma caixa de 12 × 20 a partir de 0, 0. */
export const Vela = () => (
  <g className="vela">
    <path d="M.8 17.2C3 16.5 9 16.5 11.2 17.2 10.5 19.3 8.5 20 6 20S1.5 19.300.8 17.2Z" fill="var(--papel-escuro)" stroke="currentColor" strokeWidth={0.9} />
    <path d="M3.6 8.5C4.5 8 7.6 8 8.5 8.5L8.6 17.3C7.5 17.8 4.5 17.8 3.5 17.3Z" fill="var(--papel-claro)" stroke="currentColor" strokeWidth={0.9} />
    <path d="M3.6 9C4 10.5 3.9 12 4.6 12.6 5.2 12 5 10.8 5.3 10" stroke="currentColor" strokeWidth={0.7} />
    <path d="M6.05 8.2V6" stroke="currentColor" strokeWidth={0.9} />
    <g className="vela__chama">
      <path d="M6 7.2C3.7 6.5 3.7 4.2 4.9 2.7 5.6 1.8 6 1 6.1-.2 7.3 1.2 8.5 3 8.3 4.8 8.2 6.3 7.3 7.2 6 7.2Z" fill="#e9a21b" stroke="var(--tinta-lacre)" strokeWidth={0.7} />
      <path d="M6 6.7C5 6.3 5.1 5 6 3.8 6.9 5 7.1 6.2 6 6.7Z" fill="#fff3c4" />
    </g>
  </g>
)

/* ---- Reações ---- */

interface Parte {
  /** Onde nasce, em uma caixa de 60 × 40 com a fonte em 0, 0. */
  x: number
  y: number
  o: ReactNode
}

const estrela = (r: number) => `M0-${r}Q${r * 0.14}-${r * 0.14} ${r} 0 ${r * 0.14} ${r * 0.14} 0 ${r} -${r * 0.14} ${r * 0.14}-${r} 0-${r * 0.14}-${r * 0.14} 0-${r}Z`
const Estrela = ({ r }: { r: number }) => <path d={estrela(r)} fill="var(--tinta-ocre)" />
const folha = <path d="M0-5C4-3 4 2.5 0 5.5-4 2.5-4-3 0-5ZM0-3V7" fill="var(--folhagem)" fillOpacity={0.7} stroke="currentColor" strokeWidth={0.9} />

/** `modo`: a animação, em vivo.css. */
export const REACOES: Record<Reacao, { modo: 'sobe' | 'pisca'; partes: Parte[] }> = {
  vapor: {
    modo: 'sobe',
    partes: [-9, 0, 9].map((x, i) => ({ x, y: -8, o: <path d={`M0 0C-5-5 5-9 0-14S${i % 2 ? -5 : 4}-${i % 2 ? 22 : 24} 0-28`} stroke="currentColor" strokeWidth={2.2} /> })),
  },
  estrelas: {
    modo: 'pisca',
    partes: [
      { x: -34, y: -30, o: <Estrela r={9} /> }, { x: 28, y: -38, o: <Estrela r={12} /> }, { x: -6, y: -52, o: <Estrela r={7} /> }, { x: 40, y: 2, o: <Estrela r={7} /> }, { x: -44, y: 10, o: <Estrela r={6} /> },
    ],
  },
  bolhas: {
    modo: 'sobe',
    partes: [[-14, 5], [4, 7.5], [17, 4], [-3, 3.2]].map(([x, r]) => ({
      x: x!, y: -4, o: <><circle r={r} fill="var(--papel-claro)" fillOpacity={0.6} stroke="var(--tinta-anil)" strokeWidth={1.3} /><path d={`M${-r! * 0.5}-${r! * 0.35}A${r! * 0.6} ${r! * 0.6} 0 0 1 0-${r! * 0.6}`} stroke="var(--tinta-anil)" strokeWidth={1} /></>,
    })),
  },
  notas: {
    modo: 'sobe',
    partes: [
      { x: -16, y: -6, o: <path d="M2 0V-15M2-15C4-12 8-12 7-7" stroke="currentColor" strokeWidth={1.5} /> },
      { x: 3, y: -2, o: <path d="M-4 0V-14L6-16V-2" stroke="currentColor" strokeWidth={1.5} /> },
      { x: 20, y: -8, o: <path d="M2 0V-13M2-13C4-10 7-10 6-6" stroke="currentColor" strokeWidth={1.5} /> },
    ].map((p, i) => ({ ...p, o: <>{p.o}<ellipse cx={i === 1 ? -6.5 : -0.5} cy={0.5} rx={3} ry={2.2} transform="rotate(-18)" fill="currentColor" />{i === 1 && <ellipse cx={3.5} cy={0} rx={3} ry={2.2} transform="rotate(-18)" fill="currentColor" />}</> })),
  },
  papeis: {
    modo: 'sobe',
    partes: [[-18, -14], [3, 8], [20, -6]].map(([x, giro]) => ({
      x: x!, y: -8, o: <path d="M-5-7 5-7.5 5.5 6.5-5 7ZM-2.5-3.5 3-4M-2.5-.2 3-.5M-2.5 3 1 2.8" transform={`rotate(${giro})`} fill="var(--papel-claro)" stroke="currentColor" strokeWidth={1.1} />,
    })),
  },
  fumaca: {
    modo: 'sobe',
    partes: [[-13, 6], [2, 8], [15, 5]].map(([x, r]) => ({ x: x!, y: 0, o: <path d={`M-${r} 0A${r! * 0.6} ${r! * 0.6} 0 0 1-${r! * 0.3}-${r! * 0.7} ${r! * 0.6} ${r! * 0.6} 0 0 1 ${r! * 0.7}-${r! * 0.5} ${r! * 0.5} ${r! * 0.5} 0 0 1 ${r! * 0.7} ${r! * 0.4}Q0 ${r! * 0.8}-${r} 0Z`} fill="var(--papel-escuro)" fillOpacity={0.6} stroke="currentColor" strokeWidth={1.2} /> })),
  },
  folhas: { modo: 'sobe', partes: [[-20, 40], [0, -30], [19, 75]].map(([x, giro]) => ({ x: x!, y: 0, o: <g transform={`rotate(${giro})`}>{folha}</g> })) },
  vagalumes: {
    modo: 'pisca',
    partes: [[-32, -18], [18, -34], [36, 6], [-10, 14], [2, -6]].map(([x, y]) => ({ x: x!, y: y!, o: <><circle r={7} fill="#e9a21b" opacity={0.28} /><circle r={2.2} fill="#e9a21b" stroke="currentColor" strokeWidth={0.7} /></> })),
  },
  brilho: { modo: 'pisca', partes: [[-18, -10], [12, -22], [22, 8]].map(([x, y], i) => ({ x: x!, y: y!, o: <Estrela r={5 + i} /> })) },
}
