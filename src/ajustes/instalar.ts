/** Instalar o app no aparelho. Cada navegador faz de um jeito. */
import { useSyncExternalStore } from 'react'

interface ConviteDoNavegador extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/**
 * pronto: o navegador deixa abrir a pergunta por um botão.
 * iphone: só pelo menu Compartilhar.
 * menu: só pelo menu do navegador, se ele souber.
 */
export type Instalacao = 'instalado' | 'pronto' | 'iphone' | 'menu'

let convite: ConviteDoNavegador | null = null
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((f) => f())

const janelaPropria = window.matchMedia('(display-mode: standalone)')
const noIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
let instalado = false

window.addEventListener('beforeinstallprompt', (e) => {
  // Sem isto, o Chrome mostra a faixa dele na hora que quiser.
  e.preventDefault()
  convite = e as ConviteDoNavegador
  avisar()
})
window.addEventListener('appinstalled', () => {
  convite = null
  instalado = true
  avisar()
})
janelaPropria.addEventListener('change', avisar)

function ler(): Instalacao {
  if (instalado || janelaPropria.matches || (navigator as { standalone?: boolean }).standalone) return 'instalado'
  if (convite) return 'pronto'
  return noIphone ? 'iphone' : 'menu'
}

export async function instalar() {
  const c = convite
  if (!c) return
  // A pergunta só pode ser aberta uma vez por convite.
  convite = null
  await c.prompt()
  avisar()
}

export const useInstalacao = () =>
  useSyncExternalStore((f) => {
    ouvintes.add(f)
    return () => void ouvintes.delete(f)
  }, ler)
