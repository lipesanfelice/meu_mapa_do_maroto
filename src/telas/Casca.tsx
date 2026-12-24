import { useEffect, useRef, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { BordaDoMapa } from '../desenho/BordaDoMapa'
import { IconeCasa, IconeMapa, IconeMoradores, IconePena } from '../desenho/icones'
import { conviteGuardado, useNuvem } from '../nuvem/nuvem'
import { Recados } from './Recados'

const DESTINOS: { para: string; nome: string; icone: ReactNode }[] = [
  { para: '/', nome: 'Início', icone: <IconeCasa /> },
  { para: '/editor', nome: 'Editor', icone: <IconePena /> },
  { para: '/moradores', nome: 'Moradores', icone: <IconeMoradores /> },
  { para: '/mapa', nome: 'Mapa', icone: <IconeMapa /> },
]

/** O que toda tela tem em volta: borda do mapa e navegação. */
export function Casca() {
  const { pathname } = useLocation()
  const conteudo = useRef<HTMLElement>(null)
  const anterior = useRef(pathname)

  const navegar = useNavigate()
  const { conta, trocandoSenha } = useNuvem()
  const entrou = typeof conta !== 'string'

  // Os links do e-mail voltam para o início: leva a pessoa ao que ela veio fazer.
  useEffect(() => {
    if (trocandoSenha) return void navegar('/moradores')
    const segredo = entrou && conviteGuardado.ler()
    if (segredo) void navegar(`/convite/${segredo}`)
  }, [entrou, trocandoSenha, navegar])

  useEffect(() => {
    const nome = DESTINOS.find((d) => d.para === pathname)?.nome
    document.title = !nome || pathname === '/' ? 'Mapa da Casa' : `${nome} · Mapa da Casa`
    if (anterior.current === pathname) return
    anterior.current = pathname
    // Quem usa leitor de tela ou teclado cai no começo da tela nova.
    conteudo.current?.focus()
  }, [pathname])

  return (
    <div className="casca">
      <BordaDoMapa />
      <nav className="nav" aria-label="Telas">
        {DESTINOS.map(({ para, nome, icone }) => (
          <NavLink key={para} to={para} end className="nav__item">
            {icone}
            <span>{nome}</span>
            <svg className="nav__risco" viewBox="0 0 60 6" preserveAspectRatio="none" aria-hidden="true">
              <path d="M1 3.6C14 1.6 25 4.6 38 2.7 46 1.7 53 3.4 59 2.4" />
            </svg>
          </NavLink>
        ))}
      </nav>
      <main className="conteudo" key={pathname} ref={conteudo} tabIndex={-1}>
        <Outlet />
      </main>
      <Recados />
    </div>
  )
}
