import { describe, expect, test } from 'vitest'
import { assinar, atender, carta, cifrar, criarChaves, deB64, paraB64 } from './index'

/** Exemplo do apêndice A da RFC 8291. */
const RFC = {
  texto: 'When I grow up, I want to be a watermelon',
  segredo: 'BTBZMqHH6r4Tts7J_aSIgg',
  publica: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  servidorPublica: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  servidorPrivada: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  sal: 'DGv6ra1nlYgDCS1FRnbzlw',
  corpo: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
}

test('cifra exatamente como no exemplo do padrão', async () => {
  const p = deB64(RFC.servidorPublica)
  const jwk = { kty: 'EC', crv: 'P-256', x: paraB64(p.slice(1, 33)), y: paraB64(p.slice(33)) }
  const curva = { name: 'ECDH', namedCurve: 'P-256' }
  const par = {
    publicKey: await crypto.subtle.importKey('jwk', jwk, curva, true, []),
    privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: RFC.servidorPrivada }, curva, true, ['deriveBits']),
  }
  const corpo = await cifrar(new TextEncoder().encode(RFC.texto), RFC.publica, RFC.segredo, { par, sal: deB64(RFC.sal) })
  expect(paraB64(corpo)).toBe(RFC.corpo)
})

test('a assinatura vale para a chave pública e diz para qual serviço é', async () => {
  const chaves = await criarChaves()
  const cabecalho = await assinar('https://web.push.apple.com/abc', 'https://x.supabase.co', chaves, 1_800_000_000_000)
  const [, corpo, assinatura, k] = /^vapid t=(.+)\.([^.]+), k=(.+)$/.exec(cabecalho)!
  expect(k).toBe(chaves.publica)
  const chave = await crypto.subtle.importKey('raw', deB64(k!), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
  expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, chave, deB64(assinatura!), new TextEncoder().encode(corpo))).toBe(true)
  expect(JSON.parse(atob(corpo!.split('.')[1]!))).toEqual({ aud: 'https://web.push.apple.com', exp: 1_800_043_200, sub: 'https://x.supabase.co' })
})

const envio = { endereco: 'https://fcm.googleapis.com/fcm/send/x', chave: RFC.publica, segredo: RFC.segredo, casa: 'Casa', autor: 'Bia', texto: null, recibo: 'r' }

test('a notificação da coruja não traz o texto, e a do sino de quem está invisível não traz o nome', () => {
  expect(carta({ ...envio, tipo: 'coruja' }, 'i', 'https://x')).toEqual({ tipo: 'coruja', id: 'i', titulo: 'Coruja de Bia', corpo: 'Toque para abrir a carta.', recibo: 'https://x/functions/v1/avisar#r' })
  expect(carta({ ...envio, tipo: 'sino', autor: null, texto: 'Jantar' }, 'i', 'https://x').corpo).toBe('O sino tocou. Casa')
})

describe('pedidos', () => {
  const id = crypto.randomUUID()
  async function rodar(pedido: RequestInit, { envios = [envio], conta = 200, push = 201 }: { envios?: object[]; conta?: number; push?: number } = {}, secreta = 'sb_secret_x') {
    const chaves = await criarChaves()
    const chamadas: { url: string; init: RequestInit }[] = []
    const buscar = (async (url: string, init: RequestInit = {}) => {
      chamadas.push({ url, init })
      if (url.includes('/auth/v1/user')) return Response.json({ id: 'p1' }, { status: conta })
      if (url.includes('chaves_de_aviso')) return Response.json([chaves])
      if (url.includes('pegar_envios')) return Response.json(envios.map((e) => ({ tipo: 'coruja', ...e })))
      if (url.includes('/rest/v1/')) return new Response(null, { status: 204 })
      return new Response(null, { status: push })
    }) as typeof fetch
    const r = await atender(new Request('https://x/functions/v1/avisar', pedido), { url: 'https://x', secreta, buscar })
    return { r, chamadas, fora: chamadas.filter((c) => !c.url.startsWith('https://x/')) }
  }
  const post = (corpo: object) => ({ method: 'POST', body: JSON.stringify(corpo), headers: { Authorization: 'Bearer sessao' } })

  test('manda para cada aparelho, cifrado, com prazo', async () => {
    const { r, fora, chamadas } = await rodar(post({ id }))
    expect(await r.json()).toEqual({ enviados: 1 })
    expect(fora).toHaveLength(1)
    expect(fora[0]!.init.headers).toMatchObject({ TTL: '86400', 'Content-Encoding': 'aes128gcm' })
    expect(new TextDecoder().decode(fora[0]!.init.body as Uint8Array)).not.toContain('Bia')
    // Chave nova: só em apikey. E ela nunca vai para fora.
    expect(chamadas.find((c) => c.url.includes('pegar_envios'))!.init.headers).not.toHaveProperty('Authorization')
    expect(JSON.stringify(fora)).not.toContain('sb_secret_x')
  })
  test('sem sessão válida não pega nada', async () => {
    const { r, chamadas } = await rodar(post({ id }), { conta: 401 })
    expect(r.status).toBe(401)
    expect(chamadas).toHaveLength(1)
  })
  test('esquece o aparelho que não existe mais', async () => {
    const { chamadas } = await rodar(post({ id }), { push: 410 })
    expect(chamadas.at(-1)!.url).toContain('esquecer_aparelho')
  })
  test('não chama endereços que não são de navegadores', async () => {
    for (const endereco of ['http://fcm.googleapis.com/x', 'https://169.254.169.254/x', 'https://fcm.googleapis.com.mau.com/x', 'https://a@mau.com/google.com/']) {
      expect((await rodar(post({ id }), { envios: [{ ...envio, endereco }] })).fora).toHaveLength(0)
    }
  })
  test('confirma a entrega, dá a chave pública e recusa o resto', async () => {
    expect((await rodar(post({ recibo: id }))).chamadas[0]!.url).toContain('confirmar_entrega')
    expect((await rodar(post({ recibo: "x' or 1=1" }))).chamadas).toHaveLength(0)
    const { r } = await rodar({ method: 'GET' })
    const dados = await r.json()
    expect(Object.keys(dados)).toEqual(['chave'])
    expect(deB64(dados.chave)).toHaveLength(65)
    expect((await rodar(post({}))).r.status).toBe(400)
    expect((await rodar({ method: 'OPTIONS' })).r.headers.get('Access-Control-Allow-Origin')).toBe('*')
  })
})
