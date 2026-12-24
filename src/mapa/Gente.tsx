import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type RefObject } from 'react'
import { useAjustes } from '../ajustes/ajustes'
import type { Caixa } from '../casa/geometria'
import type { NaTela } from '../correio/VooDaCoruja'
import { Pegadas, UmaPegada } from '../desenho/Pegadas'
import { mancha, sorteio } from '../desenho/traco'
import { paraTela, type Vista } from '../editor/vista'
import { haQuanto } from '../presenca/regras'
import { tocar } from '../som/sons'
import { Bichos, useBichos, type BichosNaTela } from '../vivo/DesenhoDosAnimais'
import type { Animal } from '../vivo/animais'
import type { AndarId, DadosDaCasa, Morador, MoradorId, Ponto } from '../tipos'
import { arrumar, deslizar, type Faixa, type Lugares } from './faixas'
import { PEGADA_FICA, criarPalco, type Alvo, type Figura } from './palco'

export interface Pessoa {
  morador: Morador
  alvo: Alvo
  /** De quando é a última notícia, se ela já ficou velha. */
  vistoEm: number | null
  /** Vai na faixa, ao lado do nome: "visita". */
  nota?: string
}

interface Props {
  dados: DadosDaCasa
  andarId: AndarId
  pessoas: Pessoa[]
  vista: Vista
  /** Lado das pegadas de cada pessoa, em cm. */
  tamanho: number
  /** Escala com a casa toda à vista. */
  escalaInteira: number
  area: Caixa
  tapados: Caixa[]
  nomes: Caixa[]
  seguido: MoradorId | null
  /** Preenchido a cada desenho: serve para tocar em alguém e para a coruja saber onde pousar. */
  posicoes: RefObject<NaTela>
  animais: Animal[]
  animalId?: string
  bichosNaTela: RefObject<BichosNaTela>
  /** Ninguém mexe no mapa há um tempo. */
  quieto: boolean
  /** Chamado a cada quadro em que a pessoa seguida caminha neste andar. */
  aoCaminhar: (cm: Ponto) => void
  /** Chamado quando a pessoa seguida passa para outro andar. */
  aoTrocarDeAndar: (id: AndarId) => void
}

const ALTURA = 26
const LARGURA_MAXIMA = 156

/** As pessoas no mapa. Só se redesenha a cada quadro enquanto alguém se mexe. */
export function Gente({ dados, andarId, pessoas, vista, tamanho, escalaInteira, area, tapados, nomes, seguido, posicoes, animais, animalId, bichosNaTela, quieto, aoCaminhar, aoTrocarDeAndar }: Props) {
  const { parado } = useAjustes()
  const animar = !parado
  const [palco] = useState(() => criarPalco<MoradorId>())
  const [, quadro] = useReducer((n: number) => n + 1, 0)
  const alvos = JSON.stringify(pessoas.map((p) => p.alvo))

  useLayoutEffect(() => {
    palco.receber(dados, JSON.parse(alvos) as Alvo[], tamanho, Date.now(), !parado)
    quadro()
    // Mudar o ajuste não move ninguém: `parado` só vale para a próxima notícia.
  }, [palco, dados, alvos, tamanho])

  const agora = Date.now()
  const bichos = useBichos({
    dados, animais, agora, tamanho, animar, quieto, desenhar: quadro,
    ocupados: () => palco.lugares().map(({ ponto: p, lado }) => ({ x: Math.round(p.x - lado / 2), y: Math.round(p.y - lado / 2), l: Math.round(lado), a: Math.round(lado) })),
  })
  const { figuras, rastros } = palco.cena(agora, animar)
  const secando = animar ? palco.secando(agora) : []
  const quem = new Map(pessoas.map((p) => [p.morador.id, p]))
  // Ao aproximar, as pegadas crescem menos que a casa, para sobrar chão.
  const aumento = vista.escala > escalaInteira ? Math.sqrt(escalaInteira / vista.escala) : 1
  const aqui = figuras.filter((f) => f.andarId === andarId && quem.has(f.id))

  /* Faixas */
  const larguraDe = useMedida(quadro)
  const lugares = useRef<{ mapa: Lugares; em: number }>({ mapa: new Map(), em: agora })
  const visivel = (f: Figura) => {
    const p = paraTela(vista, f.ponto)
    return p.x > area.x - 10 && p.y > area.y - 10 && p.x < area.x + area.l + 10 && p.y < area.y + area.a + 10
  }
  const faixas = aqui.filter(visivel).map((f): Faixa & { figura: Figura; texto: string; nota: string } => {
    const { morador, vistoEm, nota: propria = '' } = quem.get(f.id)!
    const nota = !f.atual && vistoEm ? haQuanto(vistoEm, agora) : propria
    const { texto, l } = larguraDe(morador.nome, nota)
    return { id: f.id, ancora: paraTela(vista, f.ponto), raio: f.lado * aumento * 0.5 * vista.escala, l, a: ALTURA, andando: f.andando, desce: f.andando && Math.cos((f.angulo * Math.PI) / 180) < -0.35, figura: f, texto, nota }
  })
  const destino = arrumar(faixas, { area, tapados, nomes })
  const { lugares: postas, parou } = animar
    ? deslizar(faixas, lugares.current.mapa, destino, Math.min(60, agora - lugares.current.em), area)
    : { lugares: destino, parou: true }

  useEffect(() => {
    posicoes.current = new Map(faixas.map((f) => {
      const lugar = postas.get(f.id)!
      return [f.id as MoradorId, { ...f.ancora, raio: f.raio, faixa: { x: f.ancora.x + lugar.x, y: f.ancora.y + lugar.y, l: f.l, a: f.a } }]
    }))
    lugares.current = { mapa: postas, em: agora }
    // Os dois, sempre: cada palco arruma as próprias sobras.
    const mexendo = [palco.mexendo(agora), bichos.mexendo(agora)].some(Boolean)
    if (!mexendo && parou) return
    if (!animar) return
    const q = requestAnimationFrame(quadro)
    return () => cancelAnimationFrame(q)
  })

  /* Sons: só do andar que está na tela, e um por quadro. */
  const ouvido = useRef({ passo: '', andando: new Set<MoradorId>() })
  useEffect(() => {
    const novo = rastros.find((r) => r.andarId === andarId && r.idade < 120 && r.chave !== ouvido.current.passo)
    if (novo) {
      ouvido.current.passo = novo.chave
      tocar(novo.pe === 1 ? 'passo_d' : 'passo_e')
    }
    if (aqui.some((f) => !f.andando && ouvido.current.andando.has(f.id))) tocar('pingo')
    ouvido.current.andando = new Set(aqui.filter((f) => f.andando).map((f) => f.id))
  })

  /* Seguir quem foi procurado, quando sobe ou desce a escada. */
  const andarDoSeguido = figuras.find((f) => f.id === seguido)?.andarId
  const anterior = useRef<{ id: MoradorId | null; andar?: AndarId }>({ id: null })
  useEffect(() => {
    const antes = anterior.current
    anterior.current = { id: seguido, andar: andarDoSeguido }
    if (seguido && antes.id === seguido && antes.andar && andarDoSeguido && antes.andar !== andarDoSeguido) aoTrocarDeAndar(andarDoSeguido)
  }, [seguido, andarDoSeguido, aoTrocarDeAndar])
  useEffect(() => {
    const f = aqui.find((q) => q.id === seguido)
    if (f?.andando) aoCaminhar(f.ponto)
  })

  return (
    <g className="gente" aria-hidden="true">
      <g transform={`scale(${vista.escala}) translate(${-vista.x} ${-vista.y})`}>
        <Bichos palco={bichos} animais={animais} andarId={andarId} agora={agora} animar={animar} aumento={aumento} vista={vista} escolhido={animalId} naTela={bichosNaTela} />
        {rastros.filter((r) => r.andarId === andarId && quem.has(r.id)).map((r) => {
          const { tinta, pegada } = quem.get(r.id)!.morador
          // Encharca em um instante, fica um pouco e seca.
          const forca = Math.min(1, r.idade / 90) * Math.min(1, (PEGADA_FICA - r.idade) / 1500)
          return (
            <g key={r.chave} opacity={forca.toFixed(2)}>
              <UmaPegada estilo={pegada} tinta={tinta} pe={r.pe} x={r.x} y={r.y} angulo={r.angulo} altura={r.lado * 0.56 * aumento * (1 + 0.16 * Math.max(0, 1 - r.idade / 160))} />
            </g>
          )
        })}
        {secando.filter((f) => f.lugar.andarId === andarId && quem.has(f.id)).map((f) => (
          <g key={`${f.id}-${f.em}`} opacity={f.tinta.toFixed(2)}>
            <Parada figura={{ ...f, ponto: f.lugar.ponto, atual: true }} morador={quem.get(f.id)!.morador} aumento={aumento} escala={vista.escala} />
          </g>
        ))}
        {aqui.filter((f) => !f.andando).map((f) => (
          <Parada key={f.id} figura={f} morador={quem.get(f.id)!.morador} aumento={aumento} escala={vista.escala} procurado={f.id === seguido} />
        ))}
      </g>
      {faixas.map((f) => {
        const lugar = postas.get(f.id)!
        const { tinta } = quem.get(f.id as MoradorId)!.morador
        return (
          <g key={f.id} opacity={f.figura.tinta < 1 ? f.figura.tinta.toFixed(2) : undefined} transform={`translate(${f.ancora.x.toFixed(1)} ${f.ancora.y.toFixed(1)})`}>
            <Fio de={lugar} l={f.l} raio={f.raio} tinta={tinta} />
            <g transform={`translate(${lugar.x.toFixed(1)} ${lugar.y.toFixed(1)})`} data-faixa={f.texto}>
              <Papelzinho l={f.l} tinta={tinta} velho={!f.figura.atual} />
              <text className="faixa__nome" x={13} y={18.5}>
                {f.texto}
                {f.nota && <tspan className="faixa__nota" dx={6}>{f.nota}</tspan>}
              </text>
            </g>
          </g>
        )
      })}
    </g>
  )
}

/** O par de pegadas de quem está parado, dentro de um anel de tinta. */
function Parada({ figura: f, morador: m, aumento, escala, procurado }: {
  figura: Pick<Figura, 'ponto' | 'angulo' | 'lado' | 'atual' | 'tinta'>
  morador: Morador
  aumento: number
  escala: number
  procurado?: boolean
}) {
  const lado = f.lado * aumento
  const cor = `var(--tinta-${m.tinta})`
  const pingo = useMemo(() => mancha(0, 0, 10, sorteio(m.nome.length * 97 + 5), 0.28, 16), [m.nome])
  return (
    <g transform={`translate(${f.ponto.x} ${f.ponto.y})`}>
      {procurado && <circle className="procurado" r={lado * 0.5} stroke={cor} strokeWidth={3 / escala} />}
      {f.tinta < 1 && <path d={pingo} fill={cor} transform={`scale(${(lado / 20) * (0.35 + 0.75 * f.tinta)})`} opacity={(0.75 * (1 - f.tinta)).toFixed(2)} />}
      <g opacity={f.tinta < 1 ? (f.tinta ** 2).toFixed(2) : undefined}>
        <circle
          r={lado * 0.48}
          fill="var(--papel-claro)"
          stroke={cor}
          strokeWidth={1.5 / escala}
          strokeDasharray={f.atual ? undefined : `${4 / escala} ${3 / escala}`}
        />
        <g transform={`rotate(${f.angulo.toFixed(1)})`} opacity={f.atual ? undefined : 0.6}>
          <Pegadas tamanho={lado * 0.68} estilo={m.pegada} tinta={m.tinta} />
        </g>
      </g>
    </g>
  )
}

/** Tira de papel rasgada nas pontas, com uma costura na cor da pessoa. */
function Papelzinho({ l, tinta, velho }: { l: number; tinta: string; velho: boolean }) {
  const d = useMemo(() => {
    const r = sorteio(Math.round(l) * 13 + 7)
    const rasgo = (x: number, sentido: 1 | -1) =>
      Array.from({ length: 6 }, (_, i) => `L${(x + (r() - 0.5) * 3.4).toFixed(1)} ${(sentido === 1 ? 1 + (i + 1) * 4 : ALTURA - 1 - (i + 1) * 4).toFixed(1)}`).slice(0, 5).join('')
    return `M1 1L${l / 2} ${(0.6 + r()).toFixed(1)}L${l - 1} 1${rasgo(l - 1.6, 1)}L${l - 1} ${ALTURA - 1}L${l / 2} ${(ALTURA - 1.4 + r() * 0.8).toFixed(1)}L1 ${ALTURA - 1}${rasgo(1.6, -1)}Z`
  }, [l])
  const cor = `var(--tinta-${tinta})`
  return (
    <>
      <path d={d} fill="#000" opacity={0.18} transform="translate(1 2)" />
      <path d={d} fill="var(--papel-claro)" stroke={cor} strokeWidth={1.3} strokeDasharray={velho ? '4 3' : undefined} />
      <path d={`M7 5V${ALTURA - 5}`} stroke={cor} strokeWidth={3} strokeDasharray="4 3.5" strokeLinecap="butt" />
    </>
  )
}

/** Liga a faixa à pessoa quando as duas ficam longe. */
function Fio({ de, l, raio, tinta }: { de: { x: number; y: number }; l: number; raio: number; tinta: string }) {
  const perto = { x: Math.max(de.x + 6, Math.min(de.x + l - 6, 0)), y: Math.max(de.y, Math.min(de.y + ALTURA, 0)) }
  const longe = Math.hypot(perto.x, perto.y)
  if (longe < raio + 7) return null
  const k = raio / longe
  return <path d={`M${(perto.x * k).toFixed(1)} ${(perto.y * k).toFixed(1)}L${perto.x.toFixed(1)} ${perto.y.toFixed(1)}`} stroke={`var(--tinta-${tinta})`} strokeWidth={1.4} />
}

/** Mede o nome com a letra de verdade e corta o que não cabe. O nome inteiro está na lista. */
function useMedida(remedir: () => void) {
  const guardadas = useRef(new Map<string, { texto: string; l: number }>())
  useEffect(() => {
    void document.fonts?.ready.then(() => {
      guardadas.current.clear()
      remedir()
    })
  }, [remedir])
  return (nome: string, nota: string) => {
    const chave = `${nome}|${nota}`
    const pronta = guardadas.current.get(chave)
    if (pronta) return pronta
    const pena = (tela ??= document.createElement('canvas').getContext('2d'))
    const medir = (t: string, letra: string) => {
      if (!pena) return t.length * 8
      pena.font = `${letra} Alegreya, Palatino, Georgia, serif`
      return pena.measureText(t).width
    }
    const sobra = nota ? medir(nota, '500 14px') + 6 : 0
    let texto = nome
    while (texto.length > 3 && medir(texto, '700 16px') + sobra + 23 > LARGURA_MAXIMA) texto = `${texto.replace(/…$/, '').slice(0, -1).trimEnd()}…`
    const medida = { texto, l: Math.ceil(medir(texto, '700 16px') + sobra + 23) }
    guardadas.current.set(chave, medida)
    return medida
  }
}

let tela: CanvasRenderingContext2D | null = null
