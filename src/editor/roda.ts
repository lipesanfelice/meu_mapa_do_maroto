import { limitar } from '../casa/geometria'
import type { Ponto } from '../tipos'
import { ancorar, paraPlanta, type Vista } from './vista'

export const naFolha = (el: Element, e: { clientX: number; clientY: number }): Ponto => {
  const c = el.getBoundingClientRect()
  return { x: e.clientX - c.left, y: e.clientY - c.top }
}

/** Roda do mouse e touchpad sobre a folha, e o que impede o navegador de rolar no lugar dela. */
export function ligarRoda(el: SVGSVGElement, ler: () => { vista: Vista | null; aoVer: (v: Vista) => void }): () => void {
  const aoRodar = (e: WheelEvent) => {
    e.preventDefault()
    const { vista, aoVer } = ler()
    if (!vista) return
    const px = naFolha(el, e)
    // Mouse e pinça do touchpad aproximam; dois dedos no touchpad deslizam.
    const touchpad = !e.ctrlKey && e.deltaMode === 0 && (e.deltaX !== 0 || Math.abs(e.deltaY) < 40)
    if (touchpad) {
      aoVer({ ...vista, x: vista.x + e.deltaX / vista.escala, y: vista.y + e.deltaY / vista.escala })
    } else {
      const delta = limitar(e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY, -120, 120)
      aoVer(ancorar(paraPlanta(vista, px), px, vista.escala * Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0022))))
    }
  }
  // touch-action: none não basta. Um dedo solto em movimento ainda conta como
  // arremesso de rolagem no Chrome, que engole o toque seguinte em um botão;
  // e no Safari a pinça tenta ampliar a página. Os eventos de ponteiro seguem vindo.
  const segurar = (e: Event) => e.preventDefault()
  el.addEventListener('wheel', aoRodar, { passive: false })
  el.addEventListener('gesturestart', segurar)
  el.addEventListener('touchstart', segurar, { passive: false })
  return () => {
    el.removeEventListener('wheel', aoRodar)
    el.removeEventListener('gesturestart', segurar)
    el.removeEventListener('touchstart', segurar)
  }
}
