import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'

const root = 'dist'
const paths = []
async function collect(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) await collect(path)
    else if (entry.name !== 'sw.js') paths.push(relative(root, path).split(sep).join('/'))
  }
}
await collect(root)
const hash = createHash('sha256')
for (const path of paths.sort()) hash.update(path).update(await readFile(join(root, path)))
const version = hash.digest('hex').slice(0, 16)

await writeFile(join(root, 'sw.js'), `
const scope = self.registration.scope
const prefix = 'wondertune:' + scope + ':'
const name = prefix + '${version}'
const files = ${JSON.stringify(paths)}.map(path => new URL(path, scope).href)
self.addEventListener('install', event => {
  event.waitUntil(caches.open(name).then(cache => cache.addAll(files)))
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== name) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const url = request.mode === 'navigate' ? new URL('index.html', scope).href : request.url
  if (!files.includes(url)) return
  event.respondWith(caches.open(name).then(async cache => (await cache.match(url)) || fetch(request)))
})
`)
