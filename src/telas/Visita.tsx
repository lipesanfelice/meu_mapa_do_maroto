import { useNavigate, useParams } from 'react-router'
import { useEffect } from 'react'
import { guardado, useOlhar } from '../portaria/fora'
import { Abrindo } from './Abrindo'
import { CascaDeFora } from './CascaDeFora'
import { MapaDaVisita } from './MapaDeFora'
import { PortaDeFora } from './PortaDeFora'

export function Visita() {
  const { link } = useParams()
  const navegar = useNavigate()
  const { situacao, vista } = useOlhar('visita')
  // Abrir de novo o mesmo link volta ao mapa, sem perguntar o nome outra vez.
  const mesmo = !!link && guardado('visita')?.dentro && guardado('visita')?.link === link
  useEffect(() => {
    if (mesmo) navegar('/visita', { replace: true })
  }, [mesmo, navegar])
  return (
    <CascaDeFora titulo={vista?.casa ?? 'Visita'}>
      {!link && situacao === 'aberto' && vista ? <MapaDaVisita vista={vista} />
        : (!link && situacao === 'abrindo') || mesmo ? <Abrindo o="o mapa" />
        : <PortaDeFora tipo="visita" link={link} acabou={situacao === 'encerrado'} />}
    </CascaDeFora>
  )
}
