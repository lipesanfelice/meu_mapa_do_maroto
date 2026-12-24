import { useState } from 'react'
import { Moldura } from '../desenho/Moldura'
import { dispensarAviso, escolherVersao, useNuvem } from '../nuvem/nuvem'

/** Avisos que valem em qualquer tela. */
export function Recados() {
  const { aviso, planta } = useNuvem()
  const [ocupado, setOcupado] = useState(false)
  if (planta === 'conflito') {
    const escolher = (qual: 'deste_aparelho' | 'da_casa') => {
      setOcupado(true)
      void escolherVersao(qual).finally(() => setOcupado(false))
    }
    return (
      <div className="recado com-moldura" role="alertdialog" aria-label="Duas versões da planta">
        <Moldura semente={51} />
        <p>A planta mudou em dois aparelhos ao mesmo tempo. Com qual você quer ficar? A outra se perde.</p>
        <div className="etiquetas">
          <button type="button" className="etiqueta" disabled={ocupado} onClick={() => escolher('deste_aparelho')}>A que está na tela</button>
          <button type="button" className="etiqueta" disabled={ocupado} onClick={() => escolher('da_casa')}>A do outro aparelho</button>
        </div>
      </div>
    )
  }
  if (!aviso) return null
  return (
    <div className="recado com-moldura" role="alert">
      <Moldura semente={52} />
      <p>{aviso}</p>
      <button type="button" className="ligacao" onClick={dispensarAviso}>Entendi</button>
    </div>
  )
}
