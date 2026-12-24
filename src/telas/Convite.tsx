import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Botao, BotaoLink } from '../desenho/Botao'
import { verConvite, type ConviteAberto, type Perfil } from '../nuvem/banco'
import { frase } from '../nuvem/erros'
import { aceitarConvite, destinoGuardado, irParaCasa, useNuvem } from '../nuvem/nuvem'
import { Abrindo } from './Abrindo'
import { quando } from './moradores/Convites'
import { Entrada } from './moradores/Entrada'
import { CamposDoPerfil, Formulario, usePedido } from './moradores/partes'

export function Convite() {
  const { segredo = '' } = useParams()
  const navegar = useNavigate()
  const { conta } = useNuvem()
  const [convite, setConvite] = useState<ConviteAberto | null | 'lendo'>('lendo')
  const [falha, setFalha] = useState<string | null>(null)
  const [perfil, setPerfil] = useState<Perfil>({ nome: '', tinta: 'anil', pegada: 'pe' })
  const { ocupado, erro, rodar } = usePedido()
  const quem = typeof conta === 'string' ? null : conta.id

  // Guardado enquanto a pessoa cria a conta; a Casca traz de volta para cá.
  useEffect(() => {
    if (conta === 'fora') destinoGuardado.guardar(`/convite/${segredo}`)
  }, [conta, segredo])

  const ler = useCallback(() => {
    if (!quem) return
    setFalha(null)
    verConvite(segredo).then(
      (c) => {
        setConvite(c)
        if (!c) destinoGuardado.esquecer()
      },
      (e) => setFalha(frase(e)),
    )
  }, [quem, segredo])
  useEffect(ler, [ler])

  const desistir = () => {
    destinoGuardado.esquecer()
    navegar('/')
  }

  if (conta === 'carregando' || (quem && convite === 'lendo' && !falha)) return <Abrindo o="o convite" />

  if (conta === 'desligada' || falha || convite === null) {
    return (
      <div className="tela moradores">
        <div className="vazio vazio--sozinho">
          <h1 className="titulo">Convite</h1>
          {falha ? (
            <>
              <p>{falha}</p>
              <Botao semente={5} onClick={ler}>Tentar de novo</Botao>
            </>
          ) : (
            <>
              <p>
                {conta === 'desligada'
                  ? 'Este endereço ainda não está ligado ao Supabase, então não há casas para entrar.'
                  : 'Este convite venceu, foi cancelado ou o link veio incompleto. Peça outro a quem cuida da casa.'}
              </p>
              <BotaoLink para="/" semente={5}>Ir para o início</BotaoLink>
            </>
          )}
        </div>
      </div>
    )
  }

  if (!quem || convite === 'lendo') {
    return (
      <div className="tela moradores">
        <header className="cabecalho">
          <h1 className="titulo">Você recebeu um convite</h1>
          <p>Crie uma conta, ou entre na sua, para ver de qual casa ele é.</p>
        </header>
        <Entrada comecar="criar" />
      </div>
    )
  }

  const irParaMapa = () => navegar('/mapa')

  return (
    <div className="tela moradores">
      <header className="cabecalho">
        <h1 className="titulo">{convite.casaNome}</h1>
        <p>
          {convite.jaMoro
            ? 'Você já mora nesta casa.'
            : `${convite.donoNome ?? 'Quem mora lá'} convida você. O convite vale até ${quando(convite.expiraEm)}.`}
        </p>
      </header>
      {convite.jaMoro ? (
        <Botao semente={5} onClick={() => { destinoGuardado.esquecer(); irParaCasa(convite.casaId); irParaMapa() }}>Ver o mapa</Botao>
      ) : (
        <div className="com-ligacoes">
          <Formulario ocupado={ocupado} erro={erro} botao="Entrar na casa" aoEnviar={() => rodar(async () => {
            await aceitarConvite(segredo, perfil)
            irParaMapa()
          })}>
            <h2>Como você aparece no mapa</h2>
            <p>Todos da casa veem estas escolhas. Onde você está, só quando você marcar, e dá para ficar invisível.</p>
            <CamposDoPerfil perfil={perfil} aoMudar={setPerfil} />
          </Formulario>
          <div className="ligacoes"><button type="button" className="ligacao" onClick={desistir}>Agora não</button></div>
        </div>
      )}
    </div>
  )
}
