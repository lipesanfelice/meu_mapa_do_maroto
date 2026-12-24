import { useParams } from 'react-router'
import { useOlhar } from '../portaria/fora'
import { Abrindo } from './Abrindo'
import { CascaDeFora } from './CascaDeFora'
import { MapaDoQuadro } from './MapaDeFora'
import { PortaDeFora } from './PortaDeFora'

export function Quadro() {
  const { link } = useParams()
  const { situacao, vista } = useOlhar('quadro')
  return (
    <CascaDeFora titulo={vista?.casa ?? 'Quadro'}>
      {!link && situacao === 'aberto' && vista ? <MapaDoQuadro vista={vista} />
        : !link && situacao === 'abrindo' ? <Abrindo o="o quadro" />
        : <PortaDeFora tipo="quadro" link={link} acabou={situacao === 'encerrado'} />}
    </CascaDeFora>
  )
}
