import { useLayoutEffect, useMemo, useRef, type MouseEvent, type RefObject } from 'react'
import { Botao } from '../desenho/Botao'
import type { Ponto } from '../tipos'
import { alcanceAte, avanco, contornoDaGota, criarGotas, criarVeios, raioDaGota } from './tinta'

export type Fase = 'branco' | 'revelando' | 'revelado' | 'recolhendo'

const DURACAO = { revelando: 3600, recolhendo: 1300 }

interface Props {
  fase: Exclude<Fase, 'revelado'>
  origem: Ponto
  /** A camada com o conteúdo do app, que a tinta vai descobrindo. */
  camada: RefObject<HTMLElement | null>
  aoRevelar: (origem: Ponto) => void
  aoTerminar: () => void
}

/** Ponto do toque; no teclado, o meio do botão. */
export function pontoDoToque(e: MouseEvent<HTMLElement>): Ponto {
  if (e.detail > 0) return { x: e.clientX, y: e.clientY }
  const c = e.currentTarget.getBoundingClientRect()
  return { x: c.left + c.width / 2, y: c.top + c.height / 2 }
}

export function Abertura({ fase, origem, camada, aoRevelar, aoTerminar }: Props) {
  return (
    <div className="abertura">
      {fase !== 'recolhendo' && (
        <div className="abertura__convite" inert={fase !== 'branco'}>
          <h1 className="so-leitor">Mapa da Casa: pergaminho em branco</h1>
          <Botao estilo="contorno" onClick={(e) => aoRevelar(pontoDoToque(e))}>
            Revelar
          </Botao>
        </div>
      )}
      {fase !== 'branco' && (
        <TintaCorrendo key={fase} fase={fase} origem={origem} camada={camada} aoTerminar={aoTerminar} />
      )}
    </div>
  )
}

function TintaCorrendo({
  fase,
  origem,
  camada,
  aoTerminar,
}: Pick<Props, 'origem' | 'camada' | 'aoTerminar'> & { fase: 'revelando' | 'recolhendo' }) {
  const largura = window.innerWidth
  const altura = window.innerHeight
  const ondas = useRef<(SVGPathElement | null)[]>([])
  const pingo = useRef<SVGPathElement>(null)
  const terminar = useRef(aoTerminar)
  terminar.current = aoTerminar

  const { gotas, veios } = useMemo(() => {
    const semente = Math.round(origem.x * 31 + origem.y * 17)
    const todas = criarGotas(origem, largura, altura, semente)
    return {
      gotas: fase === 'revelando' ? todas : todas.slice(0, 1),
      veios: fase === 'revelando' ? criarVeios(origem, alcanceAte(origem, largura, altura), semente) : [],
    }
    // O tamanho da tela fica congelado enquanto a tinta corre.
  }, [origem, fase])

  useLayoutEffect(() => {
    const folha = camada.current
    if (!folha) return
    const alcance = alcanceAte(origem, largura, altura)

    if (fase === 'revelando') {
      // Cada risco do desenho começa quando a tinta chega nele.
      for (const risco of folha.querySelectorAll<SVGPathElement>('.traco')) {
        const c = risco.getBoundingClientRect()
        const distancia = Math.hypot(c.left + c.width / 2 - origem.x, c.top + c.height / 2 - origem.y)
        const chegada = 0.1 + 0.9 * Math.min(1, distancia / alcance) ** (1 / 1.7)
        risco.style.setProperty('--atraso', `${Math.round((chegada - 0.06) * DURACAO.revelando)}ms`)
      }
    }

    const desenhar = (progresso: number) => {
      const t = fase === 'revelando' ? progresso : 1 - progresso
      const contornos = gotas.map((gota, i) => contornoDaGota(gota, raioDaGota(gota, i, t)))
      folha.style.clipPath = `path("${contornos.join('')}")`
      gotas.forEach((gota, i) => {
        const onda = ondas.current[i]
        if (!onda) return
        onda.setAttribute('d', contornos[i]!)
        const idade = i === 0 ? t : (t - gota.inicio) / 0.45
        const forca = idade <= 0 ? 0 : Math.min(1, Math.max(0, (1 - idade) / 0.45))
        onda.setAttribute('opacity', forca.toFixed(3))
      })
      if (pingo.current) {
        pingo.current.setAttribute('d', contornoDaGota(gotas[0]!, 14 + alcance * 0.16 * avanco(Math.min(1, t * 1.7)) + 40 * Math.min(1, t * 7)))
        pingo.current.setAttribute('opacity', Math.max(0, Math.min(0.92, 1.25 - t * 2.9)).toFixed(3))
      }
    }

    let quadro = 0
    let inicio: number | undefined
    const passo = (agora: number) => {
      inicio ??= agora
      const progresso = Math.min(1, (agora - inicio) / DURACAO[fase])
      desenhar(progresso)
      if (progresso < 1) quadro = requestAnimationFrame(passo)
      else terminar.current()
    }
    desenhar(0)
    quadro = requestAnimationFrame(passo)
    return () => {
      cancelAnimationFrame(quadro)
      folha.style.clipPath = ''
    }
  }, [fase, origem, camada, gotas, largura, altura])

  return (
    <svg className="abertura__tinta" aria-hidden="true">
      <defs>
        <radialGradient id="onda">
          <stop offset="0.5" stopColor="var(--tinta)" stopOpacity="0" />
          <stop offset="0.8" stopColor="var(--tinta)" stopOpacity="0.14" />
          <stop offset="0.97" stopColor="var(--tinta)" stopOpacity="0.5" />
        </radialGradient>
      </defs>
      <g className="veios">
        {veios.map((v) => (
          <path
            key={v.d}
            d={v.d}
            pathLength={1}
            strokeWidth={v.espessura}
            style={{
              animationDelay: `${Math.round(120 + v.de * 1900)}ms`,
              animationDuration: `${Math.round((v.ate - v.de) * 1900 + 200)}ms`,
            }}
          />
        ))}
      </g>
      {gotas.map((_, i) => (
        <path key={i} ref={(el) => { ondas.current[i] = el }} className="onda" />
      ))}
      {fase === 'revelando' && <path ref={pingo} fill="var(--tinta)" />}
    </svg>
  )
}
