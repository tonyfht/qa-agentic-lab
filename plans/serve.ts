import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import path from 'node:path'
import { buildPlansSite, PLANS_PORT } from './build'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}

// `npm run plans`: regenerates the test plan manager from test-plans/ and serves it (QA-061).
const root = process.cwd()
const outDir = path.join(root, 'reports', 'planes')
buildPlansSite(root, outDir)

createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split(/[?#]/)[0])
  let file = path.normalize(path.join(outDir, urlPath))
  if (!file.startsWith(outDir)) {
    res.writeHead(403).end()
    return
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, 'index.html')
  if (!existsSync(file)) {
    res.writeHead(404).end('No encontrado')
    return
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
}).listen(PLANS_PORT, () => {
  console.log(`Gestor de planes de prueba en http://localhost:${PLANS_PORT}`)
})
