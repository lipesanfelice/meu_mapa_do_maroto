/*
 * Guarda o app no aparelho, para uma etiqueta lida sem internet abrir mesmo
 * assim. Só guarda os arquivos do próprio app: conversas com o banco não passam
 * por aqui. As páginas tentam a rede primeiro, para nunca prender uma versão velha.
 *
 * Também recebe as notificações, com o app fechado (veja src/correio).
 */
const CAIXA = 'mapa-da-casa'
const PAGINA = './'

async function guardarTudo(resposta) {
  const texto = await resposta.clone().text()
  const caixa = await caches.open(CAIXA)
  const antes = await caixa.match(PAGINA, { ignoreVary: true })
  if (antes && (await antes.text()) === texto) return
  // Versão nova: baixa os arquivos dela antes de trocar a página guardada.
  const arquivos = [...texto.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => new URL(m[1], self.registration.scope).href)
  for (const css of arquivos.filter((a) => a.endsWith('.css'))) {
    const estilo = await (await fetch(css)).text()
    // Só arquivos: os desenhos embutidos no CSS têm os seus próprios "url(#…)".
    for (const [, u] of estilo.matchAll(/url\(["']?(\.\/[^"')]+)["']?\)/g)) arquivos.push(new URL(u, css).href)
  }
  await caixa.addAll([...new Set(arquivos)])
  await caixa.put(PAGINA, resposta)
  for (const pedido of await caixa.keys()) {
    if (pedido.url !== new URL(PAGINA, self.registration.scope).href && !arquivos.includes(pedido.url)) await caixa.delete(pedido, { ignoreVary: true })
  }
}

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(fetch(PAGINA, { cache: 'no-cache' }).then(guardarTudo))
})
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(request, { signal: AbortSignal.timeout(5000) }).then(
        (r) => {
          if (r.ok) e.waitUntil(guardarTudo(r.clone()).catch(() => {}))
          return r
        },
        async () => (await caches.match(PAGINA, { ignoreVary: true })) ?? Response.error(),
      ),
    )
  } else if (!request.url.includes('/assets/')) {
    // Ícones e manifesto não têm a versão no nome: a rede vale mais.
    e.respondWith(fetch(request).catch(async () => (await caches.match(request, { ignoreVary: true })) ?? Response.error()))
  } else {
    // O conteúdo é o mesmo para todos: um "Vary: Origin" do servidor não pode impedir o encontro.
    e.respondWith(caches.match(request, { ignoreVary: true }).then((r) => r ?? fetch(request)))
  }
})

/* ---- Notificações ---- */

/** O Safari cancela as notificações de quem recebe uma e não a mostra. */
const MOSTRA_SEMPRE = /^((?!chrome|chromium|android|firefox).)*safari/i.test(self.navigator.userAgent)

self.addEventListener('push', (e) => {
  let aviso = {}
  try {
    aviso = e.data.json()
  } catch {
    /* chegou vazio: mostra o aviso genérico */
  }
  e.waitUntil(Promise.all([mostrar(aviso), confirmar(aviso.recibo)]))
})

async function mostrar({ titulo, corpo, tipo, id }) {
  const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  // Com o mapa na tela, quem mostra é ele.
  if (!MOSTRA_SEMPRE && janelas.some((j) => j.visibilityState === 'visible')) return
  await self.registration.showNotification(titulo ?? 'Mapa da Casa', {
    body: corpo ?? 'Há novidades no mapa.',
    icon: './icone-192.png',
    lang: 'pt-BR',
    tag: id,
    data: { tipo, id },
  })
}

/** Conta a quem mandou que a coruja chegou, mesmo com o app fechado. */
async function confirmar(recibo) {
  if (!recibo) return
  const [endereco, codigo] = recibo.split('#')
  await fetch(endereco, { method: 'POST', body: JSON.stringify({ recibo: codigo }) }).catch(() => {})
}

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(
    (async () => {
      const [janela] = await self.clients.matchAll({ type: 'window' })
      if (!janela) return self.clients.openWindow('./#/mapa?carta')
      janela.postMessage({ abrir: e.notification.data })
      return janela.focus()
    })(),
  )
})
