import { useMemo } from 'react'
import { encode } from 'uqr'

/**
 * QR code em um só traço. Reto e sem tremor, ao contrário do resto do mapa:
 * aqui a câmera precisa ler. O branco em volta faz parte do código.
 */
export function QrCode({ texto, titulo }: { texto: string; titulo: string }) {
  const { d, lado } = useMemo(() => {
    // Q: continua legível com até um quarto do código sujo ou rasgado.
    const { data, size } = encode(texto, { ecc: 'Q', border: 4 })
    const d = data.flatMap((linha, y) => linha.map((cheio, x) => (cheio ? `M${x} ${y}h1v1h-1z` : ''))).join('')
    return { d, lado: size }
  }, [texto])
  return (
    <svg className="qr" viewBox={`0 0 ${lado} ${lado}`} role="img" aria-label={titulo} shapeRendering="crispEdges">
      <rect width={lado} height={lado} fill="#fff" />
      <path d={d} fill="#1c120b" />
    </svg>
  )
}
