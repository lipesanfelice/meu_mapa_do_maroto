import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './correio/notificacoes'
import './estilos/fontes.css'
import './estilos/tokens.css'
import './estilos/base.css'
import './estilos/telas.css'
import './estilos/editor.css'
import './estilos/moradores.css'
import './estilos/mapa.css'
import './estilos/correio.css'
import './estilos/vivo.css'
import './estilos/fora.css'

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Em desenvolvimento, atrapalharia a atualização instantânea do Vite.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    /* sem ele o app só não abre sem internet */
  })
}
