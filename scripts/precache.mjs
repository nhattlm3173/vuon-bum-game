import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

// Include lazy chunks, local fonts and public artwork in the same release.
const files = []
const digest = createHash('sha256')
async function visit(dir) {
  for (const entry of await readdir(join('dist', dir), { withFileTypes: true })) {
    const path = dir + entry.name
    if (entry.isDirectory()) await visit(path + '/')
    else if (path !== 'sw.js') {
      files.push('./' + path)
      digest.update(path).update(await readFile(join('dist', path)))
    }
  }
}
await visit('')
const worker = await readFile('scripts/worker.js', 'utf8')
const version = digest.update(worker).digest('hex').slice(0, 16)
await writeFile(
  'dist/sw.js',
  `const version = "${version}", files = ${JSON.stringify(files)}\n${worker}`,
)
console.log(`Offline cache ${version} · ${files.length} local assets`)
