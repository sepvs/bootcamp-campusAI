// Toma capturas de la app compilada, en móvil (375) y escritorio (1280).
// Uso, desde personal/ y después de `npm run build`:
//   node .claude/scripts/capturas.mjs <carpeta de salida> <ventanas> [datos.json]
// <ventanas> es una lista separada por comas, por ejemplo inicio,medicinas
// datos.json es opcional: { "clave de localStorage": valor }
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'
import { promisify } from 'node:util'

const [out, routes, seedFile] = process.argv.slice(2)
const dist = resolve('dist')
const browser = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync)

if (!out || !routes) throw new Error('Faltan la carpeta de salida y las ventanas.')
if (!existsSync(join(dist, 'index.html'))) throw new Error('Primero ejecuta npm run build.')
if (!browser) throw new Error('No se encontró Chrome ni Edge.')

const seed = seedFile ? readFileSync(seedFile, 'utf8') : '{}'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }

// Chrome no abre ventanas de 375 px: la app se muestra dentro de un marco de ese ancho.
const frame = (route, width, height) => `<!doctype html><meta charset="utf-8"><body style="margin:0">
<script>
  localStorage.clear()
  for (const [key, value] of Object.entries(${seed})) localStorage.setItem(key, JSON.stringify(value))
  const view = document.createElement('iframe')
  view.style.cssText = 'border:0;display:block;width:${width}px;height:${height}px'
  view.src = '/index.html#/' + ${JSON.stringify(route)}
  document.body.append(view)
</script>`

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost')
  if (url.pathname === '/__captura') {
    const { route, width, height } = Object.fromEntries(url.searchParams)
    response.setHeader('content-type', 'text/html')
    return response.end(frame(route, Number(width), Number(height)))
  }
  const file = join(dist, url.pathname === '/' ? 'index.html' : url.pathname)
  if (!file.startsWith(dist) || !existsSync(file)) return response.writeHead(404).end()
  response.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream')
  response.end(readFileSync(file))
})

await new Promise((done) => server.listen(0, '127.0.0.1', done))
mkdirSync(out, { recursive: true })
const profile = mkdtempSync(join(tmpdir(), 'capturas-'))

try {
  for (const route of routes.split(',')) {
    for (const [width, height] of [[375, 1400], [1280, 1000]]) {
      const file = resolve(out, `${route}-${width}.png`)
      const url = `http://127.0.0.1:${server.address().port}/__captura?route=${route}&width=${width}&height=${height}`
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
  server.close()
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 })
}
