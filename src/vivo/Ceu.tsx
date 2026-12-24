import { memo, useMemo } from 'react'
import { curvaAberta, curvaFechada, sorteio } from '../desenho/traco'
import type { Ponto } from '../tipos'
import { lua, type Fase, type Tempo } from './ceu'

interface Props {
  largura: number
  altura: number
  fase: Fase
  tempo: Tempo | null
  /** Abaixo do equador a lua cresce para o outro lado. */
  sul: boolean
  /** Muda uma vez por dia. */
  dia: number
}

const ENCOBERTO = new Set<Tempo | null>(['nublado', 'garoa', 'chuva', 'trovoada', 'neve'])

/**
 * O céu fica atrás da planta, no papel em volta da casa. É um <div>, e não parte
 * do desenho: a chuva desliza sem que o mapa seja redesenhado.
 */
export const Ceu = memo(function Ceu({ largura, altura, fase, tempo, sul, dia }: Props) {
  const aguada = useMemo(() => {
    const r = sorteio(41)
    const pontos: Ponto[] = []
    const lado = (n: number, em: (t: number) => Ponto) => {
      for (let i = 0; i < n; i++) pontos.push(em(i / n))
    }
    const borda = () => 5 + r() * 9
    const [nx, ny] = [Math.max(4, Math.round(largura / 46)), Math.max(4, Math.round(altura / 46))]
    lado(nx, (t) => ({ x: 8 + t * (largura - 16), y: borda() }))
    lado(ny, (t) => ({ x: largura - borda(), y: 8 + t * (altura - 16) }))
    lado(nx, (t) => ({ x: largura - 8 - t * (largura - 16), y: altura - borda() }))
    lado(ny, (t) => ({ x: borda(), y: altura - 8 - t * (altura - 16) }))
    return curvaFechada(pontos)
  }, [largura, altura])
  const estrelas = useMemo(() => {
    const r = sorteio(977)
    return Array.from({ length: Math.round(limite(largura * altura / 5200, 24, 110)) }, () => ({ x: 14 + r() * (largura - 28), y: 14 + r() * (altura - 28), r: 0.7 + r() * 1.5, brilha: r() < 0.16 }))
  }, [largura, altura])

  const noite = fase === 'noite'
  const coberto = ENCOBERTO.has(tempo)
  // Embaixo dos botões do alto, no canto que sobra.
  const astro = { x: largura - 42, y: Math.min(altura * 0.24, 92) }
  return (
    <div className="ceu" data-fase={fase} data-tempo={tempo ?? 'limpo'} aria-hidden="true">
      <svg className="ceu__desenho" width={largura} height={altura}>
        <defs>
          <radialGradient id="noite" r="0.75">
            <stop offset="0.2" stopColor="#3a3a52" stopOpacity={0.6} />
            <stop offset="1" stopColor="#262a44" stopOpacity={0.84} />
          </radialGradient>
          <linearGradient id="passagem-do-ceu" x2="0" y2="1">
            <stop offset="0" stopColor="#46406b" stopOpacity={0.5} />
            <stop offset="0.45" stopColor="#a5503a" stopOpacity={0.34} />
            <stop offset="1" stopColor="#d98a2b" stopOpacity={0.38} />
          </linearGradient>
        </defs>
        <path className="ceu__aguada" d={aguada} />
        <path className="ceu__beira" d={aguada} />
        {noite && !coberto && (
          <g fill="var(--papel-claro)">
            {estrelas.map((e, i) => <circle key={i} className={e.brilha ? 'ceu__estrela' : undefined} style={e.brilha ? { animationDelay: `${(i % 7) * -0.9}s` } : undefined} cx={e.x} cy={e.y} r={e.r} opacity={0.85} />)}
          </g>
        )}
        <g transform={`translate(${astro.x.toFixed(0)} ${astro.y.toFixed(0)})`} opacity={coberto ? 0.45 : 1}>
          {noite ? <Lua idade={lua(dia)} sul={sul} /> : <SolDesenhado baixo={fase !== 'dia'} />}
        </g>
        {tempo && tempo !== 'limpo' && <Nuvens tempo={tempo} largura={largura} astro={astro} />}
      </svg>
      {(tempo === 'chuva' || tempo === 'garoa' || tempo === 'trovoada') && <><i className="ceu__chuva" /><i className="ceu__chuva ceu__chuva--perto" /></>}
      {tempo === 'neve' && <><i className="ceu__neve" /><i className="ceu__neve ceu__neve--perto" /></>}
    </div>
  )
})

const limite = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

/** Um sol de mapa antigo: disco e raios retos e ondulados. */
function SolDesenhado({ baixo }: { baixo: boolean }) {
  const raios = Array.from({ length: 12 }, (_, i) => (i % 2 ? 'M0-15.5C1.8-18-1.8-20.5 0-24' : 'M-2.4-15.3 0-22.5 2.4-15.3')).map((d, i) => <path key={i} d={d} transform={`rotate(${i * 30})`} />)
  return (
    <g stroke="var(--tinta-ocre)" strokeWidth={1.3} strokeLinejoin="round" strokeLinecap="round">
      <circle r={11.5} fill={baixo ? '#d9772b' : '#e3ac3a'} fillOpacity={0.55} />
      <circle r={8.2} strokeWidth={0.8} opacity={0.7} />
      {raios}
    </g>
  )
}

function Lua({ idade, sul }: { idade: number; sul: boolean }) {
  const R = 14
  // Parte clara: meia-volta de fora mais a curva da sombra, que é meia elipse.
  const k = Math.cos(idade * 2 * Math.PI)
  const crescendo = idade < 0.5
  const clara = `M0-${R}A${R} ${R} 0 0 1 0 ${R}A${(Math.abs(k) * R).toFixed(2)} ${R} 0 0 ${k > 0 ? 0 : 1} 0-${R}Z`
  return (
    <g stroke="var(--papel-claro)">
      <circle r={R} fill="#1c2340" fillOpacity={0.5} strokeWidth={0.8} strokeOpacity={0.7} />
      <path d={clara} fill="var(--papel-claro)" strokeWidth={0.6} transform={crescendo === sul ? 'scale(-1 1)' : undefined} />
      <path d="M4-5.5a2 2 0 1 0 2.8 2M6.5 4a1.6 1.6 0 1 1-2.2-1.6" stroke="#8a7a55" strokeWidth={0.8} opacity={Math.abs(idade - 0.5) < 0.3 ? 0.7 : 0} />
    </g>
  )
}

function Nuvens({ tempo, largura, astro }: { tempo: Tempo; largura: number; astro: Ponto }) {
  if (tempo === 'neblina') {
    return (
      <g className="ceu__nuvem" fill="none" opacity={0.55}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const y = 40 + i * 62
          return <path key={i} d={curvaAberta(Array.from({ length: Math.ceil(largura / 40) + 1 }, (_, j) => ({ x: j * 40 + (i % 2) * 14, y: y + (j % 2 ? 6 : -6) })))} strokeDasharray={`${60 + i * 11} 26`} />
        })}
      </g>
    )
  }
  const poucas = tempo === 'nuvens'
  const lugares = poucas
    ? [[astro.x - 20, astro.y + 14, 0.9], [44, astro.y - 8, 0.8]]
    : [[astro.x - 14, astro.y + 6, 1.15], [46, astro.y - 6, 1.1], [largura * 0.42, astro.y - 34, 0.95], ...(largura > 560 ? [[largura * 0.7, astro.y - 16, 1.2], [largura * 0.2, astro.y - 30, 0.9]] : [])]
  return (
    <>
      {lugares.map(([x, y, k], i) => (
        <g key={i} transform={`translate(${x!.toFixed(0)} ${y!.toFixed(0)}) scale(${k})`}>
          <path className="ceu__nuvem" d="M-27 9C-34 8-34-2-26-3-27-12-14-15-10-9-7-18 8-18 10-8 17-13 27-7 24 0 32 0 32 9 25 9.5 10 11-12 10.5-27 9Z" />
          <path className="ceu__nuvem" fill="none" d="M-17 3C-13 0-8 1-6 4M3-3C7-5 12-3 13 1" opacity={0.6} />
          {tempo === 'trovoada' && i < 2 && <path d="M-2 11-8 24-2 23-6 37 7 19 1 20 5 11Z" fill="#e9a21b" stroke="var(--tinta)" strokeWidth={1.2} strokeLinejoin="round" />}
        </g>
      ))}
    </>
  )
}
