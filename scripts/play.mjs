// Only offer files from the packaged release. No dependencies, telemetry or remote hosts.
import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { extname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const root = fileURLToPath(new URL('../dist/', import.meta.url))
const host = '127.0.0.1'
const port = 4287
const url = `http://${host}:${port}/`
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
}
const files = new Map()
function collect(dir) {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) collect(path)
    else if (entry.isFile() && types[extname(path)]) {
      files.set('/' + path.split(sep).join('/'), readFileSync(join(root, path)))
    }
  }
}
collect('')
const server = createServer((req, res) => {
  const pathname = req.url.split('?')[0]
  const file = pathname === '/' ? '/index.html' : pathname
  if (req.headers.host !== host + ':' + port || !['GET', 'HEAD'].includes(req.method) || !files.has(file)) {
    res.writeHead(404).end()
    return
  }
  res.writeHead(200, {
    'Content-Type': types[extname(file)],
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(req.method === 'HEAD' ? undefined : files.get(file))
})
server.listen(port, host, () => {
  console.log('Vuon Bum!  ' + url + '  |  Ctrl+C de dung')
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    spawn('explorer.exe', [url], { windowsHide: true }).on('error', () => console.log(url))
  }
})
