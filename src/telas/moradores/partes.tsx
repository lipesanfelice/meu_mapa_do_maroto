import { useId, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { Botao } from '../../desenho/Botao'
import { MarcaDaPessoa, NOME_DA_PEGADA, NOME_DA_TINTA } from '../../desenho/Pegadas'
import type { Perfil } from '../../nuvem/banco'
import { frase } from '../../nuvem/erros'
import { PEGADAS, TINTAS } from '../../tipos'

/** Um pedido ao servidor por vez, com o erro já em frase. */
export function usePedido() {
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const rodar = async (pedido: () => Promise<unknown>) => {
    if (ocupado) return
    setOcupado(true)
    setErro(null)
    try {
      await pedido()
    } catch (e) {
      setErro(frase(e))
    } finally {
      setOcupado(false)
    }
  }
  return { ocupado, erro, setErro, rodar }
}

export const Erro = ({ children }: { children: ReactNode }) =>
  children ? <p className="erro" role="alert">{children}</p> : null

export function Campo({ rotulo, dica, ...props }: { rotulo: string; dica?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className="entrada">
      <label htmlFor={id}>{rotulo}</label>
      <input id={id} aria-describedby={dica && `${id}d`} {...props} />
      {dica && <small id={`${id}d`}>{dica}</small>}
    </div>
  )
}

export function Formulario({ enviar, ocupado, erro, botao, semente = 6, aoEnviar, children }: {
  enviar?: boolean
  ocupado: boolean
  erro: string | null
  botao: string
  semente?: number
  aoEnviar: () => void
  children: ReactNode
}) {
  return (
    <form
      className="formulario"
      onSubmit={(e: FormEvent) => {
        e.preventDefault()
        aoEnviar()
      }}
    >
      {children}
      <Erro>{erro}</Erro>
      <Botao type="submit" estilo="cheio" semente={semente} disabled={ocupado || enviar === false}>
        {ocupado ? 'Um momento…' : botao}
      </Botao>
    </form>
  )
}

/** Nome, cor de tinta e estilo de pegada. */
export function CamposDoPerfil({ perfil, aoMudar }: { perfil: Perfil; aoMudar: (p: Perfil) => void }) {
  const grupo = useId()
  return (
    <>
      <Campo
        rotulo="Seu nome no mapa"
        value={perfil.nome}
        maxLength={24}
        autoComplete="given-name"
        required
        onChange={(e) => aoMudar({ ...perfil, nome: e.target.value })}
      />
      <fieldset className="escolha">
        <legend>Cor da tinta</legend>
        {TINTAS.map((tinta) => (
          <label key={tinta} className="opcao">
            <input type="radio" name={`${grupo}t`} checked={perfil.tinta === tinta} onChange={() => aoMudar({ ...perfil, tinta })} />
            <i className="gota" style={{ background: `var(--tinta-${tinta})` }} />
            <span>{NOME_DA_TINTA[tinta]}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="escolha">
        <legend>Pegada</legend>
        {PEGADAS.map((pegada) => (
          <label key={pegada} className="opcao">
            <input type="radio" name={`${grupo}p`} checked={perfil.pegada === pegada} onChange={() => aoMudar({ ...perfil, pegada })} />
            <MarcaDaPessoa estilo={pegada} tinta={perfil.tinta} />
            <span>{NOME_DA_PEGADA[pegada]}</span>
          </label>
        ))}
      </fieldset>
    </>
  )
}

/** Pede um segundo toque, dizendo antes o que vai acontecer. */
export function Confirmar({ rotulo, explicacao, sim, aoConfirmar }: {
  rotulo: string
  explicacao: string
  sim: string
  aoConfirmar: () => Promise<unknown>
}) {
  const [aberto, setAberto] = useState(false)
  const { ocupado, erro, rodar } = usePedido()
  if (!aberto) {
    return <button type="button" className="ligacao ligacao--perigo" onClick={() => setAberto(true)}>{rotulo}</button>
  }
  return (
    <div className="confirmar" role="group" aria-label={rotulo}>
      <p>{explicacao}</p>
      <Erro>{erro}</Erro>
      <div className="etiquetas">
        <button type="button" className="etiqueta etiqueta--perigo" disabled={ocupado} autoFocus onClick={() => rodar(async () => {
          await aoConfirmar()
          setAberto(false)
        })}>{sim}</button>
        <button type="button" className="etiqueta" onClick={() => setAberto(false)}>Agora não</button>
      </div>
    </div>
  )
}
