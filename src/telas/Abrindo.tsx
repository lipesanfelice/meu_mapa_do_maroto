import { useEffect, useState } from 'react'

/** Espera curta não pisca nada; se demorar, explica. */
export function Abrindo({ o = 'a casa' }: { o?: string }) {
  const [demorou, setDemorou] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setDemorou(true), 6000)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className="tela abrindo" role="status">
      <p>Abrindo {o}…</p>
      {demorou && <p>Está demorando. Verifique a internet; assim que ela voltar, continua daqui.</p>}
    </div>
  )
}
