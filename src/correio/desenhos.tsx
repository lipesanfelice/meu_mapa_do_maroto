/** Coruja, carta, sino e sinete. Desenhos próprios, a traço, como o resto do mapa. */
import { useMemo } from 'react'
import { mancha, sorteio } from '../desenho/traco'
import type { Tinta } from '../tipos'
import type { TipoDeSelo } from './regras'

/* ---- Ícones de botão ---- */

export const IconeCoruja = () => (
  <svg className="icone" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M7.7 5.1c1.4 1.3 2.7 1.5 4.2 1.2 2.7-.7 5.5-.7 8.2 0 1.5.3 2.8.1 4.2-1.2-.1 1.7-.2 2.9.3 4.2 2 4.3 2.1 8.8.6 12.7-1.5 3.5-4.6 5.3-9.2 5.3s-7.7-1.8-9.2-5.3C5.3 18.1 5.4 13.6 7.4 9.3c.5-1.3.4-2.5.3-4.2Z" />
    <circle cx="12" cy="11.9" r="3.5" />
    <circle cx="20" cy="11.9" r="3.5" />
    <path d="M12.2 11.8v.2M19.8 11.8v.2" strokeWidth="2.9" />
    <path d="M16 13.9l-1.2 1.9 1.2 1.9 1.2-1.9Z" />
    <path d="M6.9 16.3c2.9 2.3 3.5 5.7 2.6 9.3M25.1 16.3c-2.9 2.3-3.5 5.7-2.6 9.3M13.2 21c.7.7 1.3.7 2 0M16.9 21c.7.7 1.3.7 2 0M15 23.7c.7.7 1.3.7 2 0" />
    <path d="M12.8 27.3v2M19.2 27.3v2M4.5 29.4c7.7-.4 15.3.3 23 0" />
  </svg>
)

export const IconeSino = () => (
  <svg className="icone" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M6 23.1c3.2-2.7 2.6-6.3 3-9.6.5-4.1 3-6.8 7-6.9 4.2 0 6.7 2.8 7.1 6.8.3 3.4-.2 6.9 3 9.7-6.7.3-13.4-.2-20.1 0Z" />
    <path d="M13.3 23.2c0 2.6 1 4.1 2.8 4.1s2.7-1.6 2.7-4.1M16 6.5c-1.6-1-1.3-3.3.2-3.2 1.5.1 1.5 2.3-.2 3.2" />
  </svg>
)

/* ---- Sinete ---- */

const MARCAS: Record<TipoDeSelo, string> = {
  // Lua e uma estrela.
  dormindo: 'M2.4-6.6C-3-6.7-6.6-2.8-6 1.4-5.4 5.4-.9 7.6 3 5.8 5 4.9 6.1 3.5 6.6 1.9 2.8 3.5-.7 2-1.1-1.2-1.3-3.5.2-5.5 2.4-6.6ZM5-4.5v3M3.5-3h3',
  // Duas falas que se cruzam.
  reuniao: 'M-6.8-5.3C-4-6-.6-5.9 2.2-5.3 2.7-3.4 2.6-1.7 2.2.1-.1.5-1.6.5-3.4.3L-5.7 2.7-5.5 0C-7.2-1.3-7.2-3.5-6.8-5.3ZM4.6-2.2c1 .1 1.7.2 2.4.4.4 1.9.3 3.5-.1 5.1L5.7 3.7l.3 2.3L3.6 4C2 4.2.7 4.2-.9 3.8',
  // Uma tranca de porta.
  nao_perturbe: 'M-5.2-.6C-1.6-1 1.9-1 5.3-.6 5.6 2 5.5 4.2 5.2 6.6 1.7 6.9-1.7 6.9-5.1 6.6-5.5 4.2-5.5 1.9-5.2-.6ZM-3.3-1C-3.7-4.7-2.3-6.9.1-6.9S3.7-4.7 3.3-1M0 2v2.2',
}

/** Pingo de cera com o sinete. Centrado em 0, 0; `raio` na unidade do desenho em volta. */
export function Sinete({ tipo, raio, tinta = 'lacre', semente = 3 }: { tipo?: TipoDeSelo; raio: number; tinta?: Tinta; semente?: number }) {
  const { cera, anel } = useMemo(() => {
    const r = sorteio(semente * 53 + 11)
    return { cera: mancha(0, 0, 14.5, r, 0.075, 15), anel: mancha(0, 0, 10.6, r, 0.02, 14) }
  }, [semente])
  return (
    <g className="sinete" transform={`scale(${raio / 14})`}>
      <path d={cera} fill="#000" opacity={0.22} transform="translate(1.2 2.2)" />
      <path d={cera} fill={`var(--tinta-${tinta})`} stroke="var(--tinta)" strokeWidth={0.9} />
      <path d={anel} className="sinete__sulco" strokeWidth={0.9} opacity={0.6} />
      {tipo ? (
        <path d={MARCAS[tipo]} className="sinete__sulco" strokeWidth={1.7} />
      ) : (
        <path d="M-4.5-3.8C-1.5-2.2 1.7-2.3 4.6-3.9 5 .6 3.2 4.9.1 5-3.2 5-5 .7-4.5-3.8ZM-1.9-.4v.2M2-.4v.2" className="sinete__sulco" strokeWidth={1.5} />
      )}
    </g>
  )
}

export const Selinho = ({ tipo }: { tipo: TipoDeSelo }) => (
  <svg className="selinho" viewBox="-17 -17 34 34" aria-hidden="true"><Sinete tipo={tipo} raio={14} semente={tipo.length} /></svg>
)

/* ---- Carta ---- */

/** A carta fechada, com o lacre na cor de quem escreveu. */
export function CartaFechada({ tinta }: { tinta: Tinta }) {
  return (
    <svg className="carta-fechada" viewBox="0 0 92 64" aria-hidden="true">
      <path d="M4.5 6.2C32 5 61 5.4 87.6 6c.6 17.3.3 34.6-.2 52-27.6.7-55 .6-82.7-.1-.6-17.2-.7-34.4-.2-51.7Z" fill="var(--papel)" stroke="currentColor" strokeWidth={1.7} />
      <path d="M5 57.5C15.5 48 26 39.2 36.2 30.7M87 57.6C77 48.5 66.3 39.3 56 30.8" stroke="currentColor" strokeWidth={1.1} opacity={0.7} />
      <path d="M4.7 6.5C18.5 17.7 32 28.3 45.9 38.2 60 28 73.5 17.3 87.4 6.3" fill="var(--papel-claro)" stroke="currentColor" strokeWidth={1.7} />
      <g transform="translate(46 36)"><Sinete raio={11.5} tinta={tinta} /></g>
    </svg>
  )
}

/** Sino de mesa, que balança quando chega um aviso. */
export const SinoGrande = () => (
  <svg className="sino-grande" viewBox="0 0 72 72" aria-hidden="true">
    <g className="sino-grande__corpo">
      <path d="M36 12.2c-3.6-2.3-3.1-7.6.2-7.5s3.5 5.2-.2 7.5Z" fill="var(--papel)" stroke="currentColor" strokeWidth={1.7} />
      <path d="M29.6 53c.2 6 2.6 9.6 6.5 9.5 3.8 0 6.3-3.5 6.3-9.4" fill="var(--tinta-ocre)" stroke="currentColor" strokeWidth={1.7} />
      <path d="M11.6 53.3c8.7-6 6.8-14.7 7.9-22.4C20.7 20.5 26.8 12.7 36 12.6c9.4 0 15.5 7.7 16.6 18.1.8 7.9-.8 16.6 8 22.7-16.3.7-32.7.6-49-.1Z" fill="var(--papel)" stroke="currentColor" strokeWidth={2} />
      <path d="M19.8 45.7c10.8 1.3 21.7 1.3 32.5 0M26.5 22.3c-2.4 4.1-2.8 9-3 14" stroke="currentColor" strokeWidth={1.2} opacity={0.7} />
    </g>
    <path d="M6.5 23c-2.2 4.5-2.3 9-.4 13.5M65.5 23c2.3 4.5 2.3 9 .5 13.5" stroke="currentColor" strokeWidth={1.5} />
  </svg>
)

/* ---- Coruja voando, vista de cima, com o bico para o alto ---- */

/** Lugar na asa, giro (0 aponta para o rabo) e comprimento de cada pena, da ponta para o corpo. */
const PENAS = [
  [34, -10, -82, 17], [33, -9.5, -66, 21], [30, -9.5, -50, 23.5], [25.5, -9, -36, 23.5], [20, -8.5, -25, 22], [14.5, -8, -16, 20], [9, -7, -9, 18.5], [4, -5, -3, 17],
] as const

const pena = (c: number) => `M-2.2 0C-4.2 ${c * 0.35}-3.9 ${c * 0.8}-2 ${c * 0.95}-1 ${c + 0.8} 1 ${c + 0.8} 2 ${c * 0.95} 3.9 ${c * 0.8} 4.2 ${c * 0.35} 2.2 0Z`

/** Uma asa, a direita, com o ombro em 0, 0. A outra é o espelho. */
const Asa = () => (
  <>
    {PENAS.map(([x, y, giro, c]) => (
      <g key={giro} transform={`translate(${x} ${y}) rotate(${giro})`}>
        <path d={pena(c)} fill="var(--papel)" stroke="currentColor" strokeWidth={1.2} />
        <path d={`M0 ${c * 0.45}V${c * 0.86}`} stroke="currentColor" strokeWidth={0.8} opacity={0.6} />
      </g>
    ))}
    <path d="M-1-8.5C9-16.5 23-19.5 35-14 38.5-12 38.5-8 35-6.5 30-4.5 27-1 21.5 0 15 1.5 9 3.5 3.5 4-1 4.5-3-6-1-8.5Z" fill="var(--papel-claro)" stroke="currentColor" strokeWidth={1.5} />
    <path d="M5-3.5c1.5 1.7 3.5 1.7 5 0 1.5 1.4 3.5 1.2 5-.6 1.5 1.3 3.6.9 5-.9M9-8.5c1.5 1.6 3.5 1.5 5-.2 1.5 1.4 3.6 1 5-.8 1.5 1.2 3.5.8 4.8-1" stroke="currentColor" strokeWidth={0.9} opacity={0.65} />
  </>
)

export function CorujaVoando({ tinta }: { tinta: Tinta }) {
  return (
    <g className="coruja-voando">
      {/* A carta, presa nas garras. */}
      <g transform="translate(0 21) rotate(-7)">
        <path d="M-10.5-7C-3.5-7.6 4-7.5 10.5-7c.4 4.7.3 9.5 0 14.2-7 .5-14 .5-21 0-.4-4.7-.4-9.5 0-14.2Z" fill="var(--papel-claro)" stroke="currentColor" strokeWidth={1.5} />
        <path d="M-10.3-6.8C-7-3.5-3.5-.5 0 2.3 3.5-.5 7-3.5 10.3-6.8" stroke="currentColor" strokeWidth={1.1} />
        <circle cy={2.5} r={3.2} fill={`var(--tinta-${tinta})`} />
      </g>
      <path d="M-7 11C-8.5 17-8 21-6 24.5-4 22-2.5 23.5-2 26-.7 23.5.8 23.5 2 26 2.6 23.3 4 22 6 24.5 8 20.5 8.5 16.5 7 11Z" fill="var(--papel)" stroke="currentColor" strokeWidth={1.6} />
      <g data-asa="1" transform="translate(5 -2)"><Asa /></g>
      <g data-asa="-1" transform="translate(-5 -2) scale(-1 1)"><Asa /></g>
      <path d="M0-14C7-14 10.5-7 10 1 9.5 9 6 15.5 0 16-6 15.5-9.5 9-10 1-10.5-7-7-14 0-14Z" fill="var(--papel)" stroke="currentColor" strokeWidth={1.7} />
      <path d="M-4.5 3.5C-3 5-1.5 5 0 3.5 1.5 5 3 5 4.5 3.5M-3 9C-1.9 10.2-.9 10.2 0 9 .9 10.2 1.9 10.2 3 9" stroke="currentColor" strokeWidth={1} opacity={0.7} />
      <path d="M-9.8-24.2C-8-22.6-6.2-22.8-4-23.6-1.4-24.3 1.4-24.3 4-23.6 6.2-22.8 8-22.6 9.8-24.2 9.6-22.2 10-21 10.6-19.4 13-11.5 7.5-6 0-6S-13-11.5-10.6-19.4C-10-21-9.6-22.2-9.8-24.2Z" fill="var(--papel-claro)" stroke="currentColor" strokeWidth={1.5} />
      <circle cx={-4.7} cy={-15.4} r={4} fill="var(--papel)" stroke="currentColor" strokeWidth={1.2} />
      <circle cx={4.7} cy={-15.4} r={4} fill="var(--papel)" stroke="currentColor" strokeWidth={1.2} />
      <circle cx={-4.4} cy={-15.6} r={1.7} fill="currentColor" />
      <circle cx={4.4} cy={-15.6} r={1.7} fill="currentColor" />
      <path d="M0-14.5l-1.5 2.7L0-9.8l1.5-2Z" fill="var(--tinta-ocre)" stroke="currentColor" strokeWidth={0.9} />
    </g>
  )
}
