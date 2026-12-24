import { Link } from 'react-router'
import { mancha, sorteio } from '../desenho/traco'
import { Traco } from '../desenho/DesenhoDoTraco'
import { atualizar, useNuvem } from '../nuvem/nuvem'
import { Abrindo } from './Abrindo'
import { Casa, SairDaConta } from './moradores/Casa'
import { Entrada, SenhaNova } from './moradores/Entrada'
import { NovaCasa } from './moradores/NovaCasa'

const MEDALHOES = [7, 8, 9].map((semente) => {
  const r = sorteio(semente * 31)
  return {
    semente,
    fora: mancha(70, 88, 62, r, 0.012, 22, 1.27),
    dentro: mancha(70, 88, 54, r, 0.012, 22, 1.29),
    laco: `M70 9C62-1 50 1 52 7S64 11 70 9C78-1 90 1 88 7S76 11 70 9`,
  }
})

export function Moradores() {
  const nuvem = useNuvem()
  const { conta, casa, casas, trocandoSenha } = nuvem

  if (conta === 'carregando' || (typeof conta !== 'string' && !casas && !nuvem.aviso)) return <Abrindo />

  const quieto = conta === 'desligada'
  return (
    <div className="tela moradores">
      <header className="cabecalho">
        <h1 className="titulo">{casa?.nome ?? 'Moradores'}</h1>
        {!casa && <p>{quieto ? 'Cada pessoa da casa tem um nome, uma cor de tinta e um par de pegadas no mapa.' : 'Entre para guardar a planta e dividir a casa com quem mora com você.'}</p>}
      </header>
      {quieto ? (
        <>
          <Medalhoes />
          <div className="vazio">
            <h2>As contas estão desligadas</h2>
            <p>Falta ligar este endereço ao Supabase. Enquanto isso, a planta fica salva neste aparelho.</p>
          </div>
        </>
      ) : trocandoSenha ? (
        <SenhaNova />
      ) : conta === 'fora' ? (
        <>
          <Entrada />
          {/* No app instalado não há barra de endereço: o tablet chega ao quadro por aqui. */}
          <div className="ligacoes-soltas">
            <p>Este aparelho vai ficar na parede? Ele não precisa de conta.</p>
            <Link className="ligacao" to="/quadro">Abrir um quadro</Link>
          </div>
        </>
      ) : casa && casas ? (
        <Casa key={casa.id} casa={casa} />
      ) : casas ? (
        <>
          <NovaCasa />
          <div className="ligacoes-soltas">
            <p>Recebeu um convite? Abra o link que mandaram para você.</p>
            <SairDaConta />
          </div>
        </>
      ) : (
        <button type="button" className="etiqueta tentar" onClick={() => void atualizar()}>Tentar de novo</button>
      )}
    </div>
  )
}

function Medalhoes() {
  return (
    <div className="galeria" aria-hidden="true">
        {MEDALHOES.map((m) => (
          <svg key={m.semente} viewBox="0 -4 140 176">
            <path d={m.dentro} fill="var(--papel-claro)" opacity={0.6} />
            <Traco d={m.fora} strokeWidth={2} />
            <Traco d={m.dentro} strokeWidth={1} opacity={0.75} />
            <Traco d={m.laco} strokeWidth={1.4} />
            <path
              className="pontilhado"
              d="M70 55c12 0 18 9 17 20s-8 19-17 19-17-8-17-19 5-20 17-20ZM33 134c3-20 18-31 37-31s34 11 37 31"
            />
          </svg>
        ))}
      </div>
  )
}
