import { build } from 'esbuild'
import { mkdir, copyFile, writeFile, rm } from 'node:fs/promises'
import { dirname } from 'node:path'
const root = 'leafer/dist'
const common = { bundle: true, minify: true, target: 'es2020' }
await build({ ...common, entryPoints: ['leafer/web.ts'], outfile: root + '/web.js' })
import paths from './paths.json' with { type: 'json' }
for (const platform of ['wx', 'tt']) {
  const dir = root + '/' + platform
  await build({
    ...common,
    entryPoints: ['leafer/mini.ts'],
    outfile: dir + '/game.js',
    alias: { 'leafer-game': '@leafer-game/miniapp' },
    define: { miniAPI: platform },
  })
  // This directory is generated exclusively from paths.json. Drop retired assets on rebuild.
  await rm(dir + '/assets', { recursive: true, force: true })
  for (const path of Object.values(paths)) {
    await mkdir(dirname(dir + '/' + path), { recursive: true })
    await copyFile(path, dir + '/' + path)
  }
  // Keep the illustrated menus outside the mini-game main package.
  await writeFile(dir + '/assets/moon/game.js', '// Artwork only.\n')
  await writeFile(dir + '/game.json', JSON.stringify({
    deviceOrientation: 'portrait',
    subpackages: [{ name: 'moon', root: 'assets/moon/' }],
  }))
  await writeFile(
    dir + '/' + (platform === 'wx' ? 'project' : 'project.tt') + '.config.json',
    JSON.stringify({
      projectname: 'dashu',
      compileType: 'game',
      setting: { es6: true, minified: true },
    }),
  )
}
