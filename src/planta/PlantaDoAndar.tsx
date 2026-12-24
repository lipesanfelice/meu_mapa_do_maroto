import { memo, useMemo } from 'react'
import { MEIA_PAREDE, limitar, paredesDe, type Caixa, type Parede } from '../casa/geometria'
import { andarVizinho, caixaDaEscada, caixaDoComodo, caixaDoMovel, comodosDo, escadasDo } from '../casa/operacoes'
import { arco, linha, sorteio } from '../desenho/traco'
import type { AndarId, Comodo, DadosDaCasa, Porta } from '../tipos'
import { DesenhoDaEscada, DesenhoDoMovel } from './DesenhoDoMovel'

/** Semente fixa a partir de um id: o traço de cada coisa não muda entre um desenho e outro. */
function sementeDe(texto: string): number {
  let h = 2166136261
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619)
  return h >>> 0
}

interface Props {
  dados: DadosDaCasa
  andarId: AndarId
  /** Pixels por centímetro: serve para o traço e as letras não sumirem de longe. */
  escala: number
  /** Risca de leve as paredes do andar de baixo, para alinhar os dois. */
  comSombraDeBaixo?: boolean
}

/** A planta de um andar a tinta, em centímetros. Vai dentro de um <svg> ou <g> já na escala certa. */
export const PlantaDoAndar = memo(function PlantaDoAndar({ dados, andarId, escala, comSombraDeBaixo }: Props) {
  const comodos = useMemo(() => comodosDo(dados, andarId), [dados, andarId])
  const moveis = dados.moveis.filter((m) => m.andarId === andarId)
  const portas = dados.portas.filter((p) => p.andarId === andarId)
  const escadas = escadasDo(dados, andarId)
  const abaixo = comSombraDeBaixo ? andarVizinho(dados, andarId, -1) : undefined
  const fio = limitar(1.25 / escala, 1.4, 5)

  return (
    <g className="planta">
      {abaixo && (
        <g className="planta__de-baixo" strokeWidth={1.2 / escala} strokeDasharray={`${5 / escala} ${5 / escala}`}>
          {comodosDo(dados, abaixo.id).map((c) => {
            const { x, y, l, a } = caixaDoComodo(c)
            return <rect key={c.id} x={x} y={y} width={l} height={a} />
          })}
        </g>
      )}

      {/* Sombra a sudeste, a mesma luz das árvores. A opacidade no grupo evita emendas escuras. */}
      <g fill="var(--queimado)" opacity={0.25} transform="translate(13 13)">
        {comodos.map((c) => {
          const { x, y, l, a } = caixaDoComodo(c)
          return <rect key={c.id} x={x - MEIA_PAREDE} y={y - MEIA_PAREDE} width={l + 14} height={a + 14} />
        })}
      </g>
      {comodos.map((c) => (
        <Chao key={c.id} comodo={c} fio={fio} />
      ))}

      {moveis.map((m) => (
        <DesenhoDoMovel key={m.id} tipo={m.tipo} x={m.centro.x} y={m.centro.y} giro={m.giro} fio={fio} />
      ))}
      {escadas.map((e) => (
        <DesenhoDaEscada key={e.id} x={e.centro.x} y={e.centro.y} giro={e.giro} chega={e.andarId !== andarId} fio={fio} />
      ))}

      <Paredes comodos={comodos} portas={portas} />
      {portas.map((p) => (
        <Folha key={p.id} porta={p} fio={fio} />
      ))}

      {comodos.map((c) => (
        <Nome
          key={c.id}
          comodo={c}
          escala={escala}
          obstaculos={[...moveis.map(caixaDoMovel), ...escadas.map(caixaDaEscada)]}
        />
      ))}
    </g>
  )
})

const FRIOS = new Set(['cozinha', 'banheiro', 'lavanderia', 'garagem', 'area_externa'])

/** Papel mais claro e uma aguada; nos cômodos frios, ladrilhos riscados de leve. */
const Chao = memo(function Chao({ comodo, fio }: { comodo: Comodo; fio: number }) {
  const { x, y, l, a } = caixaDoComodo(comodo)
  const frio = FRIOS.has(comodo.tipo)
  let ladrilho = ''
  if (frio) {
    for (let i = 50; i < l; i += 50) ladrilho += `M${x + i} ${y}v${a}`
    for (let i = 50; i < a; i += 50) ladrilho += `M${x} ${y + i}h${l}`
  }
  return (
    <g>
      <rect x={x} y={y} width={l} height={a} fill="var(--papel-claro)" opacity={0.82} />
      <rect x={x} y={y} width={l} height={a} fill={frio ? 'var(--tinta-azinhavre)' : 'var(--queimado)'} opacity={0.055} />
      {frio && <path d={ladrilho} stroke="var(--queimado)" strokeWidth={fio * 0.6} opacity={0.2} />}
    </g>
  )
})

/** Tira da parede os vãos das portas. */
function trechosCheios(parede: Parede, portas: Porta[]): [number, number][] {
  const vaos = portas
    .filter((p) => (p.angulo === 90) === parede.emPe && (parede.emPe ? p.centro.x : p.centro.y) === parede.fixo)
    .map((p) => {
      const s = parede.emPe ? p.centro.y : p.centro.x
      return [s - p.largura / 2, s + p.largura / 2] as const
    })
    .filter(([de, ate]) => de >= parede.de && ate <= parede.ate)
    .sort((a, b) => a[0] - b[0])
  const trechos: [number, number][] = []
  let inicio = parede.de
  for (const [de, ate] of vaos) {
    trechos.push([inicio, de])
    inicio = ate
  }
  trechos.push([inicio, parede.ate])
  return trechos
}

const Paredes = memo(function Paredes({ comodos, portas }: { comodos: Comodo[]; portas: Porta[] }) {
  const { fora, dentro } = useMemo(() => {
    let fora = ''
    let dentro = ''
    for (const parede of paredesDe(comodos)) {
      const { emPe, fixo, lados } = parede
      // Semente relativa ao dono: a parede não treme enquanto o cômodo é arrastado.
      const r = sorteio(sementeDe(`${lados.join()}${emPe}`))
      for (const [de, ate] of trechosCheios(parede, portas)) {
        const d = linha(
          emPe ? { x: fixo, y: de } : { x: de, y: fixo },
          emPe ? { x: fixo, y: ate } : { x: ate, y: fixo },
          r,
          { tremor: 1.7, passo: 70 },
        )
        if (lados.length === 1) fora += d
        else dentro += d
      }
    }
    return { fora, dentro }
  }, [comodos, portas])
  return (
    <g stroke="currentColor" strokeLinecap="square">
      <path d={dentro} strokeWidth={9} />
      <path d={fora} strokeWidth={MEIA_PAREDE * 2} />
    </g>
  )
})

/** A folha da porta aberta e o arco que ela varre. Passagem é só o vão. */
const Folha = memo(function Folha({ porta, fio }: { porta: Porta; fio: number }) {
  const { centro, angulo, largura, tipo, abertura } = porta
  if (tipo === 'passagem') return null
  const r = sorteio(sementeDe(porta.id))
  const m = largura / 2
  // Desenhada com a dobradiça à esquerda, abrindo para cima; o espelho dá as outras três.
  const [sx, sy] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][abertura]!
  return (
    <g transform={`translate(${centro.x} ${centro.y}) rotate(${angulo}) scale(${sx} ${sy})`}>
      <path d={`M${-m} 0V${-largura}A${largura} ${largura} 0 0 1 ${m} 0Z`} fill="var(--papel-claro)" opacity={0.5} />
      <path d={linha({ x: -m, y: 0 }, { x: -m, y: -largura }, r, { tremor: 1 })} stroke="currentColor" strokeWidth={fio * 1.9} />
      <path d={arco(-m, 0, largura, -90, 0, r, 0.9)} stroke="currentColor" strokeWidth={fio * 0.9} opacity={0.8} />
    </g>
  )
})

/** Procura no cômodo um lugar para o nome que atrapalhe menos os móveis. */
function lugarDoNome(sala: Caixa, obstaculos: Caixa[], pegadas: Caixa, l: number, a: number) {
  const perto = obstaculos.filter((o) => o.x < sala.x + sala.l && o.x + o.l > sala.x && o.y < sala.y + sala.a && o.y + o.a > sala.y)
  const meio = { x: sala.x + sala.l / 2, y: sala.y + sala.a / 2 }
  let melhor = meio
  if (!perto.length) return melhor
  // Cobrir um móvel atrapalha sempre; cobrir o lugar das pegadas, só com gente no cômodo.
  const pesos: [Caixa, number][] = [...perto.map((o): [Caixa, number] => [o, 1]), [pegadas, 0.3]]
  let menor = Infinity
  const folgaX = Math.max(0, sala.l / 2 - l / 2 - 14)
  const folgaY = Math.max(0, sala.a / 2 - a / 2 - 14)
  for (let i = -4; i <= 4; i++) {
    for (let j = -6; j <= 6; j++) {
      const p = { x: meio.x + (folgaX * i) / 4, y: meio.y + (folgaY * j) / 6 }
      let custo = Math.hypot(p.x - meio.x, p.y - meio.y) * 0.25
      for (const [o, peso] of pesos) {
        const emX = Math.min(o.x + o.l, p.x + l / 2) - Math.max(o.x, p.x - l / 2)
        const emY = Math.min(o.y + o.a, p.y + a / 2) - Math.max(o.y, p.y - a / 2)
        if (emX > 0 && emY > 0) custo += (peso * emX * emY) / 8
      }
      if (custo < menor) {
        menor = custo
        melhor = p
      }
    }
  }
  return melhor
}

/** Largura média de uma letra na IM Fell itálica, em relação ao corpo. */
const LETRA = 0.5

function Nome({ comodo, escala, obstaculos }: { comodo: Comodo; escala: number; obstaculos: Caixa[] }) {
  const sala = caixaDoComodo(comodo)
  const cabeEm = (sala.l - 24) / (comodo.nome.length * LETRA)
  const tamanho = Math.min(cabeEm, sala.a * 0.4, Math.max(36, 15 / escala))
  // No pé do cômodo ficam as pegadas de quem está nele; o nome deixa esse lugar livre.
  const pe = Math.min(34 / escala, sala.a * 0.42, sala.l * 0.8)
  const pegadas = { x: sala.x + (sala.l - pe) / 2, y: sala.y + sala.a - 12 - pe, l: pe, a: pe }
  const { x, y } = lugarDoNome(sala, obstaculos, pegadas, comodo.nome.length * LETRA * tamanho + 12, tamanho)
  // De muito longe a letra viraria um borrão.
  if (tamanho * escala < 7) return null
  return (
    <text className="letra planta__nome" x={x} y={y + tamanho * 0.3} fontSize={tamanho} strokeWidth={tamanho * 0.22}>
      {comodo.nome}
    </text>
  )
}
