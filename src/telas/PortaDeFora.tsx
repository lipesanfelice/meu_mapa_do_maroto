import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { Botao, BotaoLink } from '../desenho/Botao'
import { verLinkDeFora, type Perfil } from '../nuvem/banco'
import { supabase } from '../nuvem/cliente'
import { frase } from '../nuvem/erros'
import { entrar, guardado } from '../portaria/fora'
import { ateQuando, lerLink, type LinkAberto, type TipoDeOlhar } from '../portaria/regras'
import { encherATela } from '../portaria/telaLigada'
import { Abrindo } from './Abrindo'
import { Campo, CamposDoPerfil, Erro, Formulario, usePedido } from './moradores/partes'

const TITULO: Record<TipoDeOlhar, string> = { quadro: 'Quadro na parede', visita: 'Visita' }

/** Antes do mapa: abrir o link, dizer o nome ou explicar por que não dá. */
export function PortaDeFora({ tipo, link, acabou }: { tipo: TipoDeOlhar; link?: string; acabou: boolean }) {
  const navegar = useNavigate()
  const [convite, setConvite] = useState<LinkAberto | null | 'lendo'>('lendo')
  const [falha, setFalha] = useState<string | null>(null)
  const [perfil, setPerfil] = useState<Perfil>({ nome: '', tinta: 'azinhavre', pegada: 'tenis' })
  const { ocupado, erro, rodar } = usePedido()

  const ler = useCallback(() => {
    if (!link || !supabase) return
    setFalha(null)
    setConvite('lendo')
    verLinkDeFora(link).then(
      (c) => {
        if (c && c.tipo !== tipo) return void navegar(`/${c.tipo}/${link}`, { replace: true })
        setConvite(c)
      },
      (e) => setFalha(frase(e)),
    )
  }, [link, tipo, navegar])
  useEffect(ler, [ler])

  if (!supabase) return <Vazio titulo={TITULO[tipo]}><p>Este endereço ainda não está ligado ao Supabase, então não há casa para mostrar.</p></Vazio>

  if (falha) return <Vazio titulo={TITULO[tipo]}><p>{falha}</p><Botao semente={5} onClick={ler}>Tentar de novo</Botao></Vazio>

  if (!link || convite === null) {
    return (
      <Vazio titulo={acabou ? (tipo === 'quadro' ? 'Quadro desligado' : 'A visita acabou') : TITULO[tipo]}>
        <p>
          {acabou
            ? tipo === 'quadro' ? 'Quem cuida da casa desligou este quadro. Nada da casa ficou guardado aqui.' : 'O mapa se fechou, e nada da casa ficou guardado neste aparelho.'
            : link ? 'Este link venceu, foi cancelado ou já foi usado. Peça outro a quem cuida da casa.'
            : tipo === 'quadro' ? 'Quem cuida da casa cria o quadro em Moradores. Abra o link neste aparelho, ou cole aqui.'
            : 'Para visitar uma casa, abra o link que mandaram para você.'}
        </p>
        {tipo === 'quadro' && <ColarLink />}
        <BotaoLink para="/" semente={5}>Ir para o início</BotaoLink>
      </Vazio>
    )
  }

  if (convite === 'lendo') return <Abrindo o="o link" />

  const abrir = (p?: Perfil) => rodar(async () => {
    await entrar(tipo, link, p)
    navegar(`/${tipo}`, { replace: true })
  })

  return (
    <div className="tela moradores">
      <header className="cabecalho">
        <h1 className="titulo">{convite.casa}</h1>
        <p>{tipo === 'quadro' ? `Este aparelho vai virar o quadro “${convite.nome}”.` : `Você foi convidado para uma visita, ${ateQuando(convite.acabaEm, Date.now())}.`}</p>
      </header>
      {tipo === 'quadro' ? (
        <div className="com-ligacoes">
          <p>O mapa fica aberto na tela, só para olhar: quem passar por aqui não muda nada nem lê recados. Quem está invisível não aparece.</p>
          <Erro>{erro}</Erro>
          <Botao estilo="cheio" semente={6} disabled={ocupado} onClick={() => {
            void encherATela()
            void abrir()
          }}>{ocupado ? 'Um momento…' : 'Ligar o quadro'}</Botao>
        </div>
      ) : (
        <div className="com-ligacoes">
          <Formulario ocupado={ocupado} erro={erro} botao="Ver o mapa" aoEnviar={() => void abrir({ ...perfil, nome: perfil.nome.trim() })}>
            <h2>Como você aparece no mapa</h2>
            <p>Não precisa de conta. A casa vê o seu nome enquanto a visita durar, e em que cômodo você está só se você marcar.</p>
            <CamposDoPerfil perfil={perfil} aoMudar={setPerfil} />
          </Formulario>
          {guardado('visita')?.dentro && <p><small>Entrar aqui encerra a sua outra visita neste aparelho.</small></p>}
        </div>
      )}
    </div>
  )
}

function Vazio({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="tela moradores">
      <div className="vazio vazio--sozinho">
        <h1 className="titulo">{titulo}</h1>
        {children}
      </div>
    </div>
  )
}

/** O app instalado no tablet não abre links sozinho em alguns aparelhos: lá, cola-se. */
function ColarLink() {
  const navegar = useNavigate()
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  return (
    <form className="formulario colar-link" onSubmit={(e: FormEvent) => {
      e.preventDefault()
      const l = lerLink(texto.trim(), 'quadro')
      if (l) navegar(`/${l.tipo}/${l.segredo}`)
      else setErro('Este link não parece ser de um quadro.')
    }}>
      <Campo rotulo="Link do quadro" value={texto} autoComplete="off" autoCapitalize="off" spellCheck={false} required onChange={(e) => setTexto(e.target.value)} />
      <Erro>{erro}</Erro>
      <button type="submit" className="etiqueta">Abrir</button>
    </form>
  )
}
