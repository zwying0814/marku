import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const [distArg, outArg] = process.argv.slice(2)

if (!distArg || !outArg) {
  console.error('usage: node scripts/stage-embed.mjs <dist> <out>')
  process.exit(1)
}

const dist = resolve(root, distArg)
const out = resolve(root, outArg)
const packageJson = JSON.parse(
  await readFile(join(root, 'packages/embed/package.json'), 'utf8'),
)
const version = packageJson.version

await mkdir(out, { recursive: true })
for (const entry of await readdir(out)) {
  if (entry === '.gitkeep') continue
  await rm(join(out, entry), { recursive: true, force: true })
}

await cp(dist, out, { recursive: true })
await cp(dist, join(out, version), { recursive: true })

const files = await readdir(dist)
await writeFile(
  join(out, 'version.json'),
  `${JSON.stringify({ version, files }, null, 2)}\n`,
)

console.log(`staged @marku/embed ${version} -> ${out}`)
