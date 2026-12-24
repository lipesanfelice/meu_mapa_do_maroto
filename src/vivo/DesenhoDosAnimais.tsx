import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { Caixa } from '../casa/geometria'
import { paraTela, type Vista } from '../editor/vista'
import { PEGADA_FICA, criarPalco, type Alvo } from '../mapa/palco'
import type { AndarId, DadosDaCasa, Ponto } from '../tipos'
import { DesenhoDoAnimal, Patinha } from './desenhos'
import { cantoLivre, ondeEsta, sementeDoTexto, type Animal } from './animais'

/** Onde cada animal está desenhado, em pixels da folha, para responder ao toque. */
export type BichosNaTela = Map<string, Ponto & { raio: number }>

/** Menor que uma pessoa: não disputa o mapa com ela. */
const PORTE = 0.74

/**
 * Os animais em um palco só deles. `ocupados` diz, em cm, onde estão as pessoas:
 * se alguém para onde um animal estava, ele sai da frente.
 */
export function useBichos({ dados, animais, agora, tamanho, animar, quieto, ocupados, desenhar }: {
  dados: DadosDaCasa
  animais: Animal[]
  agora: number
  tamanho: number
  animar: boolean
  /** Ninguém mexe no mapa há um tempo: o passeio espera. */
  quieto: boolean
  ocupados: () => Caixa[]
  desenhar: () => void
}) {
  const [palco] = useState(() => criarPalco<string>())
  const lado = tamanho * PORTE
  const lugares = animais.map((a) => ({ a, onde: ondeEsta(a, dados.comodos, agora) }))
  const chave = JSON.stringify([lado, lugares.map(({ a, onde }) => [a.id, onde?.comodo.id, onde?.volta]), ocupados()])
  const feita = useRef('')
  useLayoutEffect(() => {
    if ((quieto && feita.current) || feita.current === chave) return
    feita.current = chave
    const tomados = ocupados()
    const alvos = lugares.map(({ a, onde }): Alvo<string> => {
      if (!onde) return { id: a.id, onde: null, atual: true }
      const ponto = cantoLivre(dados, onde.comodo, lado, sementeDoTexto(`${a.id}${onde.volta}`), tomados)
      tomados.push({ x: ponto.x - lado / 2, y: ponto.y - lado / 2, l: lado, a: lado })
      return { id: a.id, onde: onde.comodo.id, atual: true, ponto }
    })
    palco.receber(dados, alvos, lado, Date.now(), animar)
    desenhar()
  })
  return palco
}

export type PalcoDosBichos = ReturnType<typeof useBichos>

export function Bichos({ palco, animais, andarId, agora, animar, aumento, vista, escolhido, naTela }: {
  palco: PalcoDosBichos
  animais: Animal[]
  andarId: AndarId
  agora: number
  animar: boolean
  aumento: number
  vista: Vista
  escolhido?: string
  naTela: RefObject<BichosNaTela>
}) {
  const { figuras, rastros } = palco.cena(agora, animar)
  const quem = new Map(animais.map((a) => [a.id, a]))
  const aqui = figuras.filter((f) => f.andarId === andarId && quem.has(f.id))
  /** Para que lado cada um olha. Subindo ou descendo reto, segue olhando para o mesmo lado. */
  const lados = useRef(new Map<string, 1 | -1>())
  useLayoutEffect(() => {
    naTela.current = new Map(aqui.map((f) => [f.id, { ...paraTela(vista, { x: f.ponto.x, y: f.ponto.y - f.lado * aumento * 0.12 }), raio: f.lado * aumento * 0.5 * vista.escala }]))
  })
  return (
    <g className="bichos">
      {rastros.filter((r) => r.andarId === andarId && quem.has(r.id)).map((r) => {
        const { especie, tinta } = quem.get(r.id)!
        const forca = Math.min(1, r.idade / 90) * Math.min(1, (PEGADA_FICA - r.idade) / 1500) * 0.8
        return <g key={r.chave} opacity={forca.toFixed(2)}><Patinha especie={especie} tinta={tinta} x={r.x} y={r.y} angulo={r.angulo} pe={r.pe} altura={r.lado * 0.3 * aumento} /></g>
      })}
      {aqui.map((f) => {
        const { especie, tinta, nome } = quem.get(f.id)!
        const virada = Math.sin((f.angulo * Math.PI) / 180)
        if (Math.abs(virada) > 0.3) lados.current.set(f.id, virada > 0 ? 1 : -1)
        const altura = f.lado * aumento * 0.8
        // Um passinho: sobe e desce enquanto anda.
        const pulo = f.andando ? Math.abs(Math.sin(agora / 110)) * altura * 0.09 : 0
        return (
          <g key={f.id} transform={`translate(${f.ponto.x.toFixed(1)} ${(f.ponto.y + altura * 0.4).toFixed(1)})`} opacity={f.tinta < 1 ? f.tinta.toFixed(2) : undefined} data-animal={nome}>
            {f.id === escolhido && <ellipse className="animal__escolhido" rx={altura * 0.8} ry={altura * 0.3} strokeWidth={1.6 / vista.escala} strokeDasharray={`${4 / vista.escala} ${3 / vista.escala}`} />}
            <ellipse cy={altura * 0.02} rx={altura * 0.5} ry={altura * 0.1} fill="var(--queimado)" opacity={0.28} />
            <g transform={`translate(0 ${(-pulo).toFixed(1)}) scale(${lados.current.get(f.id) ?? 1} 1)`}><DesenhoDoAnimal especie={especie} tinta={tinta} altura={altura} /></g>
          </g>
        )
      })}
    </g>
  )
}
