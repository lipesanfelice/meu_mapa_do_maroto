import { useMemo } from 'react'
import { curvaFechada, mancha, sorteio } from './traco'
import { useTamanho } from './useTamanho'

/** Contorno da folha, com a borda roída pelo tempo. */
function bordaRoida(l: number, a: number, folga: number) {
  const r = sorteio(1742)
  const passo = 13
  const pontos = []
  let fundura = 0
  // Caminhada aleatória: mordidas largas com serrilha fina por cima.
  const roer = () => {
    fundura = Math.max(0, Math.min(folga * 0.8, fundura + (r() - 0.5) * folga * 0.45))
    return folga * 0.35 + fundura + (r() < 0.04 ? folga * 0.7 : 0)
  }
  for (let x = folga; x < l - folga; x += passo) pontos.push({ x, y: roer() })
  for (let y = folga; y < a - folga; y += passo) pontos.push({ x: l - roer(), y })
  for (let x = l - folga; x > folga; x -= passo) pontos.push({ x, y: a - roer() })
  for (let y = a - folga; y > folga; y -= passo) pontos.push({ x: roer(), y })
  return curvaFechada(pontos)
}

const QUEIMADO = [
  [90, 0.05],
  [54, 0.07],
  [30, 0.09],
  [14, 0.14],
  [5, 0.28],
] as const

/** O papel em si: fica parado atrás de tudo e nunca é animado. */
export function Pergaminho() {
  const [ref, { largura: l, altura: a }] = useTamanho<SVGSVGElement>()
  const estreita = l < 700

  const papel = useMemo(() => {
    if (!l || !a) return null
    const r = sorteio(88)
    const menor = Math.min(l, a)
    return {
      folha: bordaRoida(l, a, estreita ? 6 : 14),
      nodoas: [
        [0.12, 0.2, 0.3],
        [0.86, 0.7, 0.36],
        [0.62, 0.08, 0.2],
        [0.3, 0.92, 0.26],
      ].map(([x, y, raio]) => mancha(l * x!, a * y!, menor * raio!, r, 0.16, 18)),
      dobrasEmPe: estreita ? [0.5] : [0.25, 0.5, 0.75],
      dobrasDeitadas: estreita ? [0.33, 0.67] : [0.5],
    }
  }, [l, a, estreita])

  return (
    <div className="pergaminho" aria-hidden="true">
      <svg ref={ref}>
        <defs>
          <radialGradient id="papel" cx="46%" cy="40%" r="80%">
            <stop offset="0" stopColor="var(--papel-claro)" />
            <stop offset="0.55" stopColor="var(--papel)" />
            <stop offset="1" stopColor="var(--papel-escuro)" />
          </radialGradient>
          <linearGradient id="dobra-em-pe">
            <stop offset="0" stopColor="var(--queimado)" stopOpacity="0" />
            <stop offset="0.48" stopColor="var(--queimado)" stopOpacity="0.17" />
            <stop offset="0.52" stopColor="#fff6da" stopOpacity="0.5" />
            <stop offset="1" stopColor="#fff6da" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="dobra-deitada" href="#dobra-em-pe" gradientTransform="rotate(90)" />
          {papel && (
            <clipPath id="folha">
              <path d={papel.folha} />
            </clipPath>
          )}
        </defs>
        {papel && (
          <>
            <path d={papel.folha} fill="#000" opacity="0.4" transform="translate(0 5)" />
            <g clipPath="url(#folha)">
              <rect width={l} height={a} fill="url(#papel)" />
              {papel.nodoas.map((d) => (
                <path key={d} d={d} className="nodoa" />
              ))}
              {papel.dobrasEmPe.map((x) => (
                <rect key={x} className="dobra" x={l * x - 11} width={22} height={a} fill="url(#dobra-em-pe)" />
              ))}
              {papel.dobrasDeitadas.map((y) => (
                <rect key={y} className="dobra" y={a * y - 11} width={l} height={22} fill="url(#dobra-deitada)" />
              ))}
              {/* Traços largos e fracos somados: sombra de borda sem usar blur. */}
              {QUEIMADO.map(([espessura, forca]) => (
                <path
                  key={espessura}
                  d={papel.folha}
                  fill="none"
                  stroke="var(--queimado)"
                  strokeWidth={espessura * (estreita ? 0.6 : 1)}
                  opacity={forca}
                />
              ))}
            </g>
          </>
        )}
      </svg>
      <div className="pergaminho__fibra" style={{ clipPath: papel ? `path("${papel.folha}")` : 'none' }} />
    </div>
  )
}
