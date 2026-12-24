import { useEffect, useRef, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { FolhaDeAjustes } from '../ajustes/FolhaDeAjustes'
import { abrirAjustes, useAjustesAbertos } from '../ajustes/ajustes'
import { Chegadas } from '../correio/Chegadas'
import { Correio } from '../correio/GavetaDoCorreio'
import { abrirCorreio, useTelaDoCorreio } from '../correio/correio'
import { GavetasDoVivo } from '../vivo/Gavetas'
import { abrirVivo, useTelaDoVivo } from '../vivo/vivo'
import { BordaDoMapa } from '../desenho/BordaDoMapa'
import { IconeCasa, IconeMapa, IconeMoradores, IconePena } from '../desenho/icones'
import { destinoGuardado, useNuvem } from '../nuvem/nuvem'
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
  const ajustesAbertos = useAjustesAbertos()
  const correio = useTelaDoCorreio()
  const vivo = useTelaDoVivo()

  // Os links do e-mail voltam para o início: leva a pessoa ao que ela veio fazer.
  useEffect(() => {
    if (trocandoSenha) return void navegar('/moradores')
    const destino = entrou && destinoGuardado.ler()
    if (destino) void navegar(destino)
  }, [entrou, trocandoSenha, navegar])

  // Uma gaveta por vez: vale a que abriu por último.
  useEffect(() => {
    if (!correio) return
    abrirAjustes(false)
    abrirVivo(null)
  }, [correio])
  useEffect(() => {
    if (!vivo) return
    abrirAjustes(false)
    abrirCorreio(null)
  }, [vivo])
  useEffect(() => {
    if (!ajustesAbertos) return
    abrirCorreio(null)
    abrirVivo(null)
  }, [ajustesAbertos])

  useEffect(() => {
    const nome = DESTINOS.find((d) => d.para === pathname)?.nome
    document.title = !nome || pathname === '/' ? 'Mapa da Casa' : `${nome} · Mapa da Casa`
    if (anterior.current === pathname) return
    anterior.current = pathname
    abrirAjustes(false)
    abrirCorreio(null)
    abrirVivo(null)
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
      {ajustesAbertos && <FolhaDeAjustes />}
      <Correio />
      <GavetasDoVivo />
      <Recados />
      <Chegadas />
    </div>
  )
}
