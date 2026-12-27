import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { build } from 'esbuild'
import { Resvg } from '@resvg/resvg-js'

await build({
  entryPoints: ['extension/src/extension.ts'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node20',
  external: ['vscode'],
  outfile: 'extension/dist/extension.cjs'
})

const icon = new Resvg(await readFile('src/renderer/art/pip.svg'), {
  fitTo: { mode: 'width', value: 256 }
})
await writeFile('extension/dist/icon.png', icon.render().asPng())

if (process.argv.includes('--package')) {
  await mkdir('release', { recursive: true })
  const { version } = JSON.parse(await readFile('extension/package.json', 'utf8'))
  execFileSync(process.execPath, [
    resolve('node_modules/@vscode/vsce/vsce'), 'package', '--no-dependencies',
    '--allow-missing-repository', '--skip-license', '--out', resolve(`release/pip-live-${version}.vsix`)
  ], { cwd: 'extension', stdio: 'inherit' })
}
