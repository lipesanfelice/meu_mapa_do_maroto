/**
 * O contrato entre quem percebe onde a pessoa está e o resto do app.
 *
 * Tudo que descobre algo sobre a presença (um toque no mapa, uma etiqueta, o GPS
 * e, no futuro, um sensor de porta ou um Bluetooth) vira uma `Leitura`. O resto
 * do app não sabe de onde ela veio.
 */
import type { CasaId, ComodoId } from '../tipos'

export type Leitura = {
  /** Quando foi percebido, no relógio deste aparelho (ms). */
  em: number
  /**
   * pessoa: ela mesma disse (toque, etiqueta). Vale sempre.
   * sensor: o aparelho deduziu. Não contradiz o que a pessoa acabou de dizer.
   */
  certeza: 'pessoa' | 'sensor'
} & (
  | { onde: 'comodo'; casaId: CasaId; comodoId: ComodoId }
  /** Dita por um sensor, mantém o cômodo já conhecido; dita pela pessoa, não. */
  | { onde: 'em_casa'; casaId: CasaId }
  | { onde: 'fora'; casaId: CasaId }
  /** Só o banco sabe de qual cômodo é o segredo. */
  | { onde: 'etiqueta'; segredo: string }
)

/**
 * Um sensor novo só precisa disto. Ele é ligado quando há uma casa aberta, a
 * pessoa está visível e o app está na tela, e desligado quando isso muda.
 */
export interface Sensor {
  /** Começa a perceber e devolve como parar. */
  ligar(casaId: CasaId, aoLer: (l: Leitura) => void): () => void
}
