import { readFileSync, writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'

const template = readFileSync('resources/tray.svg')
for (const scale of [1, 2]) {
  const icon = new Resvg(template, { fitTo: { mode: 'width', value: 18 * scale } })
  writeFileSync(`resources/pipTemplate${scale === 2 ? '@2x' : ''}.png`, icon.render().asPng())
}
