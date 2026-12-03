// QA-067: sets up and starts the demo in one command, on any computer with Node 24 and Git.
// `npm run demo` → installs what is missing, builds the store and starts the store (3400) and the test plan manager
// (3430). Only Node built-ins: it runs before the dependencies are installed.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = new Set(process.argv.slice(2))
const STORE = 3400
const PLANS = 3430
const isWindows = process.platform === 'win32'

const step = (text) => console.log(`\n▶ ${text}`)
const fail = (text) => {
  console.error(`\n✖ ${text}`)
  process.exit(1)
}

function run(command) {
  // Literal commands of this script, never user input: a shell is needed for npm/npx on Windows.
  const { status } = spawnSync(command, { cwd: root, stdio: 'inherit', shell: true }) // nosemgrep: javascript.lang.security.audit.spawn-shell-true.spawn-shell-true -- comando literal
  if (status !== 0) fail(`Ha fallado: ${command}`)
}

function portInUse(port) {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1')
    socket.once('connect', () => (socket.destroy(), resolve(true)))
    socket.once('error', () => resolve(false))
  })
}

async function waitFor(url, seconds) {
  for (let i = 0; i < seconds; i++) {
    try {
      if ((await fetch(url)).ok) return true
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  return false
}

const newer = (a, b) => existsSync(a) && (!existsSync(b) || statSync(a).mtimeMs > statSync(b).mtimeMs)

// 1. Node 24: the project refuses other versions (engine-strict).
const major = Number(process.versions.node.split('.')[0])
if (major < 24) fail(`Hace falta Node.js 24 o superior y tienes ${process.versions.node}. Descárgalo en https://nodejs.org y vuelve a ejecutar npm run demo.`)

// 2. Dependencies, only when missing or when the lockfile changed.
if (newer(path.join(root, 'package-lock.json'), path.join(root, 'node_modules', '.package-lock.json'))) {
  step('Instalando dependencias (npm ci), solo la primera vez')
  run('npm ci')
} else step('Dependencias ya instaladas')

// 3. Chromium for Playwright: the agent's live exploration and the tests use it.
if (!args.has('--sin-navegador-de-pruebas')) {
  step('Preparando Chromium para Playwright (la primera vez descarga unos 150 MB)')
  run('npx playwright install chromium')
}

// 4. The store, built for production: faster and the same as in the pipeline.
if (!args.has('--sin-build') || !existsSync(path.join(root, '.next', 'BUILD_ID'))) {
  step('Construyendo la tienda (next build)')
  run('npm run build')
}

// 5. Start the store and the test plan manager.
for (const [port, what] of [
  [STORE, 'la tienda'],
  [PLANS, 'el gestor de planes'],
]) {
  if (await portInUse(port)) fail(`El puerto ${port} (${what}) está ocupado. Cierra lo que lo use y repite npm run demo.`)
}
step('Arrancando la tienda y el gestor de planes')
const children = [
  spawn(`npx next start -p ${STORE}`, { cwd: root, stdio: 'inherit', shell: true }), // nosemgrep: javascript.lang.security.audit.spawn-shell-true.spawn-shell-true -- comando literal
  spawn('npx tsx plans/serve.ts', { cwd: root, stdio: 'inherit', shell: true }), // nosemgrep: javascript.lang.security.audit.spawn-shell-true.spawn-shell-true -- comando literal
]
// Stops the store and the manager with their whole process tree (npx → node), whatever ends the demo: Ctrl+C,
// closing the terminal window (SIGHUP on Windows), a failed start or a child that dies on its own.
let stopped = false
const killChildren = () => {
  if (stopped) return
  stopped = true
  for (const c of children) {
    if (c.exitCode !== null || !c.pid) continue
    if (isWindows) spawnSync('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' })
    else c.kill('SIGTERM')
  }
}
const stop = (code = 0) => {
  killChildren()
  process.exit(code)
}
process.on('exit', killChildren)
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(signal, () => stop(0))
for (const [c, what] of [
  [children[0], 'La tienda'],
  [children[1], 'El gestor de planes'],
]) {
  c.on('exit', (code) => {
    if (stopped) return
    console.error(`\n✖ ${what} se ha parado (código ${code}). Se para todo; repite npm run demo.`)
    stop(1)
  })
}

const [storeUp, plansUp] = await Promise.all([waitFor(`http://localhost:${STORE}/api/health`, 90), waitFor(`http://localhost:${PLANS}/`, 60)])
if (!storeUp || !plansUp) {
  console.error(`\n✖ No ha arrancado ${!storeUp ? 'la tienda' : 'el gestor de planes'}. Mira los mensajes de arriba.`)
  stop(1)
}

console.log(`
✔ Entorno de demo listo

  Gestor de planes de prueba  http://localhost:${PLANS}
  La Tienda en Casa           http://localhost:${STORE}   (cliente@ejemplo.test / Casa2026)
  Guion de la demo            docs/demo-planes.md

  Ctrl+C para pararlo todo.
`)
if (!args.has('--sin-abrir')) {
  const url = `http://localhost:${PLANS}`
  // Literal URL; opens the default browser.
  if (isWindows) spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', detached: true }).unref()
  else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore', detached: true }).unref()
}
