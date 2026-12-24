/** Tela sempre ligada e tela cheia, onde o navegador deixar. */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

export type SituacaoDaTela = 'ligada' | 'pode_apagar'

/** Pede para a tela não apagar. O pedido cai quando o app sai da frente: ao voltar, pede de novo. */
export function useTelaLigada(): SituacaoDaTela {
  const [situacao, setSituacao] = useState<SituacaoDaTela>('pode_apagar')
  useEffect(() => {
    let montada = true
    let pedindo = false
    let trava: WakeLockSentinel | null = null
    const pedir = async () => {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || pedindo || (trava && !trava.released)) return
      pedindo = true
      try {
        const nova = await navigator.wakeLock.request('screen')
        if (!montada) return void nova.release()
        trava = nova
        setSituacao('ligada')
        nova.addEventListener('release', () => montada && setSituacao('pode_apagar'))
      } catch {
        // Bateria fraca, ou o navegador quer um toque antes: tenta de novo depois.
        if (montada) setSituacao('pode_apagar')
      } finally {
        pedindo = false
      }
    }
    const tentar = () => void pedir()
    tentar()
    const t = setInterval(tentar, 60_000)
    document.addEventListener('visibilitychange', tentar)
    document.addEventListener('pointerup', tentar)
    return () => {
      montada = false
      clearInterval(t)
      document.removeEventListener('visibilitychange', tentar)
      document.removeEventListener('pointerup', tentar)
      void trava?.release().catch(() => {})
    }
  }, [])
  return situacao
}

const ouvirTelaCheia = (f: () => void) => {
  document.addEventListener('fullscreenchange', f)
  return () => document.removeEventListener('fullscreenchange', f)
}

/** Precisa sair de um toque: o navegador não deixa o app decidir sozinho. */
export async function encherATela() {
  try {
    await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })
  } catch {
    /* sem tela cheia, o quadro funciona do mesmo jeito */
  }
}

export function useTelaCheia() {
  const cheia = useSyncExternalStore(ouvirTelaCheia, () => document.fullscreenElement !== null)
  const trocar = useCallback(() => (document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : encherATela()), [])
  return { cheia, trocar, tem: document.fullscreenEnabled === true }
}

const HORA_DE_RECARREGAR = 4
/**
 * Um quadro fica meses aberto. De madrugada ele recarrega, para pegar a versão
 * nova do app. Em tela cheia não: ela só voltaria com um toque.
 */
export function useRecargaDaMadrugada() {
  useEffect(() => {
    const t = setInterval(() => {
      const idade = performance.now()
      if (new Date().getHours() !== HORA_DE_RECARREGAR || idade < 2 * 3600_000) return
      if (navigator.onLine && !document.fullscreenElement) location.reload()
    }, 10 * 60_000)
    return () => clearInterval(t)
  }, [])
}
