import { useState } from 'react'
import { useLoja } from '../../casa/loja'
import { MarcaDaPessoa } from '../../desenho/Pegadas'
import type { CasaCompartilhada, Perfil } from '../../nuvem/banco'
import {
  irParaCasa, mudarPerfil, plantaDoAparelho, removerMorador, sairDaCasa, sairDaConta, usarPlantaDoAparelho, useNuvem,
} from '../../nuvem/nuvem'
import type { DadosDaCasa, Presenca } from '../../tipos'
import { Convites } from './Convites'
import { MinhaPresenca } from './MinhaPresenca'
import { NovaCasa } from './NovaCasa'
import { CamposDoPerfil, Confirmar, Erro, Formulario, usePedido } from './partes'

export function ondeEsta(p: Presenca | undefined, dados: DadosDaCasa): string {
  if (p?.situacao === 'fora') return 'fora de casa'
  if (p?.situacao !== 'em_casa') return 'sem informação'
  return dados.comodos.find((c) => c.id === p.comodoId)?.nome ?? 'em casa'
}

export function Casa({ casa }: { casa: CasaCompartilhada }) {
  const { casas, presencas, minha, planta } = useNuvem()
  const { dados } = useLoja()
  const [outra, setOutra] = useState(false)
  const [editando, setEditando] = useState(false)
  const souDono = casa.eu.papel === 'dono'
  const sobrando = casas!.length > 0 && souDono && planta === 'salva' && !dados.comodos.length && plantaDoAparelho()

  if (outra) return <NovaCasa aoDesistir={() => setOutra(false)} />
  if (editando) return <EditarPerfil casa={casa} aoFechar={() => setEditando(false)} />

  return (
    <div className="casa-aberta">
      {casas!.length > 1 && (
        <div className="etiquetas casa-aberta__casas" role="group" aria-label="Casa">
          {casas!.map((c) => (
            <button key={c.id} type="button" className="etiqueta" aria-pressed={c.id === casa.id} onClick={() => irParaCasa(c.id)}>{c.nome}</button>
          ))}
        </div>
      )}

      <div className="casa-aberta__coluna">
        <section className="bloco">
          <h2>Quem mora aqui</h2>
          <ul className="pessoas">
            {casa.moradores.map((m) => (
              <li key={m.id}>
                <MarcaDaPessoa estilo={m.pegada} tinta={m.tinta} />
                <div>
                  <strong style={{ color: `var(--tinta-${m.tinta})` }}>{m.nome}</strong>
                  {m.id === casa.eu.id && ' (você)'}
                  {m.papel === 'dono' && <small> cuida da casa</small>}
                  <span>
                    {ondeEsta(presencas.find((p) => p.moradorId === m.id), dados)}
                    {m.id === casa.eu.id && minha?.invisivel && ', invisível'}
                  </span>
                </div>
                {m.id === casa.eu.id ? (
                  <button type="button" className="ligacao" onClick={() => setEditando(true)}>Mudar</button>
                ) : souDono ? (
                  <Confirmar
                    rotulo="Remover"
                    explicacao={`${m.nome} para de ver a casa agora, e os links de convite abertos são cancelados.`}
                    sim={`Remover ${m.nome}`}
                    aoConfirmar={() => removerMorador(m.id)}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        </section>
        {souDono && <Convites key={casa.id} />}
      </div>

      <div className="casa-aberta__coluna">
        {sobrando && <PlantaSobrando comodos={sobrando.comodos.length} />}
        <MinhaPresenca />
        <section className="bloco">
          <h2>Sua conta</h2>
          <button type="button" className="ligacao" onClick={() => setOutra(true)}>Criar outra casa</button>
          <SairDaConta />
          <Confirmar rotulo="Sair desta casa" explicacao={oQueAcontece(casa)} sim="Sair da casa" aoConfirmar={sairDaCasa} />
        </section>
      </div>
    </div>
  )
}

function oQueAcontece({ eu, moradores }: CasaCompartilhada): string {
  const outros = moradores.filter((m) => m.id !== eu.id)
  if (!outros.length) return 'Só você mora aqui: a casa e a planta serão apagadas para sempre.'
  const base = 'Você para de ver a planta e some do mapa. Para voltar, só com um novo convite.'
  // Os moradores vêm em ordem de chegada, a mesma regra que o banco usa.
  return eu.papel === 'dono' ? `${base} Quem passa a cuidar da casa é ${outros[0]!.nome}.` : base
}

function PlantaSobrando({ comodos }: { comodos: number }) {
  const { ocupado, erro, rodar } = usePedido()
  return (
    <section className="bloco">
      <h2>Há uma planta neste aparelho</h2>
      <p>Você desenhou {comodos === 1 ? '1 cômodo' : `${comodos} cômodos`} antes de entrar, e esta casa ainda está vazia.</p>
      <button type="button" className="etiqueta" disabled={ocupado} onClick={() => rodar(usarPlantaDoAparelho)}>Usar nesta casa</button>
      <Erro>{erro}</Erro>
    </section>
  )
}

function EditarPerfil({ casa, aoFechar }: { casa: CasaCompartilhada; aoFechar: () => void }) {
  const { nome, tinta, pegada } = casa.eu
  const [perfil, setPerfil] = useState<Perfil>({ nome, tinta, pegada })
  const { ocupado, erro, rodar } = usePedido()
  return (
    <div className="com-ligacoes">
      <Formulario ocupado={ocupado} erro={erro} botao="Guardar" aoEnviar={() => rodar(async () => {
        await mudarPerfil({ ...perfil, nome: perfil.nome.trim() })
        aoFechar()
      })}>
        <h2>Você em {casa.nome}</h2>
        <CamposDoPerfil perfil={perfil} aoMudar={setPerfil} />
      </Formulario>
      <div className="ligacoes"><button type="button" className="ligacao" onClick={aoFechar}>Voltar</button></div>
    </div>
  )
}

export function SairDaConta() {
  const { conta } = useNuvem()
  const [falta, setFalta] = useState(false)
  const { ocupado, erro, rodar } = usePedido()
  if (typeof conta === 'string') return null
  return (
    <div>
      <button type="button" className="ligacao" disabled={ocupado} onClick={() => rodar(async () => setFalta(!(await sairDaConta())))}>
        Sair da conta {conta.email}
      </button>
      {falta && (
        <div className="confirmar" role="alert">
          <p>Há desenho que ainda não chegou ao banco. Se sair agora, ele se perde.</p>
          <div className="etiquetas">
            <button type="button" className="etiqueta etiqueta--perigo" onClick={() => rodar(() => sairDaConta(true))}>Sair e perder</button>
            <button type="button" className="etiqueta" onClick={() => setFalta(false)}>Ficar</button>
          </div>
        </div>
      )}
      <Erro>{erro}</Erro>
    </div>
  )
}
