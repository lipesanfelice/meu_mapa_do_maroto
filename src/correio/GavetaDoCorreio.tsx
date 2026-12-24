import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { abrirAjustes } from '../ajustes/ajustes'
import { useLoja } from '../casa/loja'
import { MarcaDaPessoa } from '../desenho/Pegadas'
import { Gaveta } from '../editor/Gaveta'
import type { CasaCompartilhada } from '../nuvem/banco'
import { useNuvem } from '../nuvem/nuvem'
import { useAgora } from '../presenca/presenca'
import { haQuanto } from '../presenca/regras'
import { Erro, usePedido } from '../telas/moradores/partes'
import type { ComodoId, Morador, MoradorId } from '../tipos'
import {
  abrirCorreio, abrirCoruja, contar, mandarCoruja, selar, tirarSelo, tocarSino, useCorreio, useTelaDoCorreio,
} from './correio'
import { IconeSino, Selinho } from './desenhos'
import {
  AVISOS_PRONTOS, NOME_DO_SELO, PRAZOS_DO_SELO, TAMANHO_DO_AVISO, TAMANHO_DO_RECADO, TIPOS_DE_SELO, andamento, hora, seloDe,
  type Aviso, type Recado, type TipoDeSelo,
} from './regras'

/** A gaveta do correio: caixa de cartas, coruja nova, sino e selo. Abre por cima de qualquer tela. */
export function Correio() {
  const tela = useTelaDoCorreio()
  const { casa } = useNuvem()
  if (!tela || !casa) return null
  const fechar = () => abrirCorreio(null)
  return (
    <div className="ajustes correio">
      {tela.qual === 'caixa' && <Gaveta titulo="Correio da casa" aoFechar={fechar}><Caixa casa={casa} /></Gaveta>}
      {tela.qual === 'coruja' && <Gaveta titulo="Mandar uma coruja" aoFechar={fechar}><NovaCoruja key={tela.para} casa={casa} inicial={tela.para} /></Gaveta>}
      {tela.qual === 'sino' && <Gaveta titulo="Sino da casa" aoFechar={fechar}><NovoAviso /></Gaveta>}
      {tela.qual === 'selo' && <Gaveta titulo="Selo na porta" aoFechar={fechar}><NovoSelo key={tela.comodoId} comodoId={tela.comodoId} /></Gaveta>}
    </div>
  )
}

/* ---- Caixa ---- */

function Caixa({ casa }: { casa: CasaCompartilhada }) {
  const { recados, avisos, erro, pronto } = useCorreio()
  const agora = useAgora()
  const quem = (id: MoradorId | null) => casa.moradores.find((m) => m.id === id)
  const itens: { em: number; id: string; conteudo: ReactNode }[] = [
    ...recados.map((r) => ({ em: r.enviadoEm, id: r.id, conteudo: <Carta recado={r} eu={casa.eu} quem={quem} agora={agora} /> })),
    ...avisos.map((a) => ({ em: a.tocadoEm, id: a.id, conteudo: <Toque aviso={a} eu={casa.eu} quem={quem} agora={agora} /> })),
  ].sort((a, b) => b.em - a.em)
  return (
    <>
      <div className="etiquetas">
        <button type="button" className="etiqueta etiqueta--cheia" disabled={casa.moradores.length < 2} onClick={() => abrirCorreio({ qual: 'coruja' })}>Mandar coruja</button>
        <button type="button" className="etiqueta" disabled={casa.moradores.length < 2} onClick={() => abrirCorreio({ qual: 'sino' })}>Tocar o sino</button>
      </div>
      {casa.moradores.length < 2 && <p>Só você mora aqui por enquanto. <Link to="/moradores">Convide alguém</Link> para trocar corujas.</p>}
      <Erro>{erro}</Erro>
      {pronto && !itens.length && <p>Nenhuma carta por aqui.</p>}
      <ul className="cartas">
        {itens.map(({ id, conteudo }) => <li key={id}>{conteudo}</li>)}
      </ul>
      <p><small>Uma coruja só é lida por quem manda e por quem recebe, e some em 7 dias. Os toques do sino somem em 24 horas.</small></p>
      <button type="button" className="ligacao" onClick={() => { abrirCorreio(null); abrirAjustes(true) }}>Notificações e silêncio</button>
    </>
  )
}

function Carta({ recado: r, eu, quem, agora }: { recado: Recado; eu: Morador; quem: (id: MoradorId) => Morador | undefined; agora: number }) {
  const { ocupado, erro, rodar } = usePedido()
  const minha = r.de === eu.id
  const outro = quem(minha ? r.para : r.de)
  return (
    <>
      {outro && <MarcaDaPessoa estilo={outro.pegada} tinta={outro.tinta} />}
      <div>
        <strong>{minha ? `Para ${outro?.nome ?? '…'}` : (outro?.nome ?? '…')}</strong>
        {minha || r.aberto ? <p>{r.texto}</p> : <p>Carta fechada</p>}
        <small>{minha ? andamento(r, agora) : haQuanto(r.enviadoEm, agora)}</small>
        <Erro>{erro}</Erro>
      </div>
      {!minha && (r.aberto
        ? <button type="button" className="ligacao" onClick={() => abrirCorreio({ qual: 'coruja', para: r.de })}>Responder</button>
        : <button type="button" className="etiqueta" disabled={ocupado} onClick={() => rodar(() => abrirCoruja(r.id))}>Abrir</button>)}
    </>
  )
}

function Toque({ aviso: a, eu, quem, agora }: { aviso: Aviso; eu: Morador; quem: (id: MoradorId | null) => Morador | undefined; agora: number }) {
  const nome = a.de === eu.id ? 'Você' : quem(a.de)?.nome
  return (
    <>
      <span className="cartas__sino"><IconeSino /></span>
      <div>
        <strong>{nome ? `${nome} tocou o sino` : 'O sino tocou'}</strong>
        <p>{a.texto}</p>
        <small>{haQuanto(a.tocadoEm, agora)}</small>
      </div>
    </>
  )
}

/* ---- Coruja nova ---- */

function NovaCoruja({ casa, inicial }: { casa: CasaCompartilhada; inicial?: MoradorId }) {
  const { invisivel } = useNuvem()
  const outros = casa.moradores.filter((m) => m.id !== casa.eu.id)
  const [para, setPara] = useState(inicial ?? (outros.length === 1 ? outros[0]!.id : undefined))
  const [texto, setTexto] = useState('')
  const { ocupado, erro, rodar } = usePedido()
  const destino = outros.find((m) => m.id === para)
  return (
    <form
      className="formulario"
      onSubmit={(e) => {
        e.preventDefault()
        if (!destino || !texto.trim()) return
        void rodar(async () => {
          await mandarCoruja(destino.id, texto.trim())
          abrirCorreio(null)
          contar(`A coruja saiu com a carta para ${destino.nome}`)
        })
      }}
    >
      <fieldset className="escolha">
        <legend>Para quem</legend>
        {outros.map((m) => (
          <label key={m.id} className="opcao">
            <input type="radio" name="para" checked={para === m.id} onChange={() => setPara(m.id)} />
            <MarcaDaPessoa estilo={m.pegada} tinta={m.tinta} />
            <span>{m.nome}</span>
          </label>
        ))}
      </fieldset>
      <div className="entrada">
        <label htmlFor="carta">Recado</label>
        <textarea id="carta" rows={3} maxLength={TAMANHO_DO_RECADO} value={texto} onChange={(e) => setTexto(e.target.value)} aria-describedby="carta-conta" />
        <small id="carta-conta">{texto.length} de {TAMANHO_DO_RECADO} letras. Só {destino?.nome ?? 'quem receber'} vai ler.</small>
      </div>
      {invisivel && <p className="lembrete">Você está invisível. Quem receber vai saber que a carta é sua, mas não onde você está.</p>}
      <Erro>{erro}</Erro>
      <button type="submit" className="etiqueta etiqueta--cheia" disabled={!destino || !texto.trim()}>{ocupado ? 'Um momento…' : 'Soltar a coruja'}</button>
    </form>
  )
}

/* ---- Sino ---- */

function NovoAviso() {
  const { invisivel } = useNuvem()
  const [texto, setTexto] = useState('')
  const { ocupado, erro, rodar } = usePedido()
  return (
    <form
      className="formulario"
      onSubmit={(e) => {
        e.preventDefault()
        if (!texto.trim()) return
        void rodar(async () => {
          await tocarSino(texto.trim())
          abrirCorreio(null)
          contar('O sino tocou para todos')
        })
      }}
    >
      <div className="etiquetas" role="group" aria-label="Avisos prontos">
        {AVISOS_PRONTOS.map((a) => (
          <button key={a} type="button" className="etiqueta" aria-pressed={texto === a} onClick={() => setTexto(a)}>{a}</button>
        ))}
      </div>
      <div className="entrada">
        <label htmlFor="aviso">Aviso para todos</label>
        <input id="aviso" value={texto} maxLength={TAMANHO_DO_AVISO} autoComplete="off" onChange={(e) => setTexto(e.target.value)} />
      </div>
      {invisivel && <p className="lembrete">Você está invisível: o sino toca sem dizer quem foi.</p>}
      <Erro>{erro}</Erro>
      <button type="submit" className="etiqueta etiqueta--cheia" disabled={!texto.trim()}>{ocupado ? 'Um momento…' : 'Tocar o sino'}</button>
    </form>
  )
}

/* ---- Selo ---- */

function NovoSelo({ comodoId }: { comodoId: ComodoId }) {
  const { casa, invisivel } = useNuvem()
  const { dados } = useLoja()
  const { selos } = useCorreio()
  const agora = useAgora()
  const atual = seloDe(selos, comodoId, agora)
  const [tipo, setTipo] = useState<TipoDeSelo>(atual?.tipo ?? 'nao_perturbe')
  const [minutos, setMinutos] = useState(60)
  const { ocupado, erro, rodar } = usePedido()
  const { eu, moradores } = casa!
  const comodo = dados.comodos.find((c) => c.id === comodoId)
  if (!comodo) return <p>Este cômodo não está mais na planta.</p>
  const meu = atual?.de === eu.id
  const autor = moradores.find((m) => m.id === atual?.de)?.nome
  const travado = atual && !meu && eu.papel !== 'dono'
  return (
    <form
      className="formulario"
      onSubmit={(e) => {
        e.preventDefault()
        void rodar(async () => {
          await selar(comodoId, tipo, minutos)
          abrirCorreio(null)
        })
      }}
    >
      {atual ? (
        <div className="selo-atual">
          <Selinho tipo={atual.tipo} />
          <p>
            <strong>{comodo.nome}</strong>: {NOME_DO_SELO[atual.tipo].toLowerCase()} até {hora(atual.expiraEm)}.
            {meu ? ' O selo é seu.' : autor ? ` Selo de ${autor}.` : ''}
          </p>
        </div>
      ) : (
        <p>Todos da casa veem o selo na porta de <strong>{comodo.nome}</strong>, até o prazo acabar.</p>
      )}
      {travado ? <p>Só quem pôs o selo, ou quem cuida da casa, pode tirar ou trocar.</p> : (
        <>
          <fieldset className="escolha">
            <legend>{atual ? 'Trocar por' : 'Selo'}</legend>
            {TIPOS_DE_SELO.map((t) => (
              <label key={t} className="opcao">
                <input type="radio" name="selo" checked={tipo === t} onChange={() => setTipo(t)} />
                <Selinho tipo={t} />
                <span>{NOME_DO_SELO[t]}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="escolha">
            <legend>Por quanto tempo</legend>
            {PRAZOS_DO_SELO.map((p) => (
              <label key={p.minutos} className="opcao">
                <input type="radio" name="prazo" checked={minutos === p.minutos} onChange={() => setMinutos(p.minutos)} />
                <span>{p.nome}</span>
              </label>
            ))}
          </fieldset>
          {invisivel && <p className="lembrete">Você está invisível: o selo aparece sem o seu nome, mas pode dar a entender que há alguém ali.</p>}
        </>
      )}
      <Erro>{erro}</Erro>
      {!travado && (
        <div className="etiquetas">
          <button type="submit" className="etiqueta etiqueta--cheia">{ocupado ? 'Um momento…' : 'Selar a porta'}</button>
          {atual && (
            <button type="button" className="etiqueta" disabled={ocupado} onClick={() => rodar(async () => {
              await tirarSelo(comodoId)
              abrirCorreio(null)
            })}>Tirar o selo</button>
          )}
        </div>
      )}
    </form>
  )
}
