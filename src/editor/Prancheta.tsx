import { useEffect, useRef, type PointerEvent, type ReactNode, type RefObject } from 'react'
import { emMetros } from '../casa/catalogo'
import {
  LADO_MINIMO,
  MEIA_PAREDE,
  aproximar,
  encaixar,
  encaixarBordas,
  limitar,
  type Caixa,
} from '../casa/geometria'
import {
  andarVizinho,
  cabe,
  caixaDaEscada,
  caixaDoComodo,
  caixaDoMovel,
  comodosDo,
  criarComodo,
  criarPorta,
  moverComodo,
  moverEscada,
  moverMovel,
  moverPorta,
  novoId,
  redimensionarComodo,
} from '../casa/operacoes'
import type { AndarId, ComodoId, DadosDaCasa, Ponto } from '../tipos'
import { PlantaDoAndar } from '../planta/PlantaDoAndar'
import { alcaEm, alcasDe, alvoEm, type Alca, type Selecao } from './alvo'
import { ancorar, paraPlanta, paraTela, type Vista } from './vista'

/** Um pedaço de papel com desenho em andamento: ainda não vale, só aparece. */
export interface Rascunho {
  dados: DadosDaCasa
  selecao: Selecao | null
}

type Gesto =
  | { tipo: 'espera'; px: Ponto; cm: Ponto; alvo: Selecao | null; alca: Alca | null }
  | { tipo: 'criar'; canto: Ponto; ponta: Ponto; id: ComodoId }
  | { tipo: 'mover'; alvo: Selecao; cm: Ponto; ultimo: Ponto }
  | { tipo: 'redimensionar'; id: ComodoId; alca: Alca; cm: Ponto; ultimo: Ponto }
  | { tipo: 'porta' }
  | { tipo: 'deslizar'; cm: Ponto }
  | { tipo: 'pinca'; cm: Ponto; distancia: number; escala: number }
  /** Sobrou um dedo depois da pinça: espera todos saírem. */
  | { tipo: 'fim' }

interface Props {
  svg: RefObject<SVGSVGElement | null>
  /** Dados valendo, sem o rascunho. */
  dados: DadosDaCasa
  andarId: AndarId
  rascunho: Rascunho | null
  selecao: Selecao | null
  vista: Vista | null
  abrindoPortas: boolean
  aoRascunhar: (r: Rascunho | null) => void
  aoConcluir: (dados: DadosDaCasa, selecao: Selecao | null, criou: boolean) => void
  aoSelecionar: (s: Selecao | null) => void
  aoVer: (v: Vista) => void
  aoErrarPorta: () => void
  children?: ReactNode
}

const distancia = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y)
const meio = (a: Ponto, b: Ponto) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const entre = (a: Ponto, b: Ponto): Caixa => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  l: Math.abs(a.x - b.x),
  a: Math.abs(a.y - b.y),
})

export function Prancheta(props: Props) {
  const { svg, dados, andarId, rascunho, selecao, vista, abrindoPortas, children } = props
  const dedos = useRef(new Map<number, Ponto>())
  const gesto = useRef<Gesto | null>(null)
  const ultimoRascunho = useRef<Rascunho | null>(null)
  const espaco = useRef(false)

  // Os ouvintes de roda e teclado são ligados uma vez e precisam da vista atual.
  const atual = useRef(props)
  useEffect(() => {
    atual.current = props
  })

  useEffect(() => {
    const el = svg.current
    if (!el) return
    const aoRodar = (e: WheelEvent) => {
      e.preventDefault()
      const { vista, aoVer } = atual.current
      if (!vista) return
      const c = el.getBoundingClientRect()
      const px = { x: e.clientX - c.left, y: e.clientY - c.top }
      // Mouse e pinça do touchpad aproximam; dois dedos no touchpad deslizam.
      const touchpad = !e.ctrlKey && e.deltaMode === 0 && (e.deltaX !== 0 || Math.abs(e.deltaY) < 40)
      if (touchpad) {
        aoVer({ ...vista, x: vista.x + e.deltaX / vista.escala, y: vista.y + e.deltaY / vista.escala })
      } else {
        const delta = limitar(e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY, -120, 120)
        aoVer(ancorar(paraPlanta(vista, px), px, vista.escala * Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0022))))
      }
    }
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.code === 'Space') espaco.current = e.type === 'keydown'
    }
    // touch-action: none não basta. Um dedo solto em movimento ainda conta como
    // arremesso de rolagem no Chrome, que engole o toque seguinte em um botão;
    // e no Safari a pinça tenta ampliar a página. Os eventos de ponteiro seguem vindo.
    const segurar = (e: Event) => e.preventDefault()
    el.addEventListener('wheel', aoRodar, { passive: false })
    el.addEventListener('gesturestart', segurar)
    el.addEventListener('touchstart', segurar, { passive: false })
    window.addEventListener('keydown', aoTeclar)
    window.addEventListener('keyup', aoTeclar)
    return () => {
      el.removeEventListener('wheel', aoRodar)
      el.removeEventListener('gesturestart', segurar)
      el.removeEventListener('touchstart', segurar)
      window.removeEventListener('keydown', aoTeclar)
      window.removeEventListener('keyup', aoTeclar)
    }
  }, [svg])

  const rascunhar = (r: Rascunho | null) => {
    ultimoRascunho.current = r
    props.aoRascunhar(r)
  }

  const naTela = (e: PointerEvent): Ponto => {
    const c = svg.current!.getBoundingClientRect()
    return { x: e.clientX - c.left, y: e.clientY - c.top }
  }

  /** Linhas das paredes por perto, em que o traço gruda. */
  const linhas = (menos?: ComodoId) => {
    const abaixo = andarVizinho(dados, andarId, -1)
    const caixas = [...comodosDo(dados, andarId), ...(abaixo ? comodosDo(dados, abaixo.id) : [])]
      .filter((c) => c.id !== menos)
      .map(caixaDoComodo)
    return { x: caixas.flatMap((c) => [c.x, c.x + c.l]), y: caixas.flatMap((c) => [c.y, c.y + c.a]) }
  }

  function aoDescer(e: PointerEvent<SVGSVGElement>) {
    if (!vista || (e.pointerType === 'mouse' && e.button === 2)) return
    svg.current?.setPointerCapture(e.pointerId)
    // Recolhe o teclado do celular, se um campo estava aberto.
    svg.current?.focus({ preventScroll: true })
    const px = naTela(e)
    dedos.current.set(e.pointerId, px)
    if (dedos.current.size === 2) {
      // Segundo dedo: larga o que estava fazendo e vira pinça.
      rascunhar(null)
      const [a, b] = [...dedos.current.values()] as [Ponto, Ponto]
      gesto.current = { tipo: 'pinca', cm: paraPlanta(vista, meio(a, b)), distancia: Math.max(20, distancia(a, b)), escala: vista.escala }
      return
    }
    if (dedos.current.size > 2) return
    const cm = paraPlanta(vista, px)
    if (e.button === 1 || espaco.current) {
      e.preventDefault()
      gesto.current = { tipo: 'deslizar', cm }
      return
    }
    const toque = e.pointerType !== 'mouse'
    const folga = (toque ? 18 : 6) / vista.escala
    const alvo = alvoEm(dados, andarId, cm, folga, selecao)
    if (abrindoPortas && alvo?.tipo !== 'porta') {
      gesto.current = { tipo: 'porta' }
      tentarPorta(cm)
      return
    }
    const escolhido = selecao?.tipo === 'comodo' ? dados.comodos.find((c) => c.id === selecao.id) : undefined
    const alca = escolhido && !abrindoPortas ? alcaEm(caixaDoComodo(escolhido), vista.escala, cm, (toque ? 25 : 13) / vista.escala) : null
    gesto.current = { tipo: 'espera', px, cm, alvo, alca }
  }

  function tentarPorta(cm: Ponto) {
    const criada = criarPorta(dados, andarId, cm, 44 / vista!.escala)
    rascunhar(criada && { dados: criada.dados, selecao: { tipo: 'porta', id: criada.id } })
  }

  function aoMover(e: PointerEvent<SVGSVGElement>) {
    if (!vista || !dedos.current.has(e.pointerId)) return
    const px = naTela(e)
    dedos.current.set(e.pointerId, px)
    let g = gesto.current
    if (!g || g.tipo === 'fim') return
    if (g.tipo === 'pinca') {
      const [a, b] = [...dedos.current.values()] as [Ponto, Ponto]
      return props.aoVer(ancorar(g.cm, meio(a, b), (g.escala * distancia(a, b)) / g.distancia))
    }
    if (g.tipo === 'deslizar') return props.aoVer(ancorar(g.cm, px, vista.escala))

    const cm = paraPlanta(vista, px)
    if (g.tipo === 'porta') return tentarPorta(cm)
    if (g.tipo === 'espera') {
      if (distancia(g.px, px) < (e.pointerType === 'mouse' ? 4 : 9)) return
      g = comecar(g)
      gesto.current = g
    }
    continuar(g, cm)
  }

  /** Passou do tremor do dedo: decide o que é este arrasto. */
  function comecar(g: Extract<Gesto, { tipo: 'espera' }>): Gesto {
    const ima = Math.min(40, 20 / vista!.escala)
    if (g.alca && selecao?.tipo === 'comodo') {
      return { tipo: 'redimensionar', id: selecao.id, alca: g.alca, cm: g.cm, ultimo: { x: 0, y: 0 } }
    }
    if (g.alvo) return { tipo: 'mover', alvo: g.alvo, cm: g.cm, ultimo: { x: 0, y: 0 } }
    const { x, y } = linhas()
    const canto = { x: encaixar(g.cm.x, x, ima), y: encaixar(g.cm.y, y, ima) }
    return { tipo: 'criar', canto, ponta: canto, id: novoId<ComodoId>() }
  }

  function continuar(g: Gesto, cm: Ponto) {
    const ima = Math.min(40, 16 / vista!.escala)
    if (g.tipo === 'criar') {
      const { x, y } = linhas()
      const alvo = { x: encaixar(cm.x, x, ima), y: encaixar(cm.y, y, ima) }
      g.ponta = aproximar(g.ponta, alvo, (p) => cabe(dados, andarId, entre(g.canto, p)))
      const caixa = entre(g.canto, g.ponta)
      if (!caixa.l || !caixa.a) return rascunhar(null)
      return rascunhar({ dados: criarComodo(dados, andarId, caixa, 'outro', g.id).dados, selecao: { tipo: 'comodo', id: g.id } })
    }
    if (g.tipo === 'redimensionar') {
      const comodo = dados.comodos.find((c) => c.id === g.id)
      if (!comodo) return
      const antes = caixaDoComodo(comodo)
      const { x, y } = linhas(g.id)
      const { h, v } = g.alca
      const puxar = (lado: number, inicio: number, tamanho: number, delta: number, ls: number[]) => {
        if (!lado) return 0
        const borda = lado === 1 ? inicio + tamanho : inicio
        const novo = encaixar(borda + delta, ls, ima) - borda
        return lado === 1 ? Math.max(novo, LADO_MINIMO - tamanho) : Math.min(novo, tamanho - LADO_MINIMO)
      }
      const alvo = { x: puxar(h, antes.x, antes.l, cm.x - g.cm.x, x), y: puxar(v, antes.y, antes.a, cm.y - g.cm.y, y) }
      const esticar = (p: Ponto): Caixa => ({
        x: antes.x + (h === -1 ? p.x : 0),
        y: antes.y + (v === -1 ? p.y : 0),
        l: antes.l + p.x * h,
        a: antes.a + p.y * v,
      })
      g.ultimo = aproximar(g.ultimo, alvo, (p) => cabe(dados, andarId, esticar(p), g.id))
      return rascunhar({ dados: redimensionarComodo(dados, g.id, esticar(g.ultimo)), selecao: { tipo: 'comodo', id: g.id } })
    }
    if (g.tipo !== 'mover') return
    const { alvo } = g
    const dx = cm.x - g.cm.x
    const dy = cm.y - g.cm.y
    if (alvo.tipo === 'comodo') {
      const comodo = dados.comodos.find((c) => c.id === alvo.id)
      if (!comodo) return
      const c = caixaDoComodo(comodo)
      const { x, y } = linhas(alvo.id)
      const destino = { x: encaixarBordas(c.x + dx, c.l, x, ima) - c.x, y: encaixarBordas(c.y + dy, c.a, y, ima) - c.y }
      g.ultimo = aproximar(g.ultimo, destino, (p) => cabe(dados, andarId, { ...c, x: c.x + p.x, y: c.y + p.y }, alvo.id))
      return rascunhar({ dados: moverComodo(dados, alvo.id, g.ultimo.x, g.ultimo.y), selecao: alvo })
    }
    if (alvo.tipo === 'porta') return rascunhar({ dados: moverPorta(dados, alvo.id, cm), selecao: alvo })
    if (alvo.tipo === 'movel') {
      const movel = dados.moveis.find((m) => m.id === alvo.id)
      if (!movel) return
      const centro = { x: movel.centro.x + dx, y: movel.centro.y + dy }
      return rascunhar({ dados: moverMovel(dados, alvo.id, centro, Math.min(ima, 20)), selecao: alvo })
    }
    const escada = dados.escadas.find((q) => q.id === alvo.id)
    if (!escada) return
    const centro = { x: escada.centro.x + dx, y: escada.centro.y + dy }
    rascunhar({ dados: moverEscada(dados, alvo.id, centro, Math.min(ima, 20)), selecao: alvo })
  }

  function aoSubir(e: PointerEvent<SVGSVGElement>) {
    if (!dedos.current.delete(e.pointerId)) return
    const g = gesto.current
    if (dedos.current.size > 0) {
      gesto.current = { tipo: 'fim' }
      return
    }
    gesto.current = null
    const pronto = ultimoRascunho.current
    rascunhar(null)
    if (!g || g.tipo === 'fim' || g.tipo === 'pinca' || g.tipo === 'deslizar') return
    if (g.tipo === 'espera') return props.aoSelecionar(g.alvo)
    if (g.tipo === 'porta' && !pronto) return props.aoErrarPorta()
    if (!pronto) return
    if (g.tipo === 'criar') {
      const { l, a } = entre(g.canto, g.ponta)
      // Um risquinho sem querer não vira cômodo.
      if (l < LADO_MINIMO || a < LADO_MINIMO) return
    }
    props.aoConcluir(pronto.dados, pronto.selecao, g.tipo === 'criar')
  }

  function aoCancelar(e: PointerEvent<SVGSVGElement>) {
    dedos.current.delete(e.pointerId)
    gesto.current = dedos.current.size ? { tipo: 'fim' } : null
    rascunhar(null)
  }

  const mostrados = rascunho?.dados ?? dados
  const marcado = rascunho ? rascunho.selecao : selecao

  return (
    <svg
      ref={svg}
      className={`prancheta__papel${abrindoPortas ? ' prancheta__papel--portas' : ''}`}
      tabIndex={0}
      role="application"
      aria-label="Planta da casa. Enter passa de um item a outro, as setas movem, Shift e setas mudam o tamanho, Delete apaga."
      onPointerDown={aoDescer}
      onPointerMove={aoMover}
      onPointerUp={aoSubir}
      onPointerCancel={aoCancelar}
      onContextMenu={(e) => e.preventDefault()}
    >
      {vista && (
        <>
          <Quadriculado vista={vista} />
          <g transform={`scale(${vista.escala}) translate(${-vista.x} ${-vista.y})`}>
            <PlantaDoAndar dados={mostrados} andarId={andarId} escala={vista.escala} comSombraDeBaixo />
          </g>
          <Marcacao dados={mostrados} selecao={marcado} vista={vista} parado={!rascunho} />
        </>
      )}
      {children}
    </svg>
  )
}

function Quadriculado({ vista }: { vista: Vista }) {
  const { x, y, escala } = vista
  const metro = 100 * escala
  const fina = 25 * escala
  const canto = (passo: number, v: number) => -(((v * escala) % passo) + passo) % passo
  return (
    <g className="quadriculado">
      <defs>
        <pattern id="grade-fina" width={fina} height={fina} x={canto(fina, x)} y={canto(fina, y)} patternUnits="userSpaceOnUse">
          <path d={`M${fina} 0H0V${fina}`} />
        </pattern>
        <pattern id="grade-metro" width={metro} height={metro} x={canto(metro, x)} y={canto(metro, y)} patternUnits="userSpaceOnUse">
          <path d={`M${metro} 0H0V${metro}`} />
        </pattern>
      </defs>
      {fina >= 7 && <rect width="100%" height="100%" fill="url(#grade-fina)" opacity={limitar((fina - 5) / 12, 0.25, 0.8)} />}
      {metro >= 9 && <rect width="100%" height="100%" fill="url(#grade-metro)" />}
    </g>
  )
}

/** Contorno, medidas e alças do que está escolhido. Tudo em pixels, para não mudar com o zoom. */
function Marcacao({ dados, selecao, vista, parado }: { dados: DadosDaCasa; selecao: Selecao | null; vista: Vista; parado: boolean }) {
  if (!selecao) return null
  let caixa: Caixa | undefined
  if (selecao.tipo === 'comodo') {
    const comodo = dados.comodos.find((c) => c.id === selecao.id)
    caixa = comodo && caixaDoComodo(comodo)
  } else if (selecao.tipo === 'movel') {
    const movel = dados.moveis.find((m) => m.id === selecao.id)
    caixa = movel && caixaDoMovel(movel)
  } else if (selecao.tipo === 'escada') {
    const escada = dados.escadas.find((e) => e.id === selecao.id)
    caixa = escada && caixaDaEscada(escada)
  } else {
    const porta = dados.portas.find((p) => p.id === selecao.id)
    if (!porta) return null
    const c = paraTela(vista, porta.centro)
    return <circle className="marca" cx={c.x} cy={c.y} r={Math.max(18, (porta.largura / 2 + 12) * vista.escala)} />
  }
  if (!caixa) return null

  const p = paraTela(vista, caixa)
  const l = caixa.l * vista.escala
  const a = caixa.a * vista.escala
  if (selecao.tipo !== 'comodo') {
    return <rect className="marca" x={p.x - 5} y={p.y - 5} width={l + 10} height={a + 10} rx={3} />
  }
  const borda = MEIA_PAREDE * vista.escala + 2
  return (
    <g>
      <rect className="marca" x={p.x - borda} y={p.y - borda} width={l + borda * 2} height={a + borda * 2} />
      <Cota x={p.x + l / 2} y={p.y - borda - 32} texto={`${emMetros(caixa.l)} m`} />
      <Cota x={p.x - borda - 32} y={p.y + a / 2} texto={`${emMetros(caixa.a)} m`} emPe />
      {parado &&
        alcasDe(caixa, vista.escala).map(({ alca, em }) => {
          const q = paraTela(vista, em)
          return <circle key={`${alca.h}${alca.v}`} className="alca" cx={q.x} cy={q.y} r={9} />
        })}
    </g>
  )
}

function Cota({ x, y, texto, emPe }: { x: number; y: number; texto: string; emPe?: boolean }) {
  return (
    <text className="cota" transform={`translate(${x} ${y})${emPe ? ' rotate(-90)' : ''}`} y={5}>
      {texto}
    </text>
  )
}
