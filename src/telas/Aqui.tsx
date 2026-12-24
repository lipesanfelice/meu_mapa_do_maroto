import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Botao, BotaoLink } from '../desenho/Botao'
import { frase } from '../nuvem/erros'
import { destinoGuardado, useNuvem, verCasa } from '../nuvem/nuvem'
import { abriEtiqueta } from '../presenca/presenca'
import { Abrindo } from './Abrindo'
import { Entrada } from './moradores/Entrada'

/** Aberta pelo QR code ou pela etiqueta NFC de um cômodo. */
export function Aqui() {
  const { segredo = '' } = useParams()
  const navegar = useNavigate()
  const { conta } = useNuvem()
  const [falha, setFalha] = useState<string | null>(null)
  const marcado = useRef('')
  const entrou = typeof conta !== 'string'

  const marcar = useCallback(async () => {
    setFalha(null)
    destinoGuardado.esquecer()
    try {
      const destino = await abriEtiqueta(segredo)
      if (destino) await verCasa(destino.casaId).catch(() => {})
      // Troca o endereço: se o navegador reabrir esta aba horas depois, não marca de novo.
      navegar('/mapa', { replace: true, state: { comodoId: destino?.comodoId } })
    } catch (e) {
      setFalha(frase(e))
    }
  }, [segredo, navegar])

  useEffect(() => {
    if (conta === 'fora') destinoGuardado.guardar(`/aqui/${segredo}`)
    if (!entrou || marcado.current === segredo) return
    marcado.current = segredo
    void marcar()
  }, [conta, entrou, segredo, marcar])

  if (conta === 'fora') {
    return (
      <div className="tela moradores">
        <header className="cabecalho">
          <h1 className="titulo">Etiqueta de um cômodo</h1>
          <p>Entre na sua conta para aparecer nele. Neste aparelho, só precisa uma vez.</p>
        </header>
        <Entrada />
      </div>
    )
  }

  if (conta === 'desligada' || falha) {
    return (
      <div className="tela moradores">
        <div className="vazio vazio--sozinho">
          <h1 className="titulo">Etiqueta</h1>
          <p>{falha ?? 'Este endereço ainda não está ligado ao Supabase, então não há casas para entrar.'}</p>
          {falha && <Botao semente={5} onClick={() => void marcar()}>Tentar de novo</Botao>}
          <BotaoLink para="/mapa" semente={7}>Ver o mapa</BotaoLink>
        </div>
      </div>
    )
  }

  return <Abrindo o="o cômodo" />
}
