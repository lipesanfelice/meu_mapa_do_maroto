/** Com o mapa aberto e ninguém mexendo, os enfeites param, para poupar a bateria. */
import { useEffect, useState } from 'react'

const ESPERA = 60_000
const SINAIS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'visibilitychange'] as const

export function useDescanso(): boolean {
  const [quieto, setQuieto] = useState(false)
  useEffect(() => {
    let ultimo = Date.now()
    let relogio: ReturnType<typeof setTimeout>
    // Um relógio só, que confere a hora do último sinal: mexer não cria outro.
    const conferir = () => {
      const falta = ultimo + ESPERA - Date.now()
      if (falta > 0) relogio = setTimeout(conferir, falta)
      else setQuieto(true)
    }
    const mexeu = () => {
      const parado = Date.now() - ultimo >= ESPERA
      ultimo = Date.now()
      if (!parado) return
      setQuieto(false)
      clearTimeout(relogio)
      conferir()
    }
    conferir()
    for (const s of SINAIS) document.addEventListener(s, mexeu, { passive: true })
    return () => {
      clearTimeout(relogio)
      for (const s of SINAIS) document.removeEventListener(s, mexeu)
    }
  }, [])
  return quieto
}
