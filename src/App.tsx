import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Abertura, type Fase } from './abertura/Abertura'
import { ContextoDaAbertura } from './abertura/contexto'
import { ajustes } from './ajustes/ajustes'
import { Pergaminho } from './desenho/Pergaminho'
import { Casca } from './telas/Casca'
import { Convite } from './telas/Convite'
import { Aqui } from './telas/Aqui'
import { Editor } from './telas/Editor'
import { Etiquetas } from './telas/Etiquetas'
import { Inicio } from './telas/Inicio'
import { Mapa } from './telas/Mapa'
import { Moradores } from './telas/Moradores'
import type { Ponto } from './tipos'

const rotas = createHashRouter([
  {
    element: <Casca />,
    children: [
      { path: '/', element: <Inicio /> },
      { path: '/editor', element: <Editor /> },
      { path: '/moradores', element: <Moradores /> },
      { path: '/mapa', element: <Mapa /> },
      { path: '/convite/:segredo', element: <Convite /> },
      { path: '/aqui/:segredo', element: <Aqui /> },
      { path: '/etiquetas', element: <Etiquetas /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
])

const CHAVE = 'mapa-da-casa:revelado'

// O armazenamento pode estar bloqueado; nesse caso a abertura só se repete.
function lembrarRevelado(sim: boolean) {
  try {
    if (sim) sessionStorage.setItem(CHAVE, '1')
    else sessionStorage.removeItem(CHAVE)
  } catch {
    /* segue sem lembrar */
  }
}

function jaRevelado() {
  // Quem aponta a câmera para a etiqueta quer marcar o cômodo, e quem toca em uma
  // notificação quer ler a carta: nenhum dos dois veio ver a abertura.
  if (/^#\/(aqui\/|mapa\?carta)/.test(location.hash)) return true
  try {
    return sessionStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}

const semMovimento = () => ajustes.ler().parado

export function App() {
  const [fase, setFase] = useState<Fase>(() => (jaRevelado() ? 'revelado' : 'branco'))
  const [origem, setOrigem] = useState<Ponto>({ x: 0, y: 0 })
  const camada = useRef<HTMLDivElement>(null)
  const faseAnterior = useRef(fase)

  const revelar = (ponto: Ponto) => {
    setOrigem(ponto)
    setFase(semMovimento() ? 'revelado' : 'revelando')
    lembrarRevelado(true)
  }

  const abertura = useMemo(
    () => ({
      recolher: (ponto: Ponto) => {
        setOrigem(ponto)
        setFase(semMovimento() ? 'branco' : 'recolhendo')
        lembrarRevelado(false)
      },
    }),
    [],
  )

  // Leva o foco junto quando a folha muda de estado.
  useEffect(() => {
    if (faseAnterior.current === fase) return
    faseAnterior.current = fase
    if (fase === 'revelado') camada.current?.querySelector<HTMLElement>('main')?.focus()
    if (fase === 'branco') document.querySelector<HTMLElement>('.abertura button')?.focus()
  }, [fase])

  return (
    <ContextoDaAbertura value={abertura}>
      <div className="mesa" data-fase={fase}>
        <Pergaminho />
        <div className="camada" ref={camada} inert={fase !== 'revelado'}>
          <RouterProvider router={rotas} />
        </div>
        {fase !== 'revelado' && (
          <Abertura
            fase={fase}
            origem={origem}
            camada={camada}
            aoRevelar={revelar}
            aoTerminar={() => setFase(fase === 'revelando' ? 'revelado' : 'branco')}
          />
        )}
      </div>
    </ContextoDaAbertura>
  )
}
