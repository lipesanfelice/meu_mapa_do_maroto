/**
 * Sons do mapa, criados na hora por cálculo: não há nenhum arquivo de áudio nem
 * melodia de ninguém. Desligados até a pessoa ligar em Ajustes.
 */
import { ajustes } from '../ajustes/ajustes'
import { sorteio } from '../desenho/traco'

let contexto: AudioContext | null = null
let saida: GainNode
let chiado: AudioBuffer

/** O navegador só libera som depois de um toque; por isso nasce dentro de um. */
function acordar() {
  if (!ajustes.ler().sons || !('AudioContext' in window)) return
  if (!contexto) {
    contexto = new AudioContext()
    saida = contexto.createGain()
    saida.gain.value = 0.5
    saida.connect(contexto.destination)
    chiado = contexto.createBuffer(1, contexto.sampleRate, contexto.sampleRate)
    const r = sorteio(77)
    const dados = chiado.getChannelData(0)
    for (let i = 0; i < dados.length; i++) dados[i] = r() * 2 - 1
  }
  if (contexto.state === 'suspended') void contexto.resume()
}

window.addEventListener('pointerdown', acordar, { passive: true })
window.addEventListener('keydown', acordar)
// Com o app escondido não há por que gastar bateria.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void contexto?.suspend()
  else acordar()
})

/** Um sopro de ruído filtrado: papel, pena e sola saem daqui. */
function sopro(em: number, dura: number, frequencia: number, tipo: BiquadFilterType, volume: number, q = 0.8) {
  const c = contexto!
  const fonte = c.createBufferSource()
  fonte.buffer = chiado
  const filtro = c.createBiquadFilter()
  filtro.type = tipo
  filtro.frequency.value = frequencia
  filtro.Q.value = q
  const ganho = c.createGain()
  ganho.gain.setValueAtTime(0, em)
  ganho.gain.linearRampToValueAtTime(volume, em + Math.min(0.012, dura / 4))
  ganho.gain.exponentialRampToValueAtTime(0.0001, em + dura)
  fonte.connect(filtro).connect(ganho).connect(saida)
  fonte.start(em, (em * 7.3) % 0.6, dura + 0.02)
}

/** Uma nota que cai e se apaga: gota de tinta ou corda beliscada. */
function gota(em: number, de: number, ate: number, dura: number, volume: number, forma: OscillatorType = 'sine') {
  const c = contexto!
  const nota = c.createOscillator()
  nota.type = forma
  nota.frequency.setValueAtTime(de, em)
  nota.frequency.exponentialRampToValueAtTime(ate, em + dura * 0.5)
  const ganho = c.createGain()
  ganho.gain.setValueAtTime(0, em)
  ganho.gain.linearRampToValueAtTime(volume, em + 0.006)
  ganho.gain.exponentialRampToValueAtTime(0.0001, em + dura)
  nota.connect(ganho).connect(saida)
  nota.start(em)
  nota.stop(em + dura + 0.02)
}

const SONS = {
  /** Sola macia no papel. O pé esquerdo soa um pouco mais grave. */
  passo_e: (t: number) => { sopro(t, 0.09, 380, 'lowpass', 0.5); sopro(t + 0.02, 0.05, 2600, 'bandpass', 0.05) },
  passo_d: (t: number) => { sopro(t, 0.08, 470, 'lowpass', 0.45); sopro(t + 0.02, 0.05, 3000, 'bandpass', 0.05) },
  /** Um pingo de tinta: alguém surgiu ou chegou. */
  pingo: (t: number) => { gota(t, 820, 310, 0.16, 0.2); gota(t + 0.09, 1080, 520, 0.12, 0.08) },
  /** A folha virando, ao trocar de andar. */
  papel: (t: number) => { for (let i = 0; i < 7; i++) sopro(t + i * 0.045 + (i % 3) * 0.012, 0.07, 2200 + (i % 4) * 700, 'bandpass', 0.14 - i * 0.012, 1.4) },
  /** Coruja: duas notas ocas e baixas, com um sopro de asas antes. */
  coruja: (t: number) => {
    for (let i = 0; i < 3; i++) sopro(t + i * 0.13, 0.11, 520, 'lowpass', 0.32 - i * 0.07)
    gota(t + 0.42, 345, 332, 0.24, 0.17)
    gota(t + 0.7, 352, 318, 0.55, 0.2)
  },
  /** Sino de mesa: parciais desafinadas de propósito, como as de um sino de verdade. */
  sino: (t: number) => {
    for (const em of [t, t + 0.42]) for (const [razao, volume, dura] of [[1, 0.13, 1.5], [2.01, 0.09, 1.1], [2.74, 0.07, 0.8], [4.12, 0.045, 0.45], [5.4, 0.03, 0.25]] as const) gota(em, 587 * razao, 586 * razao, dura, volume)
  },
  /** Fogos ao longe: três estouros graves, cada um com o seu crepitar. */
  fogos: (t: number) => {
    for (const [em, tom] of [[0, 170], [0.55, 210], [0.95, 150]] as const) {
      sopro(t + em, 0.4, tom, 'lowpass', 0.8)
      for (let i = 0; i < 6; i++) sopro(t + em + 0.16 + i * 0.05 + (i % 3) * 0.02, 0.03, 2600 + (i % 4) * 600, 'bandpass', 0.09 - i * 0.01, 2)
    }
  },
  /** O sinete na cera: um baque macio e o estalo ao soltar. */
  selo: (t: number) => { sopro(t, 0.14, 210, 'lowpass', 0.8); sopro(t + 0.2, 0.05, 1900, 'bandpass', 0.12, 2) },
  /** Encontrou quem procurava. */
  achou: (t: number) => { gota(t, 294, 293, 0.5, 0.16, 'triangle'); gota(t + 0.11, 440, 439, 0.6, 0.13, 'triangle'); gota(t + 0.25, 392, 391, 0.8, 0.1, 'triangle') },
}

export type Som = keyof typeof SONS

export function tocar(som: Som) {
  if (!ajustes.ler().sons || contexto?.state !== 'running') return
  SONS[som](contexto.currentTime + 0.01)
}

/** Para o botão que liga os sons já responder com um. */
export async function provar() {
  acordar()
  await contexto?.resume()
  tocar('achou')
}
