/**
 * Abre o app com um comando só: confere o Node, instala o que falta e abre o
 * navegador. É o que os arquivos `iniciar-*` e `npm start` rodam.
 */
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { get } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// O navegador guarda a casa por endereço. A porta não muda sozinha, ou o desenho
// pareceria ter sumido.
const ENDERECO = 'http://localhost:5173/'
const NODE_MINIMO = [22, 22]

const pasta = join(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(pasta)

const parar = (...linhas) => {
  console.error('\n' + linhas.join('\n') + '\n')
  process.exit(1)
}

const [maior, menor] = process.versions.node.split('.').map(Number)
if (maior < NODE_MINIMO[0] || (maior === NODE_MINIMO[0] && menor < NODE_MINIMO[1])) {
  parar(`O Node.js deste computador é antigo (${process.versions.node}).`, `Instale a versão LTS em https://nodejs.org e abra este arquivo de novo.`)
}

const pagina = await lerPagina(ENDERECO)
if (pagina?.includes('<title>Mapa da Casa</title>')) {
  console.log(`\nO mapa já está aberto em ${ENDERECO}\n`)
  abrirNoNavegador(ENDERECO)
} else if (pagina !== null) {
  parar(`Outro programa está usando ${ENDERECO}`, 'Feche esse programa e abra este arquivo de novo.')
} else {
  instalar()
  ligar()
}

/** O que responde nesse endereço; `null` se não houver nada lá. */
function lerPagina(url) {
  return new Promise((pronto) => {
    const pedido = get(url, { agent: false }, (r) => {
      let texto = ''
      r.setEncoding('utf8').on('data', (parte) => (texto += parte)).on('end', () => pronto(texto))
    })
    // Demorar é sinal de que há algo lá; só a recusa diz que o lugar está livre.
    pedido.setTimeout(5000, () => { pronto(''); pedido.destroy() })
    pedido.on('error', () => pronto(null))
  })
}

/** Só na primeira vez, e quando a lista de dependências mudar. */
function instalar() {
  const marca = join('node_modules', '.instalado')
  const lista = createHash('sha256').update(readFileSync('package-lock.json')).digest('hex')
  if (existsSync(marca) && readFileSync(marca, 'utf8') === lista) return
  console.log('\nPreparando o app. Só na primeira vez, e pode levar alguns minutos...\n')
  // No Windows o npm é um .cmd, que só abre pelo shell.
  const { status } = spawnSync('npm ci --no-update-notifier --no-audit --no-fund --loglevel=error', { shell: true, stdio: 'inherit' })
  if (status !== 0) parar('Não deu para baixar o que o app precisa.', 'Confira a internet e abra este arquivo de novo.')
  writeFileSync(marca, lista)
}

function ligar() {
  console.log(`\nMapa da Casa: ${ENDERECO}`)
  if (!existsSync('.env.local')) console.log('Sem o Supabase, a casa fica só neste navegador. Para ligar as contas, veja o SUPABASE.md.')
  console.log('Deixe esta janela aberta enquanto usa. Para parar, feche a janela.\n')
  const app = spawn(process.execPath, [join('node_modules', 'vite', 'bin', 'vite.js'), '--port', '5173', '--strictPort', '--open'], { stdio: 'inherit' })
  process.on('SIGINT', () => {})
  process.on('SIGTERM', () => app.kill())
  app.on('exit', (codigo) => process.exit(codigo === 1 ? 1 : 0))
}

function abrirNoNavegador(url) {
  const [programa, ...resto] = { win32: ['cmd', '/c', 'start', '', url], darwin: ['open', url] }[process.platform] ?? ['xdg-open', url]
  spawn(programa, resto, { stdio: 'ignore', detached: true }).on('error', () => {}).unref()
}
