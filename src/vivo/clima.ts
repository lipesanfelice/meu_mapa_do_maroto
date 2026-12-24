/**
 * O tempo na cidade da casa, pelo Open-Meteo (dados em CC BY 4.0, uso não
 * comercial). É a única conversa do app com fora do Supabase, e só acontece
 * depois que o dono escolhe uma cidade. Vai só a cidade, com as coordenadas
 * arredondadas; nada sobre a casa ou as pessoas.
 */
import type { Cidade } from './vivo'

export const CREDITO = 'https://open-meteo.com/'
const PACIENCIA = 12_000

export interface Leitura {
  codigo: number
  graus: number
  nascer: number
  por: number
  lidoEm: number
}

export interface Achado extends Cidade {
  /** "Pernambuco, Brasil": há muitas cidades com o mesmo nome. */
  onde: string
}

async function perguntar(endereco: string, dados: Record<string, string>) {
  const r = await fetch(`${endereco}?${new URLSearchParams(dados)}`, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(PACIENCIA),
  })
  if (!r.ok) throw new Error('clima_fora')
  return r.json()
}

export async function lerClima({ latitude, longitude }: Cidade): Promise<Leitura> {
  const { current, daily } = await perguntar('https://api.open-meteo.com/v1/forecast', {
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,weather_code',
    daily: 'sunrise,sunset',
    timezone: 'auto',
    timeformat: 'unixtime',
    forecast_days: '1',
  })
  const l: Leitura = {
    codigo: current?.weather_code, graus: current?.temperature_2m, nascer: daily?.sunrise?.[0] * 1000, por: daily?.sunset?.[0] * 1000, lidoEm: Date.now(),
  }
  if (!Object.values(l).every(Number.isFinite)) throw new Error('clima_fora')
  // Perto dos polos o sol pode não nascer nem se pôr: vêm iguais ou zerados.
  if (l.por <= l.nascer) throw new Error('clima_fora')
  return l
}

export async function procurarCidade(nome: string): Promise<Achado[]> {
  const { results } = await perguntar('https://geocoding-api.open-meteo.com/v1/search', { name: nome, count: '6', language: 'pt', format: 'json' })
  return ((results ?? []) as any[])
    .filter((r) => typeof r.name === 'string' && Number.isFinite(r.latitude) && Number.isFinite(r.longitude))
    .map((r) => ({
      nome: r.name.slice(0, 80),
      latitude: Math.round(r.latitude * 10) / 10,
      longitude: Math.round(r.longitude * 10) / 10,
      onde: [r.admin1, r.country].filter((t) => typeof t === 'string' && t && t !== r.name).join(', '),
    }))
}
