// Toma capturas de CampusIA en móvil (375) y escritorio (1280).
// Levanta la app de la carpeta actual con una base en memoria y los datos demo, sin tocar data/.
// Uso, desde la raíz del proyecto o del worktree:
//   node <ruta>/capturas.mjs <carpeta de salida> <ventanas> [rol] [datos.json]
// <ventanas> es una lista separada por comas de rutas del hash sin "#/", por ejemplo inicio,curso/1,mi-aprendizaje
// [rol] es anonimo (por defecto), student, instructor o admin
// datos.json es opcional y prepara datos por la API antes de capturar:
//   [{ "rol": "student", "method": "POST", "url": "/api/...", "body": {} }]
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const [out, routes, role = 'anonimo', seedFile] = process.argv.slice(2)
const browser = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync)

if (!out || !routes) throw new Error('Faltan la carpeta de salida y las ventanas.')
if (!existsSync(resolve('src/app.js'))) throw new Error('Ejecuta el script desde la raíz del proyecto.')
if (!browser) throw new Error('No se encontró Chrome ni Edge.')

const load = (path) => import(pathToFileURL(resolve(path)))
const { createApp } = await load('src/app.js')
const { loadConfig } = await load('src/config.js')
const { createLogger } = await load('src/core/logger.js')
const { openDatabase } = await load('src/database/connection.js')
const { migrate } = await load('src/database/migrator.js')
const { DEMO_USERS, seedDemoData } = await load('src/database/seed/index.js')

if (role !== 'anonimo' && !DEMO_USERS[role]) throw new Error(`Rol desconocido: ${role}`)

const db = openDatabase(':memory:')
migrate(db)
seedDemoData(db)
const logger = createLogger('silent')
const app = createApp({ db, config: loadConfig({}), logger })
const credentials = (name) => {
  const { email, password } = DEMO_USERS[name]
  return { email, password }
}

// Página intermedia: inicia la sesión pedida y muestra la app en un marco del ancho exacto,
// porque Chrome no abre ventanas de 375 px.
const frame = (route, width, height) => `<!doctype html><meta charset="utf-8"><body style="margin:0">
<script type="module">
  const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  await post('/api/auth/logout', {})
  const login = ${JSON.stringify(role === 'anonimo' ? null : credentials(role))}
  if (login) await post('/api/auth/login', login)
  const view = document.createElement('iframe')
  view.style.cssText = 'border:0;display:block;width:${width}px;height:${height}px'
  view.src = '/index.html#/' + ${JSON.stringify(route === 'inicio' ? '' : route).replaceAll('<', '\\u003c')}
  document.body.append(view)
</script>`

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost')
  if (url.pathname !== '/__captura') return app.handle(request, response)
  const { route, width, height } = Object.fromEntries(url.searchParams)
  response.setHeader('content-type', 'text/html; charset=utf-8')
  response.end(frame(route, Number(width), Number(height)))
})

await new Promise((done) => server.listen(0, '127.0.0.1', done))
const base = `http://127.0.0.1:${server.address().port}`
const profile = mkdtempSync(join(tmpdir(), 'capturas-'))

async function call(method, url, body, cookie = '') {
  const response = await fetch(base + url, {
    method,
    headers: { 'content-type': 'application/json', cookie },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  })
  if (!response.ok) throw new Error(`${method} ${url} respondió ${response.status}: ${await response.text()}`)
  return response
}

try {
  for (const step of seedFile ? JSON.parse(readFileSync(seedFile, 'utf8')) : []) {
    let cookie = ''
    if (step.rol) {
      const login = await call('POST', '/api/auth/login', credentials(step.rol))
      cookie = login.headers.get('set-cookie').split(';')[0]
    }
    await call(step.method, step.url, step.body, cookie)
  }

  mkdirSync(out, { recursive: true })
  for (const route of routes.split(',')) {
    for (const [width, height] of [[375, 1400], [1280, 1000]]) {
      const file = resolve(out, `${route.replace(/[^\w-]+/g, '_')}-${role}-${width}.png`)
      const url = `${base}/__captura?route=${encodeURIComponent(route)}&width=${width}&height=${height}`
      await promisify(execFile)(
        browser,
        [
          '--headless=new',
          '--disable-gpu',
          '--hide-scrollbars',
          `--user-data-dir=${profile}`,
          `--window-size=${Math.max(width, 500)},${height}`,
          '--virtual-time-budget=4000',
          `--screenshot=${file}`,
          url,
        ],
        { timeout: 60000 },
      )
      console.log(file)
    }
  }
} finally {
  server.closeAllConnections()
  server.close()
  db.close()
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
}
