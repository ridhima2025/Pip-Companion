import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { flipFuses, FuseVersion, FuseV1Options as Fuse } from '@electron/fuses'
import { packager } from '@electron/packager'
import { Resvg } from '@resvg/resvg-js'

if (process.platform !== 'darwin') throw new Error('Build Pip.app on a Mac.')

const temp = await mkdtemp(join(tmpdir(), 'pip-package-'))

async function makeIcon() {
  const set = join(temp, 'pip.iconset')
  const icon = join(temp, 'pip.icns')
  await mkdir(set)
  const svg = (await readFile('src/renderer/art/pip.svg', 'utf8'))
    .replace('0 0 128 128', '-13 -13 154 154')
  for (const size of [16, 32, 128, 256, 512]) {
    for (const scale of [1, 2]) {
      const png = new Resvg(svg, { fitTo: { mode: 'width', value: size * scale } }).render()
      const suffix = scale === 2 ? '@2x' : ''
      await writeFile(join(set, `icon_${size}x${size}${suffix}.png`), png.asPng())
    }
  }
  execFileSync('iconutil', ['-c', 'icns', '-o', icon, set])
  return icon
}

try {
  // Stage a small allowlist so the repository and references never enter the app.
  const dir = join(temp, 'app')
  await mkdir(join(dir, 'resources'), { recursive: true })
  await cp('out', join(dir, 'out'), { recursive: true })
  for (const icon of ['pipTemplate.png', 'pipTemplate@2x.png']) {
    await cp(join('resources', icon), join(dir, 'resources', icon))
  }
  const { name, productName, type, version, main, devDependencies } =
    JSON.parse(await readFile('package.json', 'utf8'))
  await writeFile(join(dir, 'package.json'), JSON.stringify({ name, productName, version, type, main }))

  const [folder] = await packager({
    dir, out: join(temp, 'bundle'), name: productName, quiet: true,
    electronVersion: devDependencies.electron, platform: 'darwin', arch: process.arch,
    appBundleId: 'dev.pip.companion', icon: await makeIcon(),
    asar: true, prune: false,
    extendInfo: {
      LSUIElement: true,
      NSAppTransportSecurity: { NSAllowsArbitraryLoads: false }
    }
  })
  const app = join(folder, 'Pip.app')
  const info = join(app, 'Contents', 'Info.plist')
  // Remove generic permission prompts inherited from the stock Electron app.
  for (const key of ['AudioCapture', 'BluetoothAlways', 'BluetoothPeripheral', 'Camera', 'Microphone']) {
    execFileSync('plutil', ['-remove', `NS${key}UsageDescription`, info])
  }
  await flipFuses(app, {
    version: FuseVersion.V1,
    [Fuse.RunAsNode]: false,
    [Fuse.EnableNodeOptionsEnvironmentVariable]: false,
    [Fuse.EnableNodeCliInspectArguments]: false,
    [Fuse.EnableEmbeddedAsarIntegrityValidation]: true,
    [Fuse.OnlyLoadAppFromAsar]: true,
    [Fuse.GrantFileProtocolExtraPrivileges]: false
  })
  // Ad hoc signing is for local use. It needs no Apple developer credentials.
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', '--timestamp=none', app])
  execFileSync('codesign', ['--verify', '--deep', '--strict', app])
  // Sign in a temporary folder first. A synced Desktop can add Finder
  // attributes to new app bundles, which would prevent signing them there.
  const output = join('release', basename(folder))
  await mkdir(output, { recursive: true })
  const archive = join('release', `Pip-mac-${process.arch}.zip`)
  execFileSync('ditto', ['-c', '-k', '--norsrc', '--keepParent', app, archive])
  const extracted = join(temp, 'check')
  execFileSync('ditto', ['-x', '-k', archive, extracted])
  execFileSync('codesign', ['--verify', '--deep', '--strict', join(extracted, 'Pip.app')])
  for (const file of ['LICENSE', 'LICENSES.chromium.html', 'version']) {
    await cp(join(folder, file), join(output, file))
  }
  const destination = join(output, 'Pip.app')
  await rm(destination, { force: true, recursive: true })
  await rename(app, destination)
  execFileSync('codesign', ['--verify', '--deep', destination])
  console.log('Built and checked', destination, 'and', archive)
} finally {
  await rm(temp, { recursive: true, force: true })
}
