/** Os blocos da tela Moradores: visitas, quadros na parede e época do ano. */
import { useState, type FormEvent } from 'react'
import { Botao } from '../desenho/Botao'
import { MarcaDaPessoa } from '../desenho/Pegadas'
import { QrCode } from '../desenho/QrCode'
import { EPOCAS, TEMAS, temaDoDia, type EscolhaDeTema } from '../epoca/epoca'
import { LinkPronto } from '../telas/moradores/LinkPronto'
import { Campo, Confirmar, Erro, usePedido } from '../telas/moradores/partes'
import { useAgora } from '../presenca/presenca'
import { haQuanto } from '../presenca/regras'
import { cancelarLink, criarLink, encerrar, mudarTema, usePortaria } from './portaria'
import { ateQuando, type TipoDeOlhar } from './regras'

const PRAZOS = [
  { horas: 3, nome: '3 horas' },
  { horas: 24, nome: '1 dia' },
  { horas: 72, nome: '3 dias' },
  { horas: 168, nome: '7 dias' },
]

export function BlocoDasVisitas({ dono, casa }: { dono: boolean; casa: string }) {
  const portaria = usePortaria()
  const agora = useAgora()
  const [horas, setHoras] = useState(3)
  const [link, setLink] = useState<string | null>(null)
  const { ocupado, erro, rodar } = usePedido()
  const visitas = portaria.visitas.filter((v) => v.acabaEm === null || v.acabaEm > agora)
  if (!dono && !visitas.length) return null
  return (
    <section className="bloco">
      <h2>Visitas</h2>
      <p>{dono
        ? 'Quem abrir o link vê o mapa até a hora marcada, sem criar conta. Vê só quem está em casa, e não lê recados nem mexe em nada.'
        : 'Veem o mapa até a hora marcada, e só quem está em casa. Não leem recados.'}</p>
      {visitas.length > 0 && (
        <ul className="pessoas">
          {visitas.map((v) => (
            <li key={v.id}>
              <MarcaDaPessoa estilo={v.pegada} tinta={v.tinta} />
              <div><strong style={{ color: `var(--tinta-${v.tinta})` }}>{v.nome}</strong><span>{v.acabaEm && ateQuando(v.acabaEm, agora)}</span></div>
              {dono && <Confirmar rotulo="Encerrar" explicacao={`${v.nome} para de ver o mapa agora. O link continua valendo: cancele-o também, se for o caso.`} sim={`Encerrar ${v.nome}`} aoConfirmar={() => encerrar(v.id)} />}
            </li>
          ))}
        </ul>
      )}
      {dono && (link ? <LinkPronto link={link} rotulo="Link da visita" titulo={casa} texto={`Uma visita ao mapa de ${casa}:`} aoFechar={() => setLink(null)} /> : (
        <>
          <fieldset className="escolha">
            <legend>A visita dura</legend>
            {PRAZOS.map((p) => (
              <label key={p.horas} className="opcao">
                <input type="radio" name="duracao" checked={horas === p.horas} onChange={() => setHoras(p.horas)} />
                <span>{p.nome}</span>
              </label>
            ))}
          </fieldset>
          <Botao semente={13} disabled={ocupado} onClick={() => rodar(async () => setLink(await criarLink('visita', { horas })))}>Criar link de visita</Botao>
        </>
      ))}
      <Erro>{erro}</Erro>
      {dono && <LinksAbertos tipo="visita" agora={agora} aoCancelar={() => setLink(null)} />}
    </section>
  )
}

export function BlocoDosQuadros({ dono }: { dono: boolean }) {
  const { quadros } = usePortaria()
  const agora = useAgora()
  const [nome, setNome] = useState('')
  const [link, setLink] = useState<string | null>(null)
  const { ocupado, erro, rodar } = usePedido()
  if (!dono && !quadros.length) return null
  return (
    <section className="bloco">
      <h2>Quadro na parede</h2>
      <p>{dono
        ? 'Um tablet preso na parede vira um mapa sempre aberto, só para olhar. Funciona sem a sua conta, e você desliga daqui quando quiser.'
        : 'O mapa fica aberto nestes aparelhos, só para olhar. Quem está invisível não aparece neles.'}</p>
      {quadros.length > 0 && (
        <ul className="pessoas">
          {quadros.map((q) => (
            <li key={q.id}>
              <div><strong>{q.nome}</strong><span>{agora - q.vistoEm < 3 * 60_000 ? 'ligado agora' : `sem sinal ${haQuanto(q.vistoEm, agora)}`}</span></div>
              {dono && <Confirmar rotulo="Desligar" explicacao={`“${q.nome}” para de mostrar o mapa agora. Para voltar, só com um link novo.`} sim={`Desligar ${q.nome}`} aoConfirmar={() => encerrar(q.id)} />}
            </li>
          ))}
        </ul>
      )}
      {dono && (link ? (
        <>
          <p>No tablet, aponte a câmera para o código. Ele serve uma vez, por 1 hora.</p>
          <div className="qr-do-quadro"><QrCode texto={link} titulo="Código do quadro" /></div>
          <LinkPronto link={link} rotulo="Link do quadro" titulo="Quadro na parede" texto="Abra no tablet da parede:" aoFechar={() => { setLink(null); setNome('') }} />
        </>
      ) : (
        <form className="formulario novo-quadro" onSubmit={(e: FormEvent) => {
          e.preventDefault()
          void rodar(async () => setLink(await criarLink('quadro', { nome: nome.trim() })))
        }}>
          <Campo rotulo="Nome do quadro" placeholder="Tablet da cozinha" value={nome} maxLength={24} autoComplete="off" required onChange={(e) => setNome(e.target.value)} />
          <button type="submit" className="etiqueta" disabled={ocupado || !nome.trim()}>Criar quadro</button>
        </form>
      ))}
      <Erro>{erro}</Erro>
      {dono && <LinksAbertos tipo="quadro" agora={agora} aoCancelar={() => setLink(null)} />}
    </section>
  )
}

function LinksAbertos({ tipo, agora, aoCancelar }: { tipo: TipoDeOlhar; agora: number; aoCancelar: () => void }) {
  const links = usePortaria().links.filter((l) => l.tipo === tipo && l.acabaEm > agora)
  const { erro, rodar } = usePedido()
  if (!links.length) return null
  return (
    <>
      <ul className="convites">
        {links.map((l) => (
          <li key={l.id}>
            <span>{l.nome ? `${l.nome}: link` : 'Link'} aberto {ateQuando(l.acabaEm, agora)}</span>
            <button type="button" className="ligacao ligacao--perigo" onClick={() => rodar(async () => {
              await cancelarLink(l.id)
              aoCancelar()
            })}>Cancelar</button>
          </li>
        ))}
      </ul>
      {tipo === 'visita' && <p><small>Cancelar um link encerra também as visitas que entraram por ele.</small></p>}
      <Erro>{erro}</Erro>
    </>
  )
}

export function BlocoDaEpoca() {
  const { tema } = usePortaria()
  const agora = useAgora()
  const { ocupado, erro, rodar } = usePedido()
  const hoje = temaDoDia(agora)
  const opcoes: { valor: EscolhaDeTema; nome: string }[] = [
    { valor: null, nome: 'Seguir o calendário' },
    ...TEMAS.map((t) => ({ valor: t, nome: `${EPOCAS[t].nome} agora` })),
    { valor: 'nenhum', nome: 'Sem enfeites' },
  ]
  return (
    <section className="bloco">
      <h2>Enfeites de época</h2>
      <p>O mapa se enfeita sozinho, para toda a casa. O Natal vai de 1º de dezembro a 6 de janeiro, e na virada do ano há também fogos, confete e contagem regressiva.{hoje && tema === null && ` Hoje é tempo de ${EPOCAS[hoje].nome}.`}</p>
      <fieldset className="escolha" disabled={ocupado}>
        <legend className="so-leitor">Enfeites</legend>
        {opcoes.map((o) => (
          <label key={o.nome} className="opcao">
            <input type="radio" name="epoca" checked={tema === o.valor} onChange={() => rodar(() => mudarTema(o.valor))} />
            <span>{o.nome}</span>
          </label>
        ))}
      </fieldset>
      <Erro>{erro}</Erro>
    </section>
  )
}
