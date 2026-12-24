/** Com o mapa aberto e ninguém mexendo, os enfeites param, para poupar a bateria. */
import { useEffect, useRef, useState } from 'react'

const ESPERA = 60_000
const SINAIS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'visibilitychange'] as const

/** `sinal`: quando muda, vale como um toque. O quadro na parede acorda quando alguém anda. */
export function useDescanso(espera = ESPERA, sinal?: string): boolean {
  const [quieto, setQuieto] = useState(false)
  const acordar = useRef(() => {})
  useEffect(() => {
    let ultimo = Date.now()
    let relogio: ReturnType<typeof setTimeout>
    // Um relógio só, que confere a hora do último sinal: mexer não cria outro.
    const conferir = () => {
      const falta = ultimo + espera - Date.now()
      if (falta > 0) relogio = setTimeout(conferir, falta)
      else setQuieto(true)
    }
    const mexeu = () => {
      const parado = Date.now() - ultimo >= espera
      ultimo = Date.now()
      if (!parado) return
      setQuieto(false)
      clearTimeout(relogio)
      conferir()
    }
    acordar.current = mexeu
    conferir()
    for (const s of SINAIS) document.addEventListener(s, mexeu, { passive: true })
    return () => {
      clearTimeout(relogio)
      for (const s of SINAIS) document.removeEventListener(s, mexeu)
    }
  }, [espera])
  useEffect(() => acordar.current(), [sinal])
  return quieto
}
