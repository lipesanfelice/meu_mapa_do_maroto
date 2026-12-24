/**
 * Manda as notificações do Mapa da Casa. Roda no Supabase, como Edge Function
 * de nome "avisar". Como instalar: NOTIFICACOES.md.
 *
 * É um arquivo só, sem bibliotecas, para poder ser colado no painel. Três pedidos:
 *
 *   GET                     → a chave pública, para o navegador ligar as notificações
 *   POST { id }             → avisa os aparelhos sobre uma coruja ou um toque de sino.
 *                             Só vale para quem escreveu, e uma vez por aviso.
 *   POST { recibo }         → o aparelho confirma que a coruja chegou
 *
 * O conteúdo vai cifrado (RFC 8291): o serviço do Google, da Apple ou da Mozilla
 * entrega sem conseguir ler.
 */

type Json = Record<string, unknown>

export interface Ambiente {
  /** Ex.: https://abc.supabase.co */
  url: string
  /** A chave secreta do projeto. Nunca sai daqui. */
  secreta: string
  /** Trocado nos testes. */
  buscar?: typeof fetch
}

interface Envio {
  endereco: string
  chave: string
  segredo: string
  tipo: 'coruja' | 'sino'
  casa: string
  autor: string | null
  texto: string | null
  recibo: string | null
}

/* ---- Base64 e bytes ---- */

const texto = (t: string) => new TextEncoder().encode(t)

export const paraB64 = (b: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export const deB64 = (t: string) =>
  Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

function juntar(...partes: Uint8Array[]) {
  const tudo = new Uint8Array(partes.reduce((n, p) => n + p.length, 0))
  let em = 0
  for (const p of partes) {
    tudo.set(p, em)
    em += p.length
  }
  return tudo
}

/* ---- Cifra: RFC 8291 (Web Push) sobre RFC 8188 (aes128gcm) ---- */

const CURVA = { name: 'ECDH', namedCurve: 'P-256' }

async function derivar(material: Uint8Array, sal: Uint8Array, info: Uint8Array, bytes: number) {
  const chave = await crypto.subtle.importKey('raw', material as BufferSource, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal as BufferSource, info: info as BufferSource }, chave, bytes * 8),
  )
}

/** `fixo` existe só para conferir com o exemplo do padrão. */
export async function cifrar(mensagem: Uint8Array, chave: string, segredo: string, fixo?: { par: CryptoKeyPair; sal: Uint8Array }) {
  const doNavegador = deB64(chave)
  const par = fixo?.par ?? ((await crypto.subtle.generateKey(CURVA, true, ['deriveBits'])) as CryptoKeyPair)
  const sal = fixo?.sal ?? crypto.getRandomValues(new Uint8Array(16))
  const minha = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))
  const dele = await crypto.subtle.importKey('raw', doNavegador as BufferSource, CURVA, false, [])
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: dele }, par.privateKey, 256))

  const material = await derivar(comum, deB64(segredo), juntar(texto('WebPush: info\0'), doNavegador, minha), 32)
  const cek = await derivar(material, sal, texto('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await derivar(material, sal, texto('Content-Encoding: nonce\0'), 12)

  const aes = await crypto.subtle.importKey('raw', cek as BufferSource, 'AES-GCM', false, ['encrypt'])
  // O 2 marca o fim do último (e único) pedaço.
  const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce as BufferSource }, aes, juntar(mensagem, new Uint8Array([2])) as BufferSource)
  return juntar(sal, new Uint8Array([0, 0, 16, 0, minha.length]), minha, new Uint8Array(cifrado))
}

/* ---- Assinatura: RFC 8292 (VAPID) ---- */

export interface Chaves {
  publica: string
  /** JWK em texto. */
  privada: string
}

const ASSINA = { name: 'ECDSA', namedCurve: 'P-256' }

export async function criarChaves(): Promise<Chaves> {
  const par = (await crypto.subtle.generateKey(ASSINA, true, ['sign', 'verify'])) as CryptoKeyPair
  return {
    publica: paraB64(await crypto.subtle.exportKey('raw', par.publicKey)),
    privada: JSON.stringify(await crypto.subtle.exportKey('jwk', par.privateKey)),
  }
}

export async function assinar(endereco: string, contato: string, chaves: Chaves, agora = Date.now()) {
  const chave = await crypto.subtle.importKey('jwk', JSON.parse(chaves.privada), ASSINA, false, ['sign'])
  const parte = (o: Json) => paraB64(texto(JSON.stringify(o)))
  const corpo = `${parte({ typ: 'JWT', alg: 'ES256' })}.${parte({
    aud: new URL(endereco).origin,
    exp: Math.floor(agora / 1000) + 12 * 3600,
    sub: contato,
  })}`
  const assinatura = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, texto(corpo))
  return `vapid t=${corpo}.${paraB64(assinatura)}, k=${chaves.publica}`
}

/* ---- O que aparece no aparelho ---- */

export function carta(e: Envio, id: string, url: string) {
  return e.tipo === 'coruja'
    ? { tipo: e.tipo, id, titulo: `Coruja de ${e.autor}`, corpo: 'Toque para abrir a carta.', recibo: `${url}/functions/v1/avisar#${e.recibo}` }
    : { tipo: e.tipo, id, titulo: e.texto, corpo: e.autor ? `${e.autor} tocou o sino. ${e.casa}` : `O sino tocou. ${e.casa}` }
}

/* ---- Pedidos ---- */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
/** O mesmo filtro da tabela `aparelhos`: só os serviços dos navegadores. */
const SERVICOS = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)\//

export async function atender(pedido: Request, { url, secreta, buscar = fetch }: Ambiente): Promise<Response> {
  const cors = { ...CORS, 'Access-Control-Allow-Headers': pedido.headers.get('Access-Control-Request-Headers') ?? 'authorization, apikey, content-type, x-client-info' }
  const dizer = (corpo: Json, status = 200) => Response.json(corpo, { status, headers: cors })
  if (pedido.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

  // As chaves antigas são JWT e vão também em Authorization; as novas, só em apikey.
  const acesso: Record<string, string> = {
    apikey: secreta,
    ...(secreta.startsWith('eyJ') && { Authorization: `Bearer ${secreta}` }),
  }
  const banco = async (caminho: string, corpo?: unknown, mais: Record<string, string> = {}) => {
    const r = await buscar(`${url}/rest/v1/${caminho}`, {
      method: corpo === undefined ? 'GET' : 'POST',
      headers: { ...acesso, 'Content-Type': 'application/json', ...mais },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    const lido = await r.text()
    if (!r.ok) throw new Error(`banco ${r.status}: ${lido}`)
    return lido ? JSON.parse(lido) : null
  }
  const chaves = async (): Promise<Chaves> => {
    const ler = async () => ((await banco('chaves_de_aviso?select=publica,privada')) as Chaves[])[0]
    const prontas = await ler()
    if (prontas) return prontas
    // Se dois pedidos chegarem juntos, vale o par que entrou primeiro.
    await banco('chaves_de_aviso', await criarChaves(), { Prefer: 'resolution=ignore-duplicates,return=minimal' })
    return (await ler())!
  }

  try {
    if (pedido.method === 'GET') return dizer({ chave: (await chaves()).publica })
    if (pedido.method !== 'POST') return dizer({ erro: 'metodo' }, 405)

    const { id, recibo } = (await pedido.json().catch(() => ({}))) as { id?: string; recibo?: string }
    if (recibo) {
      if (UUID.test(recibo)) await banco('rpc/confirmar_entrega', { p_recibo: recibo })
      return dizer({ certo: true })
    }
    if (!id || !UUID.test(id)) return dizer({ erro: 'pedido' }, 400)

    // Quem pede é quem está com a sessão: o servidor de contas confere.
    const autor = await buscar(`${url}/auth/v1/user`, { headers: { apikey: secreta, Authorization: pedido.headers.get('Authorization') ?? '' } })
    if (!autor.ok) {
      await autor.body?.cancel()
      return dizer({ erro: 'sem_login' }, 401)
    }
    const { id: pessoa } = (await autor.json()) as { id: string }
    const envios = (await banco('rpc/pegar_envios', { p_autor: pessoa, p_id: id })) as Envio[]
    if (!envios.length) return dizer({ enviados: 0 })

    const par = await chaves()
    const mandar = async (e: Envio) => {
      if (!SERVICOS.test(e.endereco)) return false
      const r = await buscar(e.endereco, {
        method: 'POST',
        headers: {
          Authorization: await assinar(e.endereco, url, par),
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          // "O jantar está na mesa" não interessa amanhã; uma carta, sim.
          TTL: e.tipo === 'sino' ? '1800' : '86400',
          Urgency: e.tipo === 'sino' ? 'high' : 'normal',
        },
        body: (await cifrar(texto(JSON.stringify(carta(e, id, url))), e.chave, e.segredo)) as BodyInit,
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
      })
      await r.body?.cancel()
      if (r.status === 404 || r.status === 410) await banco('rpc/esquecer_aparelho', { p_endereco: e.endereco })
      else if (!r.ok) console.error(`${new URL(e.endereco).host} respondeu ${r.status}`)
      return r.ok
    }
    const feitos = await Promise.allSettled(envios.map(mandar))
    for (const f of feitos) if (f.status === 'rejected') console.error(String(f.reason))
    // Só a conta: quem mandou não precisa saber em quantos aparelhos cada um lê.
    return dizer({ enviados: feitos.some((f) => f.status === 'fulfilled' && f.value) ? 1 : 0 })
  } catch (e) {
    console.error(e)
    return dizer({ erro: 'servidor' }, 500)
  }
}

/* ---- No Supabase ---- */

interface Deno {
  serve(f: (r: Request) => Promise<Response>): void
  env: { get(nome: string): string | undefined }
}

const deno = (globalThis as { Deno?: Deno }).Deno

if (deno) {
  const novas = JSON.parse(deno.env.get('SUPABASE_SECRET_KEYS') || '{}') as Record<string, string>
  const ambiente = {
    url: deno.env.get('SUPABASE_URL')!,
    secreta: novas.default ?? Object.values(novas)[0] ?? deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  }
  deno.serve((pedido) => atender(pedido, ambiente))
}
