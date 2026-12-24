import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

export interface Tamanho {
  largura: number
  altura: number
}

/** Mede o elemento e acompanha as mudanças de tamanho. */
export function useTamanho<T extends Element>(): [RefObject<T | null>, Tamanho] {
  const ref = useRef<T>(null)
  const [tamanho, setTamanho] = useState<Tamanho>({ largura: 0, altura: 0 })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const medir = () => {
      const largura = Math.round(el.clientWidth)
      const altura = Math.round(el.clientHeight)
      setTamanho((antes) =>
        antes.largura === largura && antes.altura === altura ? antes : { largura, altura },
      )
    }
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  return [ref, tamanho]
}
