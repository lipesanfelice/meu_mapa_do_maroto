import { useState } from 'react'
import { Moldura } from '../desenho/Moldura'
import { useNuvem } from '../nuvem/nuvem'
import { useAgora } from '../presenca/presenca'
import { Erro, usePedido } from '../telas/moradores/partes'
import { abrirCorreio, abrirCoruja, dispensar, useCorreio, useTelaDoCorreio } from './correio'
import { CartaFechada, SinoGrande } from './desenhos'
import { SINO_ECOA, fechadas } from './regras'

/** O que acabou de chegar, em qualquer tela: um sino tocando ou uma carta lacrada. Um por vez. */
export function Chegadas() {
  const { casa, aviso, planta } = useNuvem()
  const { recados, avisos, voos, dispensados, noticia } = useCorreio()
  const agora = useAgora()
  const gaveta = useTelaDoCorreio()
  // A carta aberta continua na mão até a pessoa guardar.
  const [lendo, setLendo] = useState<string | null>(null)
  const { ocupado, erro, rodar } = usePedido()
  if (!casa || aviso || planta === 'conflito') return null

  const nome = (id: string | null) => casa.moradores.find((m) => m.id === id)
  const sino = avisos.find((a) => a.de !== casa.eu.id && agora - a.tocadoEm < SINO_ECOA && !dispensados.includes(a.id))
  const novas = fechadas(recados, casa.eu.id).filter((r) => !dispensados.includes(r.id) && !voos.some((v) => v.id === r.id))
  const carta = recados.find((r) => r.id === lendo) ?? novas.at(-1)
  const quem = carta && nome(carta.de)

  if (carta && quem && (carta.id === lendo || !sino) && gaveta?.qual !== 'caixa') {
    return (
      <div className="recado com-moldura chegada" role="alertdialog" aria-label={`Coruja de ${quem.nome}`} key={carta.id}>
        <Moldura semente={61} />
        {carta.aberto ? (
          <>
            <p className="chegada__texto">{carta.texto}</p>
            <p><small>De {quem.nome}</small></p>
            <div className="etiquetas">
              <button type="button" className="etiqueta" onClick={() => { setLendo(null); abrirCorreio({ qual: 'coruja', para: quem.id }) }}>Responder</button>
              <button type="button" className="etiqueta" autoFocus onClick={() => setLendo(null)}>Guardar</button>
            </div>
          </>
        ) : (
          <div className="chegada__linha">
            <CartaFechada tinta={quem.tinta} />
            <div>
              <p>Uma coruja trouxe uma carta de <strong>{quem.nome}</strong>.{novas.length > 1 && ` Há mais ${novas.length - 1} esperando.`}</p>
              <Erro>{erro}</Erro>
              <div className="etiquetas">
                <button type="button" className="etiqueta etiqueta--cheia" disabled={ocupado} onClick={() => rodar(async () => {
                  await abrirCoruja(carta.id)
                  setLendo(carta.id)
                })}>Abrir</button>
                <button type="button" className="etiqueta" onClick={() => dispensar(carta.id)}>Depois</button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  if (sino) {
    return (
      <div className="recado com-moldura chegada" role="alert" key={sino.id}>
        <Moldura semente={62} />
        <div className="chegada__linha">
          <SinoGrande />
          <div>
            <p className="chegada__texto">{sino.texto}</p>
            <p><small>{nome(sino.de) ? `${nome(sino.de)!.nome} tocou o sino` : 'O sino tocou'}</small></p>
            <button type="button" className="etiqueta" onClick={() => dispensar(sino.id)}>Entendi</button>
          </div>
        </div>
      </div>
    )
  }

  return <p className="noticia" role="status">{noticia && <span>{noticia}</span>}</p>
}
