import { memo, useMemo } from 'react'
import type { AndarId, DadosDaCasa } from '../tipos'
import { enfeitar, lugarDaArvore } from './epoca'

const CORES = ['#b3341c', '#d99a1c', '#2f7a5f', '#3b63a0']

interface Props {
  dados: DadosDaCasa
  andarId: AndarId
  /** Lado das pegadas, em cm. */
  tamanho: number
}

/** O Natal na planta: neve nas paredes, um varal de luzes em volta, guirlanda na porta da rua e árvore na sala. */
export const Festa = memo(function Festa({ dados, andarId, tamanho }: Props) {
  const { fio, lampadas, neve, guirlandas } = useMemo(() => enfeitar(dados, andarId, tamanho), [dados, andarId, tamanho])
  const k = tamanho / 100
  return (
    <g className="festa" aria-hidden="true" data-festa="natal">
      {neve.map((d) => <path key={d} d={d} fill="#fffdf6" stroke="#7d8798" strokeWidth={2.4 * k} strokeLinejoin="round" />)}
      <path d={fio} stroke="#3f7356" strokeWidth={3.6 * k} />
      {/* Dois grupos que se revezam: só duas animações, por mais luzes que haja. */}
      {[0, 1].map((vez) => (
        <g key={vez}>
          <g className={`festa__brilho festa__brilho--${vez}`}>
            {lampadas.filter((_, i) => i % 2 === vez).map((l) => <circle key={`${l.x},${l.y}`} cx={l.x} cy={l.y} r={30 * k} fill={CORES[l.cor]} opacity={0.4} />)}
          </g>
          {lampadas.filter((_, i) => i % 2 === vez).map((l) => (
            <g key={`${l.x},${l.y}`} transform={`translate(${l.x} ${l.y}) rotate(${l.angulo}) scale(${k * 1.55})`}>
              <path d="M0-13C6-9 6.5 0 4 5H-4C-6.5 0-6-9 0-13Z" fill={CORES[l.cor]} stroke="var(--tinta)" strokeWidth={1.6} strokeLinejoin="round" />
              <path d="M-3.6 5.5H3.6V9.5H-3.6Z" fill="#24402f" />
              <path d="M-1.8-6C-2.6-4-2.7-2-2.3 0" stroke="#fff6dc" strokeWidth={1.5} opacity={0.8} />
            </g>
          ))}
        </g>
      ))}
      {guirlandas.map((g) => <g key={`${g.x},${g.y}`} transform={`translate(${g.x} ${g.y}) scale(${k})`}><Guirlanda /></g>)}
    </g>
  )
})

/** Fica com os móveis, por baixo das paredes e dos nomes. */
export const ArvoreDeNatal = memo(function ArvoreDeNatal({ dados, andarId, tamanho }: Props) {
  const p = useMemo(() => lugarDaArvore(dados, andarId, tamanho), [dados, andarId, tamanho])
  return p && <g className="festa" data-arvore="" transform={`translate(${p.x} ${p.y}) scale(${tamanho / 82})`}><Arvore /></g>
})

const FOLHINHAS = Array.from({ length: 14 }, (_, i) => i * (360 / 14))

/** Ramos amarrados em roda, frutinhas e um laço de lacre. */
function Guirlanda() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <circle r={17} stroke="#2f5f45" strokeWidth={9} />
      {FOLHINHAS.map((a) => <path key={a} d="M0-21.5C3-25 4-26 7-26.5M0-13C-2.5-10-4-9.5-6.5-9" stroke="#24402f" strokeWidth={2.2} transform={`rotate(${a})`} />)}
      {[50, 130, 215, 305].map((a) => <circle key={a} r={2.7} cy={-17} fill="#b3341c" stroke="var(--tinta)" strokeWidth={0.8} transform={`rotate(${a})`} />)}
      <path d="M0 17C-6 11-13 12-12 18S-4 23 0 17C6 11 13 12 12 18S4 23 0 17L-6 29M0 17 6 29" fill="#b3341c" stroke="#6d1d0c" strokeWidth={2} />
    </g>
  )
}

/** Um pinheiro de três saias em um vaso, com bolas e uma estrela de oito pontas. */
function Arvore() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx={3} cy={47} rx={26} ry={5} fill="var(--queimado)" opacity={0.22} />
      <path d="M-4 30H4V38H-4Z" fill="#6b4320" stroke="var(--tinta)" strokeWidth={1.4} />
      <path d="M-11 37.5C-4 39 4 39 11 37.5L8.5 48.5H-8.5Z" fill="#b3341c" stroke="var(--tinta)" strokeWidth={1.6} />
      <path d="M0 2C6 14 17 24 30 30 24 33 19 31 14 32.5 8 34 5 31 0 32.5-6 34-9 31-14 32.5-20 33.5-24 32-30 30-17 24-6 14 0 2Z" fill="#3b7355" stroke="var(--tinta)" strokeWidth={1.6} />
      <path d="M0-17C5-6 13 3 23 9 18 12 14 10 10 11.5 5 13 4 10 0 11.5-5 13-7 10-11 11.5-15 12.5-18 11-23 9-13 3-5-6 0-17Z" fill="#457f60" stroke="var(--tinta)" strokeWidth={1.6} />
      <path d="M0-37C4-27 9-20 16-14 12-11 8-13 5-11.5 2-10.5-2-10.5-5-11.5-9-13-12-11-16-14-9-20-4-27 0-37Z" fill="#528d6c" stroke="var(--tinta)" strokeWidth={1.6} />
      <path d="M-10-14C-3-10 5-12 11-17M-16 8C-6 13 8 10 17 4M-22 29C-8 32 10 28 23 23" stroke="#e3ac3a" strokeWidth={1.6} />
      {[[-6, -20, 0], [5, -8, 3], [-9, 2, 1], [10, 9, 0], [-14, 21, 3], [2, 20, 0], [16, 26, 1]].map(([x, y, c]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r={3.2} fill={CORES[c!]} stroke="var(--tinta)" strokeWidth={0.9} />
      ))}
      <path className="festa__estrela" d="M0-51 1.9-43.9 8.5-46.5 4.6-40.4 11-37 4-36.4 5.6-29.5 0-34-5.6-29.5-4-36.4-11-37-4.6-40.4-8.5-46.5-1.9-43.9Z" fill="#e9b93a" stroke="var(--tinta)" strokeWidth={1.3} />
    </g>
  )
}

/** Neve de enfeite, atrás da planta, com os mesmos flocos do céu. */
export const NeveDeEnfeite = () => (
  <div className="nevada" aria-hidden="true" data-neve="enfeite">
    <i className="ceu__neve" />
    <i className="ceu__neve ceu__neve--perto" />
  </div>
)
