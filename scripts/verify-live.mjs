import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { extname, join, relative, sep } from 'node:path'
import { strict as assert } from 'node:assert'

const base = new URL(process.argv[2] ?? 'https://petunin.pro/hector/')
if (!base.pathname.endsWith('/')) base.pathname += '/'
if (base.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(base.hostname)) {
  throw new Error('Для публикации нужен HTTPS')
}

const root = fileURLToPath(new URL('../dist/client/', import.meta.url))
const types = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'javascript',
  '.pdf': 'application/pdf',
  '.woff2': 'woff2',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.txt': 'text/plain',
}

function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

async function verify(file, route = file) {
  const page = new URL(route, base)
  const response = await fetch(page, { redirect: 'error', signal: AbortSignal.timeout(15000) })
  assert.equal(response.status, 200, page.pathname)
  const mime = response.headers.get('content-type') ?? ''
  const expected = types[extname(file)]
  if (expected) assert.ok(mime.includes(expected), page.pathname + ' — ' + mime)
  const actualHash = digest(new Uint8Array(await response.arrayBuffer()))
  const expectedHash = digest(await readFile(join(root, file)))
  assert.equal(actualHash, expectedHash, 'Отличается содержимое ' + page.pathname)
  console.log('OK', page.pathname, actualHash.slice(0, 12))
}

await verify('index.html', '')
const clients = (await readdir(root, { withFileTypes: true, recursive: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort()

for (const file of clients) await verify(file)
console.log('Проверено файлов', clients.length)
