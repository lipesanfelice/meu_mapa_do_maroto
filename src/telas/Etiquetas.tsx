import { useCallback, useEffect, useState } from 'react'
import { useLoja } from '../casa/loja'
import { comodosDo } from '../casa/operacoes'
import { Botao, BotaoLink } from '../desenho/Botao'
import { QrCode } from '../desenho/QrCode'
import { lerEtiquetas, trocarEtiqueta, type Etiqueta } from '../nuvem/banco'
import { enderecoDoApp } from '../nuvem/cliente'
import { frase } from '../nuvem/erros'
import { enviarPlanta, useNuvem } from '../nuvem/nuvem'
import type { Comodo } from '../tipos'
import { Abrindo } from './Abrindo'
import { Confirmar, Erro } from './moradores/partes'

const linkDa = (e: Etiqueta) => `${enderecoDoApp()}#/aqui/${e.segredo}`

/** Endereço que só existe nesta casa ou neste computador: não vale a pena imprimir. */
const provisorio = () => /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1)/.test(location.hostname)

/** Um cartão por cômodo, com QR code, para imprimir ou gravar em NFC. */
export function Etiquetas() {
  const { conta, casa, planta } = useNuvem()
  const { dados } = useLoja()
  const [etiquetas, setEtiquetas] = useState<Etiqueta[] | null>(null)
  const [falha, setFalha] = useState<string | null>(null)
  const [fora, setFora] = useState<ReadonlySet<string>>(new Set())
  const casaId = casa?.id
  const dono = casa?.eu.papel === 'dono'

  const ler = useCallback(async () => {
    if (!casaId || !dono) return
    setFalha(null)
    try {
      await enviarPlanta()
      setEtiquetas(await lerEtiquetas(casaId))
    } catch (e) {
      setFalha(frase(e))
    }
  }, [casaId, dono])
  useEffect(() => void ler(), [ler])

  if (conta === 'carregando' || planta === 'abrindo' || (dono && !etiquetas && !falha)) return <Abrindo o="as etiquetas" />

  if (!dono || falha || !dados.comodos.length) {
    return (
      <div className="tela moradores">
        <div className="vazio vazio--sozinho">
          <h1 className="titulo">Etiquetas</h1>
          <p>
            {falha ??
              (dono ? 'Cada cômodo da planta ganha uma etiqueta. Desenhe a casa primeiro.'
              : casa ? 'Quem cuida da casa é quem imprime as etiquetas.'
              : 'As etiquetas são de uma casa compartilhada. Entre ou crie a sua em Moradores.')}
          </p>
          {falha ? <Botao semente={5} onClick={() => void ler()}>Tentar de novo</Botao>
            : dono ? <BotaoLink para="/editor" semente={5}>Ir para o editor</BotaoLink>
            : <BotaoLink para="/moradores" semente={5}>Ir para Moradores</BotaoLink>}
        </div>
      </div>
    )
  }

  const andares = [...dados.andares].sort((a, b) => a.nivel - b.nivel)
  const cartoes = andares.flatMap((andar) =>
    comodosDo(dados, andar.id).flatMap((comodo) => {
      const etiqueta = etiquetas!.find((e) => e.comodoId === comodo.id)
      return etiqueta ? [{ comodo, etiqueta, andar: andares.length > 1 ? andar.nome : null }] : []
    }),
  )

  return (
    <div className="tela etiquetas-da-casa">
      <header className="cabecalho nao-imprime">
        <h1 className="titulo">Etiquetas</h1>
        <p>
          Cole uma em cada cômodo. Quem mora na casa aponta a câmera e aparece ali no mapa. Para quem não mora, o link
          não mostra nada.
        </p>
        {provisorio() && (
          <p className="erro">
            Este endereço ({location.host}) só abre na sua rede. Espere o app estar no ar para imprimir, senão os
            códigos não vão funcionar.
          </p>
        )}
        <Botao estilo="cheio" semente={8} disabled={fora.size === cartoes.length} onClick={() => window.print()}>
          Imprimir {fora.size ? `${cartoes.length - fora.size} de ${cartoes.length}` : cartoes.length === 1 ? 'a etiqueta' : `as ${cartoes.length}`}
        </Botao>
        <details>
          <summary>Usar etiquetas NFC</summary>
          <p>
            Compre etiquetas NTAG213 ou maiores. Toque em "Copiar link" no cômodo e grave-o com um app de NFC do seu
            celular, como registro do tipo link (URL). Depois, basta encostar o celular nela. É o mesmo link do QR code.
          </p>
        </details>
      </header>
      <ul className="cartoes">
        {cartoes.map(({ comodo, etiqueta, andar }) => (
          <Cartao
            key={comodo.id}
            comodo={comodo}
            casa={casa!.nome}
            andar={andar}
            link={linkDa(etiqueta)}
            imprime={!fora.has(comodo.id)}
            aoEscolher={(sim) => setFora((f) => new Set(sim ? [...f].filter((id) => id !== comodo.id) : [...f, comodo.id]))}
            aoTrocar={async () => {
              await trocarEtiqueta(casa!.id, comodo.id)
              await ler()
            }}
          />
        ))}
      </ul>
    </div>
  )
}

function Cartao({ comodo, casa, andar, link, imprime, aoEscolher, aoTrocar }: {
  comodo: Comodo
  casa: string
  andar: string | null
  link: string
  imprime: boolean
  aoEscolher: (sim: boolean) => void
  aoTrocar: () => Promise<unknown>
}) {
  const [copiado, setCopiado] = useState(false)
  const [erro, setErro] = useState(false)
  useEffect(() => setCopiado(false), [link])
  return (
    <li className={`cartao-qr${imprime ? '' : ' nao-imprime'}`}>
      <div className="cartao-qr__papel">
        <strong>{comodo.nome}</strong>
        <QrCode texto={link} titulo={`QR code: ${comodo.nome}`} />
        <p>Aponte a câmera para dizer que você está aqui</p>
        <small>{andar ? `${casa}, ${andar}` : casa}</small>
      </div>
      <div className="cartao-qr__acoes nao-imprime">
        <label className="marcar">
          <input type="checkbox" checked={imprime} onChange={(e) => aoEscolher(e.target.checked)} />
          Imprimir
        </label>
        <button
          type="button"
          className="ligacao"
          onClick={() => navigator.clipboard.writeText(link).then(() => setCopiado(true), () => setErro(true))}
        >
          {copiado ? 'Link copiado' : 'Copiar link'}
        </button>
        {erro && <><Erro>Não deu para copiar. O link é este:</Erro><small className="link-inteiro">{link}</small></>}
        <Confirmar
          rotulo="Trocar link"
          explicacao={`O papel e a NFC atuais de ${comodo.nome} param de funcionar.`}
          sim="Trocar"
          aoConfirmar={aoTrocar}
        />
      </div>
    </li>
  )
}
