import { memo } from 'react'
import { ESCADA, MOVEIS } from '../casa/catalogo'
import { arco, linha, mancha, retangulo, sorteio, type Sorteio } from '../desenho/traco'
import type { TipoDeMovel } from '../tipos'

/*
 * Cada móvel é riscado uma vez, centrado em (0, 0) e com as costas para cima.
 * `corpo` recebe papel por baixo, para o chão não aparecer através dele.
 */
interface Risco {
  corpo: string
  riscos: string
  aguada?: string
}

type Pena = {
  ret: (x: number, y: number, l: number, a: number) => string
  seg: (x1: number, y1: number, x2: number, y2: number) => string
  circ: (x: number, y: number, raio: number) => string
}

function pena(r: Sorteio): Pena {
  return {
    ret: (x, y, l, a) => retangulo(x, y, l, a, r, { tremor: 1.6, sobra: 3, passo: 45 }),
    seg: (x1, y1, x2, y2) => linha({ x: x1, y: y1 }, { x: x2, y: y2 }, r, { tremor: 1.4, passo: 45 }),
    circ: (x, y, raio) => arco(x, y, raio, 0, 365, r, 0.8),
  }
}

const caixaSimples = (l: number, a: number) => `M${-l / 2} ${-a / 2}h${l}v${a}h${-l}Z`

const DESENHOS: Record<TipoDeMovel, (p: Pena, l: number, a: number, r: Sorteio) => Omit<Risco, 'corpo'> & { corpo?: string }> = {
  cama_casal: ({ ret, seg }, l, a) => ({
    riscos:
      ret(-l / 2, -a / 2, l, a) + ret(-l / 2 + 9, -a / 2 + 9, l / 2 - 14, 34) + ret(5, -a / 2 + 9, l / 2 - 14, 34) +
      seg(-l / 2, -a / 2 + 58, l / 2, -a / 2 + 58) + seg(-l / 2, -a / 2 + 72, l / 2, -a / 2 + 72),
    aguada: `M${-l / 2} ${-a / 2 + 72}H${l / 2}V${a / 2}H${-l / 2}Z`,
  }),
  cama_solteiro: ({ ret, seg }, l, a) => ({
    riscos:
      ret(-l / 2, -a / 2, l, a) + ret(-l / 2 + 12, -a / 2 + 9, l - 24, 32) +
      seg(-l / 2, -a / 2 + 56, l / 2, -a / 2 + 56) + seg(-l / 2, -a / 2 + 69, l / 2, -a / 2 + 69),
    aguada: `M${-l / 2} ${-a / 2 + 69}H${l / 2}V${a / 2}H${-l / 2}Z`,
  }),
  guarda_roupa: ({ ret, seg }, l, a) => ({
    riscos:
      ret(-l / 2, -a / 2, l, a) + seg(-l / 2, 0, l / 2, 0) +
      [-50, -32, -12, 10, 30, 52].map((x, i) => seg(x - 4, -14 + (i % 2) * 3, x + 5, 13)).join(''),
  }),
  sofa: ({ ret, seg }, l, a) => ({
    riscos:
      ret(-l / 2, -a / 2, l, a) + seg(-l / 2 + 20, -a / 2 + 24, l / 2 - 20, -a / 2 + 24) +
      seg(-l / 2 + 20, -a / 2 + 24, -l / 2 + 20, a / 2) + seg(l / 2 - 20, -a / 2 + 24, l / 2 - 20, a / 2) +
      seg(0, -a / 2 + 24, 0, a / 2),
    aguada: `M${-l / 2} ${-a / 2}H${l / 2}V${a / 2}H${l / 2 - 20}V${-a / 2 + 24}H${-l / 2 + 20}V${a / 2}H${-l / 2}Z`,
  }),
  poltrona: ({ ret, seg }, l, a) => ({
    riscos:
      ret(-l / 2, -a / 2, l, a) + seg(-l / 2 + 15, -a / 2 + 20, l / 2 - 15, -a / 2 + 20) +
      seg(-l / 2 + 15, -a / 2 + 20, -l / 2 + 15, a / 2) + seg(l / 2 - 15, -a / 2 + 20, l / 2 - 15, a / 2),
    aguada: `M${-l / 2} ${-a / 2}H${l / 2}V${a / 2}H${l / 2 - 15}V${-a / 2 + 20}H${-l / 2 + 15}V${a / 2}H${-l / 2}Z`,
  }),
  estante: ({ ret, seg }, l, a) => ({
    riscos:
      ret(-l / 2, -a / 2, l, a) +
      [-62, -54, -44, -20, -11, 0, 24, 33, 41, 60].map((x) => seg(x, -a / 2 + 6, x + 1, a / 2 - 5)).join(''),
  }),
  mesa: ({ ret, circ }) => ({
    corpo: `M-50 -35H50V35H-50Z`,
    riscos: circ(-25, -52, 15) + circ(25, -52, 15) + circ(-25, 52, 15) + circ(25, 52, 15) + ret(-50, -35, 100, 70),
  }),
  mesa_centro: ({ ret, circ }, l, a) => ({ riscos: ret(-l / 2, -a / 2, l, a) + circ(12, 2, 11) }),
  escrivaninha: ({ ret, circ, seg }, l, a) => ({
    corpo: `M${-l / 2} ${-a / 2}h${l}v55h${-l}Z`,
    riscos: ret(-l / 2, -a / 2, l, 55) + ret(-24, -a / 2 + 12, 34, 25) + seg(-20, -a / 2 + 20, 5, -a / 2 + 20) + circ(0, a / 2 - 22, 20),
  }),
  fogao: ({ ret, circ }, l, a) => ({
    riscos: ret(-l / 2, -a / 2, l, a) + [[-13, -12], [13, -12], [-13, 13], [13, 13]].map(([x, y]) => circ(x!, y!, 9)).join(''),
  }),
  geladeira: ({ ret, seg }, l, a) => ({
    riscos: ret(-l / 2, -a / 2, l, a) + seg(-l / 2, a / 2 - 13, l / 2, a / 2 - 13) + seg(-l / 2 + 8, a / 2 - 6, -l / 2 + 26, a / 2 - 6),
  }),
  pia_cozinha: ({ ret, circ, seg }, l, a) => ({
    riscos: ret(-l / 2, -a / 2, l, a) + ret(-44, -19, 46, 38) + circ(-21, 2, 4) + seg(18, -14, 18, 16) + seg(30, -14, 30, 16) + seg(42, -14, 42, 16),
  }),
  lavatorio: ({ ret, circ }, l, a, r) => ({
    riscos: ret(-l / 2, -a / 2, l, a) + mancha(0, 3, 21, r, 0.03, 14, 0.68) + circ(0, 2, 3),
  }),
  vaso: ({ ret }, l, a, r) => ({
    corpo: `M${-l / 2} ${-a / 2}h${l}v18h${-l}Z` + mancha(0, 10, 19, sorteio(3), 0.03, 14, 1.15),
    riscos: ret(-l / 2, -a / 2, l, 18) + mancha(0, 10, 19, r, 0.03, 14, 1.15) + mancha(0, 11, 12, r, 0.03, 12, 1.15),
  }),
  chuveiro: ({ ret, seg, circ }, l, a) => ({
    riscos:
      ret(-l / 2, -a / 2, l, a) + seg(-l / 2, -a / 2, l / 2, a / 2) + seg(l / 2, -a / 2, -l / 2, a / 2) + circ(0, 0, 8),
    aguada: caixaSimples(l, a),
  }),
}

const prontos = new Map<TipoDeMovel, Risco>()

function riscoDe(tipo: TipoDeMovel): Risco {
  const pronto = prontos.get(tipo)
  if (pronto) return pronto
  const { l, a } = MOVEIS[tipo]
  const r = sorteio(tipo.length * 977 + tipo.charCodeAt(2))
  const risco = { corpo: caixaSimples(l, a), ...DESENHOS[tipo](pena(r), l, a, r) }
  prontos.set(tipo, risco)
  return risco
}

export const DesenhoDoMovel = memo(function DesenhoDoMovel({ tipo, x, y, giro, fio }: {
  tipo: TipoDeMovel
  x: number
  y: number
  giro: number
  /** Espessura do traço fino, em centímetros. */
  fio: number
}) {
  const { corpo, riscos, aguada } = riscoDe(tipo)
  return (
    <g transform={`translate(${x} ${y}) rotate(${giro})`}>
      <path d={corpo} fill="var(--papel-claro)" />
      {aguada && <path d={aguada} fill={tipo === 'chuveiro' ? 'var(--tinta-azinhavre)' : 'var(--queimado)'} opacity={0.17} />}
      <path className="traco" pathLength={1} d={riscos} strokeWidth={fio} />
    </g>
  )
})

const rEscada = sorteio(515)
const { l: LE, a: AE } = ESCADA
const penaEscada = pena(rEscada)
const DEGRAUS = Array.from({ length: 9 }, (_, i) => penaEscada.seg(-LE / 2, -AE / 2 + 24 * (i + 1), LE / 2, -AE / 2 + 24 * (i + 1))).join('')
const LANCE = penaEscada.ret(-LE / 2, -AE / 2, LE, AE)
const SETA = penaEscada.seg(0, AE / 2 - 22, 0, -AE / 2 + 26) + 'M-15 -76L0 -96L15 -76'

/** `chega`: a escada vem do andar de baixo, então daqui ela desce. */
export const DesenhoDaEscada = memo(function DesenhoDaEscada({ x, y, giro, chega, fio }: {
  x: number
  y: number
  giro: number
  chega: boolean
  fio: number
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${giro})`}>
      <path d={caixaSimples(LE, AE)} fill="var(--papel-claro)" />
      <path d={caixaSimples(LE, AE)} fill="var(--queimado)" opacity={chega ? 0.26 : 0.1} />
      <path className="traco" pathLength={1} d={LANCE + DEGRAUS} strokeWidth={fio} />
      <path d={SETA} stroke="var(--tinta-lacre)" strokeWidth={fio * 1.7} transform={chega ? 'rotate(180)' : undefined} />
    </g>
  )
})
