import { useId, useState } from 'react'
import { loja, useLoja } from '../casa/loja'
import { NOME_DA_TINTA } from '../desenho/Pegadas'
import { Gaveta } from '../editor/Gaveta'
import { podeDesenhar, useNuvem } from '../nuvem/nuvem'
import { Campo, Confirmar, Erro, usePedido } from '../telas/moradores/partes'
import { TINTAS, type ComodoId } from '../tipos'
import { ESPECIES, NOME_DA_ESPECIE, TAMANHO_DO_NOME_DO_ANIMAL, type Especie } from './animais'
import { CREDITO, procurarCidade, type Achado } from './clima'
import { FichaDoAnimal } from './desenhos'
import { TAMANHO_DO_NOME_MAGICO, batizar, ideiaDeNome, ideiasPara } from './nomes'
import { abrirVivo, guardarAnimal, mudarCidade, novoIdDeAnimal, tirarAnimal, useTelaDoVivo, useVivo } from './vivo'

const fechar = () => abrirVivo(null)

/** Nomes mágicos, cidade do céu e animais. Uma gaveta por vez, por cima de qualquer tela. */
export function GavetasDoVivo() {
  const tela = useTelaDoVivo()
  const nuvem = useNuvem()
  if (!tela) return null
  if (tela.qual === 'nomes') return podeDesenhar(nuvem) ? <div className="ajustes"><NomesMagicos /></div> : null
  if (!nuvem.casa) return null
  if (tela.qual === 'cidade') return nuvem.casa.eu.papel === 'dono' ? <div className="ajustes"><CidadeDoCeu /></div> : null
  return <div className="ajustes"><FichaDeAnimal key={tela.id ?? 'novo'} id={tela.id} /></div>
}

/* ---- Nomes mágicos ---- */

function NomesMagicos() {
  const { dados } = useLoja()
  const [nomes, setNomes] = useState(() => new Map(dados.comodos.map((c) => [c.id, c.nomeMagico ?? ''])))
  const [vez, setVez] = useState(1)
  const mudar = (id: ComodoId, nome: string) => setNomes(new Map(nomes).set(id, nome))
  const andares = [...dados.andares].sort((a, b) => b.nivel - a.nivel).filter((a) => dados.comodos.some((c) => c.andarId === a.id))
  return (
    <Gaveta titulo="Nomes mágicos" aoFechar={fechar}>
      <p>Um apelido para cada cômodo, que toda a casa vê no mapa. Em branco, fica o nome comum.</p>
      <button type="button" className="etiqueta" onClick={() => setNomes(ideiasPara(dados.comodos, nomes))}>Sugerir os que faltam</button>
      <form
        className="formulario"
        onSubmit={(e) => {
          e.preventDefault()
          loja.mudar(batizar(loja.ler().dados, nomes), andares[0]!.id)
          fechar()
        }}
      >
        {andares.map((a) => (
          <fieldset key={a.id} className="batismo">
            {andares.length > 1 && <legend>{a.nome}</legend>}
            {dados.comodos.filter((c) => c.andarId === a.id).map((c) => (
              <div key={c.id} className="batismo__comodo">
                <Campo rotulo={c.nome} value={nomes.get(c.id) ?? ''} maxLength={TAMANHO_DO_NOME_MAGICO} autoComplete="off" onChange={(e) => mudar(c.id, e.target.value)} />
                <button
                  type="button"
                  className="ligacao"
                  aria-label={`Outra ideia para ${c.nome}`}
                  onClick={() => {
                    setVez(vez + 1)
                    mudar(c.id, ideiaDeNome(c.tipo, [...nomes.values()], vez))
                  }}
                >
                  Ideia
                </button>
              </div>
            ))}
          </fieldset>
        ))}
        <button type="submit" className="etiqueta etiqueta--cheia">Guardar os nomes</button>
      </form>
    </Gaveta>
  )
}

/* ---- Cidade ---- */

function CidadeDoCeu() {
  const { cidade } = useVivo()
  const [busca, setBusca] = useState('')
  const [achados, setAchados] = useState<Achado[] | null>(null)
  const { ocupado, erro, rodar } = usePedido()
  return (
    <Gaveta titulo="Céu da casa" aoFechar={fechar}>
      <p>{cidade ? <>O céu do mapa segue o tempo em <strong>{cidade.nome}</strong>.</> : 'Escolha a cidade, e o céu do mapa segue o sol e a chuva de lá. Sem cidade, ele segue só o relógio.'}</p>
      <form className="formulario" onSubmit={(e) => {
        e.preventDefault()
        void rodar(async () => setAchados(await procurarCidade(busca.trim())))
      }}>
        <Campo rotulo="Cidade" type="search" value={busca} maxLength={60} autoComplete="off" enterKeyHint="search" onChange={(e) => setBusca(e.target.value)} />
        <button type="submit" className="etiqueta etiqueta--cheia" disabled={busca.trim().length < 2}>{ocupado ? 'Um momento…' : 'Procurar'}</button>
      </form>
      <Erro>{erro}</Erro>
      {achados && (
        <div role="status">
          {achados.length === 0 && <p>Não achei essa cidade. Confira como se escreve.</p>}
          <ul className="achados">
            {achados.map(({ onde, ...c }) => (
              <li key={`${c.latitude} ${c.longitude} ${c.nome} ${onde}`}>
                <button type="button" className="etiqueta" onClick={() => rodar(async () => {
                  await mudarCidade(c)
                  fechar()
                })}>
                  {c.nome}
                  {onde && <small>{onde}</small>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {cidade && <button type="button" className="ligacao" onClick={() => rodar(() => mudarCidade(null))}>Tirar a cidade</button>}
      <p><small>
        O tempo vem do <a href={CREDITO} target="_blank" rel="noreferrer">Open-Meteo.com</a>. Cada aparelho pergunta pela cidade, com a posição arredondada em uns 10 km. Nada sobre a casa ou as pessoas vai junto.
      </small></p>
    </Gaveta>
  )
}

/* ---- Animais ---- */

function FichaDeAnimal({ id }: { id?: string }) {
  const { animais } = useVivo()
  const { dados } = useLoja()
  const antes = animais.find((a) => a.id === id)
  const [novo] = useState(novoIdDeAnimal)
  const [nome, setNome] = useState(antes?.nome ?? '')
  const [especie, setEspecie] = useState<Especie>(antes?.especie ?? 'gato')
  const [tinta, setTinta] = useState(antes?.tinta ?? 'sepia')
  const existe = dados.comodos.some((c) => c.id === antes?.comodoId)
  const [comodoId, setComodoId] = useState<ComodoId | ''>(existe ? antes!.comodoId! : '')
  const { ocupado, erro, rodar } = usePedido()
  const grupo = useId()
  if (id && !antes) return <Gaveta titulo="Animal da casa" aoFechar={fechar}><p>Este animal não está mais no mapa.</p></Gaveta>
  return (
    <Gaveta titulo={antes ? antes.nome : 'Novo animal'} aoFechar={fechar}>
      <p>É um enfeite do mapa: ele não mostra onde o animal está de verdade.</p>
      <form className="formulario" onSubmit={(e) => {
        e.preventDefault()
        void rodar(async () => {
          await guardarAnimal({ id: antes?.id ?? novo, nome: nome.trim(), especie, tinta, comodoId: comodoId || null })
          fechar()
        })
      }}>
        <Campo rotulo="Nome" value={nome} maxLength={TAMANHO_DO_NOME_DO_ANIMAL} autoComplete="off" required onChange={(e) => setNome(e.target.value)} />
        <fieldset className="escolha">
          <legend>Animal</legend>
          {ESPECIES.map((e) => (
            <label key={e} className="opcao">
              <input type="radio" name={`${grupo}e`} checked={especie === e} onChange={() => setEspecie(e)} />
              <FichaDoAnimal especie={e} tinta={tinta} />
              <span>{NOME_DA_ESPECIE[e]}</span>
            </label>
          ))}
        </fieldset>
        <fieldset className="escolha">
          <legend>Cor da tinta</legend>
          {TINTAS.map((t) => (
            <label key={t} className="opcao">
              <input type="radio" name={`${grupo}t`} checked={tinta === t} onChange={() => setTinta(t)} />
              <i className="gota" style={{ background: `var(--tinta-${t})` }} />
              <span>{NOME_DA_TINTA[t]}</span>
            </label>
          ))}
        </fieldset>
        <div className="entrada">
          <label htmlFor={`${grupo}o`}>Onde fica no mapa</label>
          <select id={`${grupo}o`} value={comodoId} onChange={(e) => setComodoId(e.target.value as ComodoId | '')}>
            <option value="">Passeando pela casa</option>
            {dados.comodos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
        <Erro>{erro}</Erro>
        <button type="submit" className="etiqueta etiqueta--cheia" disabled={!nome.trim()}>{ocupado ? 'Um momento…' : antes ? 'Guardar' : 'Pôr no mapa'}</button>
      </form>
      {antes && (
        <Confirmar rotulo="Tirar do mapa" explicacao={`${antes.nome} some do mapa de toda a casa.`} sim={`Tirar ${antes.nome}`} aoConfirmar={async () => {
          await tirarAnimal(antes.id)
          fechar()
        }} />
      )}
    </Gaveta>
  )
}

/* ---- Blocos da tela Moradores ---- */

export function BlocoDosAnimais() {
  const { animais } = useVivo()
  const { dados } = useLoja()
  return (
    <section className="bloco">
      <h2>Animais da casa</h2>
      <p>Passeiam pelo mapa de enfeite, ou ficam onde alguém os puser. Não mostram onde estão de verdade.</p>
      {animais.length > 0 && (
        <ul className="pessoas">
          {animais.map((a) => (
            <li key={a.id}>
              <FichaDoAnimal especie={a.especie} tinta={a.tinta} />
              <div>
                <strong style={{ color: `var(--tinta-${a.tinta})` }}>{a.nome}</strong>
                <span>{dados.comodos.some((c) => c.id === a.comodoId) ? `posto à mão: ${dados.comodos.find((c) => c.id === a.comodoId)!.nome}` : 'passeando de enfeite'}</span>
              </div>
              <button type="button" className="ligacao" aria-label={`Mudar ${a.nome}`} onClick={() => abrirVivo({ qual: 'animal', id: a.id })}>Mudar</button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="etiqueta" onClick={() => abrirVivo({ qual: 'animal' })}>Novo animal</button>
    </section>
  )
}

export function BlocoDoCeu() {
  const { cidade } = useVivo()
  return (
    <section className="bloco">
      <h2>Céu da casa</h2>
      <p>{cidade ? `O céu do mapa segue o tempo em ${cidade.nome}.` : 'O céu do mapa segue só o relógio. Com a cidade, segue também o sol e a chuva.'}</p>
      <button type="button" className="etiqueta" onClick={() => abrirVivo({ qual: 'cidade' })}>{cidade ? 'Mudar a cidade' : 'Escolher a cidade'}</button>
    </section>
  )
}
