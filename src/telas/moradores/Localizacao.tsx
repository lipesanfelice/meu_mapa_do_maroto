import { useState, type ReactNode } from 'react'
import { useNuvem } from '../../nuvem/nuvem'
import { FalhaDoGps, type EstadoDoGps } from '../../presenca/localizacao'
import { localizacao, useLocalizacao } from '../../presenca/presenca'

const COMO_LIBERAR =
  'O navegador está bloqueando a localização. Para liberar, toque no ícone ao lado do endereço da página, abra as permissões e permita a localização. Se não adiantar, veja se ela está ligada nos ajustes do celular.'

/** O que dizer em cada situação. Todas deixam claro que o resto continua funcionando. */
function explicar({ situacao, margem }: EstadoDoGps): ReactNode {
  switch (situacao) {
    case 'em_casa':
      return 'Agora: em casa.'
    case 'fora':
      return 'Agora: fora de casa.'
    case 'impreciso':
      return `O sinal está impreciso (erro de até ${metros(margem)}), então não mudei nada. Perto de uma janela costuma melhorar.`
    case 'sem_sinal':
      return 'Não consegui a sua posição agora. Continuo tentando.'
    case 'negado':
      return `${COMO_LIBERAR} Enquanto isso, o mapa e as etiquetas funcionam normalmente.`
    case 'falta_permitir':
      return 'O navegador precisa que você permita de novo.'
    case 'indisponivel':
      return 'Este navegador não oferece a localização aqui. Ela só funciona em endereços que começam com https.'
    default:
      return 'Procurando a sua posição…'
  }
}

const metros = (m: number | null) => (m === null ? '?' : m >= 1000 ? `${Math.round(m / 1000)} km` : `${m} m`)

export function Localizacao() {
  const { casa, invisivel } = useNuvem()
  const gps = useLocalizacao()
  const [perguntando, setPerguntando] = useState(false)
  const [medindo, setMedindo] = useState(false)
  const [falha, setFalha] = useState<EstadoDoGps | null>(null)
  const casaId = casa!.id
  const ligado = localizacao.ligado(casaId)

  const marcar = async () => {
    setMedindo(true)
    setFalha(null)
    try {
      await localizacao.marcarCasa(casaId)
      setPerguntando(false)
    } catch (e) {
      setFalha(e instanceof FalhaDoGps ? { situacao: e.situacao, margem: e.margem } : { situacao: 'indisponivel', margem: null })
    } finally {
      setMedindo(false)
    }
  }

  return (
    <section className="bloco">
      <h2>Em casa ou fora, sozinho</h2>
      <p>
        Com a sua permissão, o celular percebe se você está em casa ou fora. Os outros só veem isso: a sua posição não
        sai deste aparelho, e nenhum trajeto é guardado.
      </p>
      <p className="lembrete">
        <strong>O navegador não rastreia em segundo plano.</strong> Isto só se atualiza com o mapa aberto na tela. Depois
        de 30 minutos sem notícia, os outros veem "visto por último".
      </p>

      {perguntando ? (
        <div className="confirmar confirmar--calmo" role="group" aria-label="Marcar a casa">
          <p>
            <strong>Você está em casa agora?</strong> Vou guardar este ponto, só neste aparelho, para comparar depois. O
            navegador vai pedir a sua permissão.
          </p>
          {falha && (
            <p className="erro" role="alert">
              {falha.situacao === 'impreciso'
                ? `O sinal está impreciso demais para marcar a casa (erro de até ${metros(falha.margem)}). Ligue o Wi-Fi ou chegue perto de uma janela e tente de novo.`
                : falha.situacao === 'negado' ? COMO_LIBERAR : falha.situacao === 'sem_sinal' ? 'Não consegui a sua posição. Tente de novo perto de uma janela.' : explicar(falha)}
            </p>
          )}
          <div className="etiquetas">
            <button type="button" className="etiqueta" disabled={medindo} onClick={marcar}>
              {medindo ? 'Procurando…' : falha ? 'Tentar de novo' : 'Sim, estou em casa'}
            </button>
            <button type="button" className="etiqueta" onClick={() => { setPerguntando(false); setFalha(null) }}>Agora não</button>
          </div>
        </div>
      ) : ligado ? (
        <>
          <p role="status">
            {invisivel ? 'Em pausa enquanto você está invisível.' : explicar(gps)}
          </p>
          <div className="etiquetas">
            {!invisivel && ['negado', 'falta_permitir', 'sem_sinal', 'impreciso'].includes(gps.situacao) && (
              <button type="button" className="etiqueta" onClick={() => localizacao.tentarDeNovo()}>
                {gps.situacao === 'falta_permitir' ? 'Permitir' : 'Tentar de novo'}
              </button>
            )}
            <button type="button" className="etiqueta" onClick={() => setPerguntando(true)}>Marcar a casa de novo</button>
            <button type="button" className="etiqueta" onClick={() => localizacao.desligar(casaId)}>Desligar</button>
          </div>
        </>
      ) : (
        <>
          <button type="button" className="etiqueta" onClick={() => setPerguntando(true)}>Ligar localização</button>
          <small>Ligue só no aparelho que anda com você.</small>
        </>
      )}
    </section>
  )
}
