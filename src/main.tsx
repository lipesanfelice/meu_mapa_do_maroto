import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './estilos/fontes.css'
import './estilos/tokens.css'
import './estilos/base.css'
import './estilos/telas.css'
import './estilos/editor.css'
import './estilos/moradores.css'

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
