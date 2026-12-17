// Construit Encre sans écran (`out/serveur`) : le `main` d'Electron, avec
// `electron`, `fenetres` et `updates` remplacés par leurs versions serveur.
// L'interface vient du build habituel (`out/renderer`).
import { build } from 'esbuild'
import { builtinModules } from 'module'
import { readFileSync, writeFileSync } from 'fs'
import { dirname, join, resolve } from 'path'

const racine = resolve(dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..')
const serveur = join(racine, 'src/serveur')
const paquet = JSON.parse(readFileSync(join(racine, 'package.json'), 'utf-8'))
const version = paquet.version

const remplacer = {
  name: 'sans-electron',
  setup(b) {
    b.onResolve({ filter: /^electron$/ }, () => ({ path: join(serveur, 'electron.ts') }))
    b.onResolve({ filter: /^\.\/(fenetres|updates)$/ }, (a) =>
      a.importer.includes(`${join('src', 'main')}`) ? { path: join(serveur, `${a.path.slice(2)}.ts`) } : undefined
    )
    b.onResolve({ filter: /^@shared\// }, (a) => ({ path: join(racine, 'src/shared', a.path.slice(8) + '.ts') }))
  }
}

await build({
  entryPoints: [join(serveur, 'index.ts')],
  outfile: join(racine, 'out/serveur/index.js'),
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  packages: 'external',
  plugins: [remplacer],
  define: { __VERSION__: JSON.stringify(version) },
  logLevel: 'warning'
})

await build({
  entryPoints: [join(serveur, 'api-web.ts')],
  outfile: join(racine, 'out/serveur/web/api-web.js'),
  bundle: true,
  platform: 'browser',
  target: 'es2020',
  format: 'iife',
  logLevel: 'warning'
})

// Le paquet du téléphone n'installe que ce que le bundle charge vraiment
// (ni Electron, ni React : déjà dans le bundle de l'interface).
const charges = [...readFileSync(join(racine, 'out/serveur/index.js'), 'utf-8').matchAll(/require\("([^"]+)"\)/g)]
  .map((m) => m[1])
  .filter((n) => !builtinModules.includes(n) && !n.startsWith('node:'))
const dependencies = {}
for (const n of new Set(charges)) {
  const v = paquet.dependencies?.[n]
  if (!v) throw new Error(`${n} est chargé par le serveur mais absent des dependencies du package.json`)
  dependencies[n] = v
}
writeFileSync(
  join(racine, 'out/serveur/package.json'),
  JSON.stringify({ name: 'encre-telephone', version, private: true, main: 'out/serveur/index.js', scripts: { start: 'node out/serveur/index.js' }, dependencies }, null, 2) + '\n'
)

console.log('out/serveur prêt')
