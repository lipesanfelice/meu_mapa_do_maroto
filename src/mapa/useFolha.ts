/** Aproximar, deslizar e tocar na folha do mapa. O editor tem gestos próprios, porque lá arrastar desenha. */
import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { ajustes } from '../ajustes/ajustes'
import { limitar, type Caixa } from '../casa/geometria'
import { ligarRoda, naFolha } from '../editor/roda'
import { ESCALA_MAX, ancorar, enquadrar, paraPlanta, paraTela, type Margens, type Vista } from '../editor/vista'
import type { Ponto } from '../tipos'

interface Opcoes {
  svg: RefObject<SVGSVGElement | null>
  largura: number
  altura: number
  /** O que cabe na folha: a casa inteira, com todos os andares. */
  casa: Caixa
  margens: Margens
  aoTocar: (cm: Ponto) => void
}

const VOO = 520
const distancia = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y)
const meio = (a: Ponto, b: Ponto) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

export function useFolha({ svg, largura, altura, casa, margens, aoTocar }: Opcoes) {
  const inteira = enquadrar(casa, largura, altura, margens)
  // null: a casa toda, acompanhando o tamanho da janela.
  const [solta, setSolta] = useState<Vista | null>(null)
  const vista = solta ?? inteira
  const dedos = useRef(new Map<number, Ponto>())
  const gesto = useRef<{ cm: Ponto; inicio: Ponto; quando: number; toque: boolean; distancia: number; escala: number } | null>(null)
  const ultimoToque = useRef({ quando: 0, px: { x: 0, y: 0 } })
  const voo = useRef(0)
  const pousar = () => {
    cancelAnimationFrame(voo.current)
    voo.current = 0
  }

  /** O centro da tela não sai de cima da casa: não dá para se perder no papel vazio. */
  const conter = (v: Vista): Vista => {
    const escala = limitar(v.escala, inteira.escala * 0.75, ESCALA_MAX)
    const centro = paraPlanta(v, { x: largura / 2, y: altura / 2 })
    return ancorar(
      { x: limitar(centro.x, casa.x, casa.x + casa.l), y: limitar(centro.y, casa.y, casa.y + casa.a) },
      { x: largura / 2, y: altura / 2 },
      escala,
    )
  }

  const ver = (v: Vista) => {
    pousar()
    setSolta(conter(v))
  }

  /** Vai até a vista nova aos poucos. null volta para a casa toda. */
  const voar = (destino: Vista | null) => {
    pousar()
    const fim = destino ? conter(destino) : inteira
    if (ajustes.ler().parado || !largura) return setSolta(destino && fim)
    const centro = { x: largura / 2, y: altura / 2 }
    const [de, para] = [paraPlanta(vista, centro), paraPlanta(fim, centro)]
    const comeco = performance.now()
    const passo = (agora: number) => {
      const t = limitar((agora - comeco) / VOO, 0, 1)
      const k = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
      if (t === 1) {
        pousar()
        return setSolta(destino && fim)
      }
      const escala = vista.escala * (fim.escala / vista.escala) ** k
      setSolta(ancorar({ x: de.x + (para.x - de.x) * k, y: de.y + (para.y - de.y) * k }, centro, escala))
      voo.current = requestAnimationFrame(passo)
    }
    voo.current = requestAnimationFrame(passo)
  }

  /** Com zoom, a folha anda junto com quem se mexe, mas só quando a pessoa chega perto da beira. */
  const acompanhar = (cm: Ponto) => {
    if (!solta || gesto.current || voo.current) return
    const p = paraTela(vista, cm)
    const desvio = (v: number, tamanho: number) => v - limitar(v, tamanho * 0.3, tamanho * 0.7)
    const [dx, dy] = [desvio(p.x, largura), desvio(p.y, altura)]
    if (Math.hypot(dx, dy) < 1) return
    // Um pouco por quadro: a folha alcança a pessoa sem dar tranco.
    ver({ ...vista, x: vista.x + (dx * 0.12) / vista.escala, y: vista.y + (dy * 0.12) / vista.escala })
  }

  const zoom = (fator: number, px = { x: largura / 2, y: altura / 2 }) => voar(ancorar(paraPlanta(vista, px), px, vista.escala * fator))

  const atual = useRef({ vista, aoVer: ver })
  useEffect(() => {
    atual.current = { vista, aoVer: ver }
  })
  useEffect(() => {
    const soltar = svg.current && ligarRoda(svg.current, () => atual.current)
    return () => {
      soltar?.()
      cancelAnimationFrame(voo.current)
    }
  }, [svg])

  const comecar = useCallback((v: Vista, toque: boolean) => {
    const [a, b] = [...dedos.current.values()] as [Ponto, Ponto | undefined]
    const px = b ? meio(a, b) : a
    gesto.current = { cm: paraPlanta(v, px), inicio: px, quando: performance.now(), toque: toque && !b, distancia: b ? Math.max(20, distancia(a, b)) : 0, escala: v.escala }
  }, [])

  const gestos = {
    onPointerDown(e: PointerEvent<SVGSVGElement>) {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      pousar()
      svg.current!.setPointerCapture(e.pointerId)
      dedos.current.set(e.pointerId, naFolha(svg.current!, e))
      if (dedos.current.size <= 2) comecar(vista, dedos.current.size === 1)
    },
    onPointerMove(e: PointerEvent<SVGSVGElement>) {
      const g = gesto.current
      if (!g || !dedos.current.has(e.pointerId)) return
      dedos.current.set(e.pointerId, naFolha(svg.current!, e))
      const [a, b] = [...dedos.current.values()] as [Ponto, Ponto | undefined]
      if (b) return ver(ancorar(g.cm, meio(a, b), (g.escala * distancia(a, b)) / g.distancia))
      if (g.toque && distancia(g.inicio, a) < (e.pointerType === 'mouse' ? 4 : 9)) return
      g.toque = false
      ver(ancorar(g.cm, a, vista.escala))
    },
    onPointerUp(e: PointerEvent<SVGSVGElement>) {
      const px = dedos.current.get(e.pointerId)
      if (!px) return
      dedos.current.delete(e.pointerId)
      const g = gesto.current
      gesto.current = null
      // Sobrou um dedo da pinça: ele continua deslizando, mas não conta como toque.
      if (dedos.current.size) return comecar(vista, false)
      if (!g?.toque || performance.now() - g.quando > 600) return
      const antes = ultimoToque.current
      ultimoToque.current = { quando: performance.now(), px }
      if (performance.now() - antes.quando < 320 && distancia(antes.px, px) < 30) {
        ultimoToque.current.quando = 0
        return zoom(1.8, px)
      }
      aoTocar(g.cm)
    },
    onPointerCancel(e: PointerEvent<SVGSVGElement>) {
      dedos.current.delete(e.pointerId)
      gesto.current = null
    },
  }

  return { vista, inteira, afastada: solta === null, acompanhar, zoom, voar, ver, gestos }
}
