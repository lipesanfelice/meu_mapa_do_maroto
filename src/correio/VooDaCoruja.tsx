import { useLayoutEffect, useRef, type RefObject } from 'react'
import { limitar, type Caixa } from '../casa/geometria'
import type { MoradorId, Ponto, Tinta } from '../tipos'
import { DURACAO_DO_VOO, type Voo } from './correio'
import { CorujaVoando } from './desenhos'

/** Onde cada pessoa está desenhada agora, em pixels da folha. */
export type NaTela = Map<MoradorId, Ponto & { raio: number; faixa: Caixa }>

interface Props {
  voo: Voo
  tinta: Tinta
  posicoes: RefObject<NaTela>
  largura: number
  altura: number
}

/**
 * A coruja atravessa a folha com a carta. Quem não está à vista neste andar (fora,
 * em outro andar, sem informação ou invisível) fica além da beira do papel: o voo
 * não conta nada que o mapa já não mostre.
 */
export function VooDaCoruja({ voo, tinta, posicoes, largura, altura }: Props) {
  const corpo = useRef<SVGGElement>(null)
  const sombra = useRef<SVGGElement>(null)
  const tamanho = limitar(largura / 380, 0.85, 1.25)

  useLayoutEffect(() => {
    const onde = posicoes.current
    const de = onde.get(voo.de) ?? { x: -90, y: altura * 0.7 }
    const para = onde.get(voo.para) ?? { x: largura + 90, y: altura * 0.12 }
    const longe = Math.hypot(para.x - de.x, para.y - de.y)
    // Uma curva para o alto da folha; bem aberta quando os dois estão lado a lado.
    const alto = Math.max(90, longe * 0.35)
    const meio = { x: (de.x + para.x) / 2 + (para.y - de.y) * 0.2, y: Math.min(de.y, para.y) - alto * 0.5 }
    const asas = [...corpo.current!.querySelectorAll<SVGGElement>('[data-asa]')]
    const comeco = performance.now()
    let q = 0
    const quadro = (agora: number) => {
      const t = limitar((agora - comeco) / DURACAO_DO_VOO, 0, 1)
      const k = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
      const x = (1 - k) ** 2 * de.x + 2 * k * (1 - k) * meio.x + k * k * para.x
      const y = (1 - k) ** 2 * de.y + 2 * k * (1 - k) * meio.y + k * k * para.y
      const dx = (1 - k) * (meio.x - de.x) + k * (para.x - meio.x)
      const dy = (1 - k) * (meio.y - de.y) + k * (para.y - meio.y)
      const angulo = (Math.atan2(dx, -dy) * 180) / Math.PI
      // Sai do chão, sobe, e pousa: longe do papel ela fica maior e a sombra se afasta.
      const altitude = Math.sin(Math.PI * t)
      const escala = tamanho * (0.55 + 0.5 * altitude)
      // Bate as asas para subir, plana no meio, bate de novo para pousar.
      const bater = Math.sin(((agora - comeco) / 1000) * 2 * Math.PI * 3.2) * (0.35 + 0.65 * Math.abs(1 - 2 * t))
      asas.forEach((asa) => {
        const lado = Number(asa.dataset.asa)
        asa.setAttribute('transform', `translate(${5 * lado} -2) scale(${(lado * (0.8 + 0.2 * bater)).toFixed(3)} 1) rotate(${(-9 * bater).toFixed(1)})`)
      })
      const forca = limitar(t * 8, 0, 1) * limitar((1 - t) * 7, 0, 1)
      const giro = `rotate(${angulo.toFixed(1)}) scale(${escala.toFixed(3)})`
      corpo.current!.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) ${giro}`)
      corpo.current!.setAttribute('opacity', forca.toFixed(2))
      sombra.current!.setAttribute('transform', `translate(${(x + 26 * altitude).toFixed(1)} ${(y + 46 * altitude).toFixed(1)}) ${giro}`)
      sombra.current!.setAttribute('opacity', (0.16 * forca).toFixed(2))
      if (t < 1) q = requestAnimationFrame(quadro)
    }
    quadro(comeco)
    return () => cancelAnimationFrame(q)
    // O caminho é escolhido na partida.
  }, [voo.id])

  return (
    <g pointerEvents="none" aria-hidden="true" data-voo={voo.id}>
      <g ref={sombra} opacity={0}><ellipse cy={2} rx={42} ry={13} fill="var(--mesa)" /></g>
      <g ref={corpo} opacity={0}><CorujaVoando tinta={tinta} /></g>
    </g>
  )
}
