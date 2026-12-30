import { build } from 'esbuild'
import sharp from 'sharp'
import skillData from '../generated/cbg-skills.js'
import { mkdir, readFile, writeFile, rm, readdir, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import paths from './paths.json' with { type: 'json' }

const root = 'leafer/dist'
const budget = 4_000_000
// Encode once for all targets. Keep source pixels and alpha coordinates aligned
// with the original atlas metadata, and never recompress a previous build.
const assets = {}
for (const [key, src] of Object.entries(paths)) {
  const input = await readFile(src)
  const packed = await sharp(input).webp({ quality: key === 'atlas' ? 82 : 70, alphaQuality: 85, effort: 4 }).toBuffer()
  const smaller = packed.length < input.length
  assets[key] = { path: smaller ? src.replace(/\.png$/, '.webp') : src, data: smaller ? packed : input }
}

async function bytes(dir) {
  let size = 0
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name)
    size += entry.isDirectory() ? await bytes(file) : (await stat(file)).size
  }
  return size
}

for (const platform of ['web', 'wx', 'tt']) {
  const web = platform === 'web'
  const dir = web ? root : root + '/' + platform
  const manifest = {}
  await rm(dir + '/assets', { recursive: true, force: true })
  for (const [key, { path, data }] of Object.entries(assets)) {
    await mkdir(dirname(dir + '/' + path), { recursive: true })
    await writeFile(dir + '/' + path, data)
    manifest[key] = web ? root + '/' + path : path
  }
  await build({
    bundle: true, minify: true, target: 'es2020',
    entryPoints: [web ? 'leafer/web.ts' : 'leafer/mini.ts'],
    outfile: dir + (web ? '/web.js' : '/game.js'),
    alias: web ? {} : { 'leafer-game': '@leafer-game/miniapp' },
    define: web ? {} : { miniAPI: platform },
    plugins: [{
      name: 'packed-assets',
      setup(builder) {
        // Skill names and rule metadata are shared. The legacy HTML alone uses descriptions.
        builder.onLoad({ filter: /[/\\]generated[/\\]cbg-skills\.js$/ }, () => ({
          loader: 'json',
          contents: JSON.stringify({
            ...skillData,
            iconAtlas: { ...skillData.iconAtlas, url: manifest.atlas },
            skills: skillData.skills.map(({ description, ...skill }) => skill),
          }),
        }))
        builder.onLoad({ filter: /[/\\]paths\.json$/ }, () => ({
          contents: JSON.stringify(manifest), loader: 'json',
        }))
      },
    }],
  })
  if (!web) {
    await writeFile(dir + '/game.json', JSON.stringify({ deviceOrientation: 'portrait' }))
    await writeFile(
      dir + '/' + (platform === 'wx' ? 'project' : 'project.tt') + '.config.json',
      JSON.stringify({
        projectname: 'dashu', compileType: 'game', setting: { es6: true, minified: true },
      }),
    )
  }
  const size = web ? await bytes(dir + '/assets') + (await stat(dir + '/web.js')).size + (await stat('leafer.html')).size + (await stat('assets/favicon.svg')).size : await bytes(dir)
  console.log(platform, size, '/', budget, 'bytes')
  if (size > budget) process.exitCode = 1
}
