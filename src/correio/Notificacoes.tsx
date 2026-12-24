import type { ReactNode } from 'react'
import { useNuvem } from '../nuvem/nuvem'
import { useAgora } from '../presenca/presenca'
import { Erro, usePedido } from '../telas/moradores/partes'
import { desligar, escolher, ligar, useNotificacoes } from './notificacoes'
import { hora } from './regras'

const HORA = 3_600_000

/** O bloco de notificações da folha de Ajustes. */
export function Notificacoes() {
  const { conta, casa } = useNuvem()
  const { situacao, coruja, sino, silencioAte } = useNotificacoes()
  const agora = useAgora()
  const { ocupado, erro, rodar } = usePedido()
  if (typeof conta === 'string' || !casa) return null
  const calado = silencioAte > agora

  const corpo: Record<typeof situacao, ReactNode> = {
    instalar: (
      <>
        <p>No iPhone e no iPad, as notificações só funcionam com o app instalado:</p>
        <ol className="passos">
          <li>Abra este endereço no Safari, toque em <strong>Compartilhar</strong> e em <strong>Adicionar à Tela de Início</strong>. Se aparecer "Abrir como App da Web", deixe ligado.</li>
          <li>Abra o mapa pelo ícone novo e entre na sua conta.</li>
          <li>Volte aqui, em Ajustes, e toque em <strong>Ligar notificações</strong>.</li>
        </ol>
        <p><small>Precisa do iOS 16.4 ou mais novo.</small></p>
      </>
    ),
    sem_suporte: <p>Este navegador não recebe notificações. As corujas e o sino aparecem quando o mapa está aberto.</p>,
    negado: <p>As notificações estão bloqueadas. Libere-as nos ajustes do aparelho, ou no ícone ao lado do endereço da página, e volte aqui.</p>,
    desligado: (
      <>
        <p>Receba as corujas e o sino mesmo com o mapa fechado. O texto das cartas não aparece na tela bloqueada, só quem mandou.</p>
        <button type="button" className="etiqueta etiqueta--cheia" disabled={ocupado} onClick={() => rodar(ligar)}>
          {ocupado ? 'Um momento…' : 'Ligar notificações'}
        </button>
      </>
    ),
    ligado: (
      <>
        <Chave nome="Corujas" ligada={coruja} aoMudar={(sim) => rodar(() => escolher({ coruja: sim }))} />
        <Chave nome="Sino da casa" ligada={sino} aoMudar={(sim) => rodar(() => escolher({ sino: sim }))} />
        {calado ? (
          <>
            <p role="status">Em silêncio até {hora(silencioAte)}.</p>
            <button type="button" className="etiqueta" onClick={() => rodar(() => escolher({ silencioAte: 0 }))}>Voltar a avisar</button>
          </>
        ) : (
          <div className="etiquetas" role="group" aria-label="Silenciar">
            <button type="button" className="etiqueta" onClick={() => rodar(() => escolher({ silencioAte: Date.now() + HORA }))}>Silenciar 1 hora</button>
            <button type="button" className="etiqueta" onClick={() => rodar(() => escolher({ silencioAte: Date.now() + 8 * HORA }))}>Silenciar 8 horas</button>
          </div>
        )}
        <button type="button" className="ligacao" onClick={() => rodar(desligar)}>Desligar notificações</button>
      </>
    ),
  }
  return (
    <section className="instalar">
      <h3>Notificações</h3>
      {corpo[situacao]}
      <Erro>{erro}</Erro>
    </section>
  )
}

const Chave = ({ nome, ligada, aoMudar }: { nome: string; ligada: boolean; aoMudar: (sim: boolean) => void }) => (
  <label className="chave">
    <input type="checkbox" role="switch" checked={ligada} onChange={(e) => aoMudar(e.target.checked)} />
    <span><strong>{nome}</strong></span>
  </label>
)
