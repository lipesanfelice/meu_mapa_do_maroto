import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ajustes } from '../ajustes/ajustes'
import { alcanceAte, contornoDaGota, criarGotas, raioDaGota } from '../abertura/tinta'
import { centroDe, contem, limitar, uniao, type Caixa } from '../casa/geometria'
import { caixaDaEscada, caixaDoComodo, caixaDoMovel, comodoEm, comodosDo, escadasDo } from '../casa/operacoes'
import { SelosNoMapa, caixaDoSelo, lugaresDosSelos } from '../correio/SelosNoMapa'
import { VooDaCoruja, type NaTela } from '../correio/VooDaCoruja'
import { abrirCeu, type Voo } from '../correio/correio'
import { NOME_DO_SELO, hora, type Selo } from '../correio/regras'
import { BotaoRedondo } from '../desenho/BotaoRedondo'
import { RosaDosVentos } from '../desenho/RosaDosVentos'
import { useTamanho } from '../desenho/useTamanho'
import { IconeMais, IconeMenos, IconeVerTudo } from '../editor/icones'
import { ArvoreDeNatal, Festa, NeveDeEnfeite } from '../epoca/Festa'
import { Contagem, FogosDeAnoNovo, Tacas } from '../epoca/AnoNovo'
import { useVirada } from '../epoca/virada'
import { nevaDeEnfeite, type Tema } from '../epoca/epoca'
import { ancorar, paraTela, type Vista } from '../editor/vista'
import { PlantaDoAndar } from '../planta/PlantaDoAndar'
import { PEGADA_NA_TELA, nomeNoComodo } from '../planta/nome'
import type { AndarId, Comodo, ComodoId, DadosDaCasa, MoradorId, Ponto } from '../tipos'
import type { BichosNaTela } from '../vivo/DesenhoDosAnimais'
import { Ceu } from '../vivo/DesenhoDoCeu'
import { Clarao, Luzes } from '../vivo/Luzes'
import type { Animal } from '../vivo/animais'
import { DIA } from '../vivo/ceu'
import { useDescanso } from '../vivo/descanso'
import type { ComodoBatizado } from '../vivo/nomes'
import type { Ceu as OCeu } from '../vivo/vivo'
import { Gente, type Pessoa } from './Gente'
import { useFolha } from './useFolha'

export interface Foco {
  comodoId: ComodoId
  /** Muda a cada pedido: procurar a mesma pessoa duas vezes leva até ela de novo. */
  vez: number
}

interface Props {
  dados: DadosDaCasa
  andarId: AndarId
  nomeDoAndar: string
  pessoas: Pessoa[]
  /** false sem casa compartilhada: não há presença para marcar. */
  escolhe: boolean
  comodoId?: ComodoId
  aoEscolher: (id: ComodoId | undefined) => void
  /** Tocou no selo ou na faixa de alguém. Devolve false se for a própria pessoa: aí vale o cômodo. */
  aoTocarPessoa: (id: MoradorId) => boolean
  selos: Selo[]
  voos: Voo[]
  /** null com o mapa vivo desligado: nem céu, nem velas, nem reações. */
  ceu: OCeu | null
  /** Enfeites de época. Independem do mapa vivo. */
  tema: Tema | null
  /** No quadro da parede a casa fica sempre inteira: sem zoom, sem arrastar e sem botões. */
  fixo?: boolean
  animais: Animal[]
  animalId?: string
  aoTocarAnimal: (id: string) => void
  /** Muda quando algo aparece ou some por cima da folha: as faixas desviam de novo. */
  arranjo: string
  foco: Foco | null
  seguido: MoradorId | null
  aoTrocarDeAndar: (id: AndarId) => void
  /** O que flutua por cima: andares e recados. */
  children?: ReactNode
}

/** A planta de um andar com as pessoas em cima, que dá para aproximar e deslizar. */
export function FolhaDoMapa({ dados, andarId, nomeDoAndar, pessoas, escolhe, comodoId, aoEscolher, aoTocarPessoa, selos, voos, ceu, tema, fixo, animais, animalId, aoTocarAnimal, arranjo, foco, seguido, aoTrocarDeAndar, children }: Props) {
  const [svg, { largura, altura }] = useTamanho<SVGSVGElement>()
  const moldura = useRef<HTMLDivElement>(null)
  const comodos = comodosDo(dados, andarId)
  // Todos os andares na mesma escala e no mesmo lugar: a escada não pula ao trocar.
  const casa = useMemo(() => uniao(dados.comodos.map(caixaDoComodo))!, [dados.comodos])
  const varios = new Set(dados.comodos.map((c) => c.andarId)).size > 1

  const posicoes = useRef<NaTela>(new Map())
  const bichosNaTela = useRef<BichosNaTela>(new Map())
  const virada = useVirada(tema)
  const quieto = useDescanso(60_000, `${virada?.pulso ?? ''}${fixo ? JSON.stringify(pessoas.map((p) => p.alvo)) : ''}`)
  useEffect(abrirCeu, [])
  const tocar = (cm: Ponto) => {
    if (!escolhe) return
    const achado = comodoEm(dados, andarId, cm)?.id
    const px = paraTela(vista, cm)
    const perto = [...posicoes.current].filter(([, p]) => contem(p.faixa, px) || Math.hypot(p.x - px.x, p.y - px.y) < p.raio + 5)
      .sort(([, a], [, b]) => Math.hypot(a.x - px.x, a.y - px.y) - Math.hypot(b.x - px.x, b.y - px.y))[0]
    // Tocar em alguém escolhe também o cômodo, para um cômodo cheio continuar alcançável.
    if (perto && aoTocarPessoa(perto[0])) return achado && aoEscolher(achado)
    const bicho = !perto && [...bichosNaTela.current].find(([, b]) => Math.hypot(b.x - px.x, b.y - px.y) < Math.max(b.raio, 16))
    if (bicho) return aoTocarAnimal(bicho[0])
    aoEscolher(achado === comodoId ? undefined : achado)
  }
  // Celular deitado: os botões vão para os lados, e a casa fica com a altura toda.
  const baixa = altura > 0 && altura < 330 && largura > altura * 1.25
  const { vista, inteira, afastada, acompanhar, zoom, voar, ver, gestos } = useFolha({
    svg, largura, altura, casa, aoTocar: tocar, margens: baixa ? { cima: 16, baixo: 16, lados: 118 } : { cima: varios ? 66 : tema ? 34 : 18, baixo: fixo ? 26 : 62, lados: tema ? 26 : 18 },
  })
  const tamanho = limitar(PEGADA_NA_TELA / inteira.escala, 40, 130)

  useEffect(() => {
    const comodo = foco && dados.comodos.find((c) => c.id === foco.comodoId)
    if (!comodo || !largura) return
    voar(ancorar(centroDe(caixaDoComodo(comodo)), { x: largura / 2, y: altura / 2 }, Math.max(vista.escala, inteira.escala * 1.7)))
    // Só um pedido novo move a folha.
  }, [foco, largura > 0])

  /* Nomes dos cômodos e botões: as faixas desviam deles. */
  const obstaculos = useMemo(
    () => [...dados.moveis.filter((m) => m.andarId === andarId).map(caixaDoMovel), ...escadasDo(dados, andarId).map(caixaDaEscada)],
    [dados, andarId],
  )
  const nomesEmCm = useMemo(
    () => comodosDo(dados, andarId).map((c) => nomeNoComodo(c, vista.escala, obstaculos).caixa),
    [dados, andarId, obstaculos, vista.escala],
  )
  const nomes = nomesEmCm.map((c) => ({ ...paraTela(vista, c), l: c.l * vista.escala, a: c.a * vista.escala }))
  const lugares = useMemo(() => lugaresDosSelos(dados, andarId, selos), [dados, andarId, selos])
  /* Quem o mapa mostra em cada cômodo, com notícia recente. Texto, para só mudar quando muda. */
  const comGente = JSON.stringify([...new Set(pessoas.flatMap(({ alvo: { onde, atual } }) => (atual && onde && onde !== 'fora' ? [onde] : [])))].sort())
  const acesos = useMemo(() => JSON.parse(comGente) as ComodoId[], [comGente])
  const dormindo = useMemo(() => selos.filter((s) => s.tipo === 'dormindo').map((s) => s.comodoId), [selos])
  const fase = ceu?.fase
  const anoNovo = virada !== null
  const luz = useMemo(
    () => (
      <>
        {fase && <Clarao dados={dados} andarId={andarId} acesos={acesos} fase={fase} tamanho={tamanho} />}
        {tema && <ArvoreDeNatal dados={dados} andarId={andarId} tamanho={tamanho} />}
        {anoNovo && <Tacas dados={dados} andarId={andarId} tamanho={tamanho} />}
      </>
    ),
    [dados, andarId, acesos, fase, tema, anoNovo, tamanho],
  )
  const [tapados, setTapados] = useState<Caixa[]>([])
  const medirBotoes = useCallback(() => {
    const el = moldura.current
    if (!el) return
    const base = el.getBoundingClientRect()
    setTapados([...el.querySelectorAll('.sobre-o-mapa')].map((b) => {
      const c = b.getBoundingClientRect()
      return { x: c.left - base.left, y: c.top - base.top, l: c.width, a: c.height }
    }))
  }, [])
  useLayoutEffect(medirBotoes, [medirBotoes, largura, altura, varios, baixa, arranjo])

  const aoTeclar = (e: KeyboardEvent) => {
    const passo = 70 / vista.escala
    const mover: Record<string, () => void> = {
      '+': () => zoom(1.35),
      '=': () => zoom(1.35),
      '-': () => zoom(1 / 1.35),
      '0': () => voar(null),
      ArrowLeft: () => ver({ ...vista, x: vista.x - passo }),
      ArrowRight: () => ver({ ...vista, x: vista.x + passo }),
      ArrowUp: () => ver({ ...vista, y: vista.y - passo }),
      ArrowDown: () => ver({ ...vista, y: vista.y + passo }),
    }
    if (e.ctrlKey || e.metaKey || e.altKey || !mover[e.key]) return
    e.preventDefault()
    mover[e.key]!()
  }
  /** Quem navega pelo teclado não pode parar em um cômodo que está fora da tela. */
  const mostrar = (c: Comodo) => {
    const centro = centroDe(caixaDoComodo(c))
    if (!contem({ x: 0, y: 0, l: largura, a: altura }, paraTela(vista, centro))) voar(ancorar(centro, { x: largura / 2, y: altura / 2 }, vista.escala))
  }

  const noPapel = `scale(${vista.escala}) translate(${-vista.x} ${-vista.y})`
  return (
    <div ref={moldura} className={`mapa__folha${baixa ? ' mapa__folha--baixa' : ''}`} data-quieto={quieto} onKeyDown={fixo ? undefined : aoTeclar}>
      {ceu && largura > 0 && <Ceu largura={Math.round(largura)} altura={Math.round(altura)} fase={ceu.fase} tempo={ceu.tempo} sul={(ceu.cidade?.latitude ?? -1) < 0} dia={Math.floor(Date.now() / DIA) * DIA} />}
      {nevaDeEnfeite(tema, ceu?.tempo ?? null) && <NeveDeEnfeite />}
      {virada && largura > 0 && <FogosDeAnoNovo largura={Math.round(largura)} altura={Math.round(altura)} quantos={virada.fogos} noite={fase === 'noite'} />}
      <svg
        ref={svg}
        className="mapa__planta"
        role={escolhe ? 'group' : 'img'}
        aria-label={`Planta: ${nomeDoAndar}`}
        {...(fixo ? {} : gestos)}
      >
        {largura > 0 && (
          <>
            <TintaSurgindo vez={andarId} largura={largura} altura={altura}>
              <g transform={noPapel}>
                <PlantaDoAndar dados={dados} andarId={andarId} escala={vista.escala} luz={luz} />
                {ceu && <Luzes dados={dados} andarId={andarId} acesos={acesos} comodoId={comodoId} dormindo={dormindo} fase={ceu.fase} tamanho={tamanho} />}
                {tema && <Festa dados={dados} andarId={andarId} tamanho={tamanho} />}
              </g>
            </TintaSurgindo>
            <g transform={noPapel}><SelosNoMapa lugares={lugares} escala={vista.escala} /></g>
            <Dobras casa={casa} vista={vista} inteira={inteira} largura={largura} altura={altura} />
            {escolhe && (
              <g transform={noPapel}>
                {comodos.map((q) => (
                  <Toque key={q.id} comodo={q} selo={selos.find((s) => s.comodoId === q.id)} escolhido={q.id === comodoId} escala={vista.escala} aoFocar={() => mostrar(q)} aoTocar={() => aoEscolher(q.id === comodoId ? undefined : q.id)} />
                ))}
              </g>
            )}
            <Gente
              dados={dados}
              andarId={andarId}
              pessoas={pessoas}
              vista={vista}
              tamanho={tamanho}
              escalaInteira={inteira.escala}
              area={{ x: 12, y: 12, l: largura - 24, a: altura - 24 }}
              tapados={tapados}
              nomes={[...nomes, ...lugares.map((s) => caixaDoSelo(s, (p) => paraTela(vista, p)))]}
              seguido={seguido}
              posicoes={posicoes}
              animais={animais}
              animalId={animalId}
              bichosNaTela={bichosNaTela}
              quieto={quieto}
              aoCaminhar={acompanhar}
              aoTrocarDeAndar={aoTrocarDeAndar}
            />
            {voos.map((v) => (
              <VooDaCoruja key={v.id} voo={v} tinta={pessoas.find((p) => p.morador.id === v.de)?.morador.tinta ?? 'lacre'} posicoes={posicoes} largura={largura} altura={altura} />
            ))}
          </>
        )}
      </svg>
      <svg className="mapa__rosa sobre-o-mapa" viewBox="-86 -86 172 172" aria-hidden="true">
        {/* Com zoom, a planta passa por baixo dela. */}
        <circle className="mapa__medalha" r={84} opacity={afastada && ceu?.fase !== 'noite' ? 0 : 0.88} />
        <g className="mapa__ponteiro"><RosaDosVentos /></g>
      </svg>
      {!fixo && <div className="mapa__zoom sobre-o-mapa">
        <BotaoRedondo nome="Afastar" aoTocar={() => zoom(1 / 1.5)}><IconeMenos /></BotaoRedondo>
        <BotaoRedondo nome="Aproximar" aoTocar={() => zoom(1.5)}><IconeMais /></BotaoRedondo>
        <BotaoRedondo nome="Ver a casa toda" desligado={afastada} aoTocar={() => voar(null)}><IconeVerTudo /></BotaoRedondo>
      </div>}
      {virada && <Contagem virada={virada} />}
      {children}
    </div>
  )
}

/** Área de toque de um cômodo inteiro. O dedo e o mouse são da folha; aqui é o teclado e o leitor de tela. */
function Toque({ comodo, selo, escolhido, escala, aoTocar, aoFocar }: { comodo: Comodo; selo?: Selo; escolhido: boolean; escala: number; aoTocar: () => void; aoFocar: () => void }) {
  const { x, y, l, a } = caixaDoComodo(comodo)
  const { nomeComum } = comodo as ComodoBatizado
  const nome = nomeComum ? `${comodo.nome}, ${nomeComum}` : comodo.nome
  return (
    <rect
      className="toque"
      x={x} y={y} width={l} height={a}
      strokeWidth={3 / escala}
      strokeDasharray={`${9 / escala} ${6 / escala}`}
      role="button"
      tabIndex={0}
      aria-label={selo ? `${nome}, ${NOME_DO_SELO[selo.tipo].toLowerCase()} até ${hora(selo.expiraEm)}` : nome}
      aria-pressed={escolhido}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && aoFocar()}
      // detail 0: clique criado por um leitor de tela, sem ponteiro.
      onClick={(e) => e.detail === 0 && aoTocar()}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return
        e.preventDefault()
        aoTocar()
      }}
    />
  )
}

/** Os vincos da folha dobrada. Andam junto com o mapa, porque o papel é um só. */
function Dobras({ casa, vista, inteira, largura, altura }: { casa: Caixa; vista: Vista; inteira: Vista; largura: number; altura: number }) {
  const lado = Math.max(casa.l * 0.62, casa.a * 0.62, 210 / inteira.escala)
  const centro = paraTela(vista, centroDe(casa))
  const passo = lado * vista.escala
  const linhas = (meio: number, fim: number) => {
    const xs: number[] = []
    for (let x = meio - passo / 2 - Math.floor((meio - passo / 2) / passo) * passo; x < fim; x += passo) xs.push(x)
    return xs
  }
  return (
    <g className="dobras" pointerEvents="none">
      {linhas(centro.x, largura).map((x) => <rect key={`v${Math.round((x - centro.x) / passo * 2)}`} x={x - 12} width={24} height={altura} fill="url(#dobra-em-pe)" />)}
      {linhas(centro.y, altura).map((y) => <rect key={`h${Math.round((y - centro.y) / passo * 2)}`} y={y - 12} width={largura} height={24} fill="url(#dobra-deitada)" />)}
    </g>
  )
}

const REVELAR = 1100

/** Ao abrir o mapa e ao trocar de andar, a planta aparece como tinta que se espalha. */
function TintaSurgindo({ vez, largura, altura, children }: { vez: string; largura: number; altura: number; children: ReactNode }) {
  const grupo = useRef<SVGGElement>(null)
  const recorte = useRef<SVGPathElement>(null)
  const beira = useRef<SVGPathElement>(null)

  useLayoutEffect(() => {
    if (ajustes.ler().parado) return
    const [g, r, b] = [grupo.current!, recorte.current!, beira.current!]
    const origem = { x: largura / 2, y: altura / 2 }
    const gotas = criarGotas(origem, largura, altura, vez.length * 31 + vez.charCodeAt(0))
    // Sem esperar a tinta chegar aos cantos mais longes, que são só papel.
    const alcance = alcanceAte(origem, largura, altura)
    let q = 0
    const comeco = performance.now()
    const desenhar = (agora: number) => {
      const t = limitar((agora - comeco) / REVELAR, 0, 1)
      if (t === 1) return acabar()
      const d = gotas.map((gota, i) => contornoDaGota(gota, Math.max(i ? 0 : alcance * 0.05, raioDaGota(gota, i, t)))).join('')
      r.setAttribute('d', d)
      b.setAttribute('d', d)
      b.setAttribute('opacity', (0.4 * (1 - t)).toFixed(2))
      q = requestAnimationFrame(desenhar)
    }
    const acabar = () => {
      cancelAnimationFrame(q)
      g.removeAttribute('clip-path')
      b.setAttribute('opacity', '0')
    }
    g.setAttribute('clip-path', 'url(#tinta-do-mapa)')
    desenhar(comeco)
    return acabar
    // O tamanho fica congelado enquanto a tinta corre.
  }, [vez])

  return (
    <>
      <clipPath id="tinta-do-mapa"><path ref={recorte} /></clipPath>
      <g ref={grupo}>{children}</g>
      <path ref={beira} className="beira-da-tinta" opacity={0} />
    </>
  )
}
