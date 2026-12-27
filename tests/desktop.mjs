import assert from 'node:assert/strict'
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron } from 'playwright'

// Use a separate profile so local checks never modify your real desktop.
const profile = await mkdtemp(join(await realpath(tmpdir()), 'pip-test-'))
const failures = []
let instance

async function launch(hidden = false) {
  instance = await electron.launch({ args: ['.', '--user-data-dir=' + profile], timeout: 15000 })
  const page = await instance.firstWindow()
  page.setDefaultTimeout(5000)
  page.on('pageerror', error => failures.push('Pip ' + (error.stack || error.message)))
  // Keep test windows out of the way while Playwright drives their content.
  await instance.evaluate(({ app, BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].setOpacity(0)
    app.on('browser-window-created', (_event, win) => {
      win.setOpacity(0)
      win.setFocusable(false)
      win.setIgnoreMouseEvents(true)
    })
  })
  if (hidden) await page.waitForFunction(() => window.pip && document.readyState === 'complete')
  else await page.waitForSelector('.character', { state: 'attached' })
  assert.equal(await instance.evaluate(({ app }) => app.getPath('userData')), profile)
  return page
}

async function openSettings() {
  const opened = instance.waitForEvent('window', { timeout: 5000 })
  await instance.evaluate(({ Menu }) => {
    const pip = Menu.getApplicationMenu().items.find(item => item.label === 'Pip')
    pip.submenu.items.find(item => item.label.includes('Settings')).click()
  })
  const panel = await opened
  panel.setDefaultTimeout(5000)
  await panel.waitForSelector('.preview')
  return panel
}

async function companionFacts() {
  return instance.evaluate(({ BrowserWindow }) => {
    const win = BrowserWindow.getAllWindows().find(w => w.getTitle() === 'Pip')
    return {
      visible: win.isVisible(), focusable: win.isFocusable(), top: win.isAlwaysOnTop(),
      shadow: win.hasShadow(), bounds: win.getBounds(), focused: win.isFocused()
    }
  })
}

async function menuClick(label) {
  await instance.evaluate((_, label) => {
    const item = globalThis.pipMenu.items.find(item => item.label === label)
    if (!item) throw new Error('Menu item missing: ' + label)
    item.click()
  }, label)
}

async function checkDesktop() {
  const page = await launch()
  const initial = await companionFacts()
  assert.equal(initial.visible, true)
  assert.equal(initial.focusable, false)
  assert.equal(initial.focused, false)
  assert.equal(initial.top, true)
  assert.equal(initial.shadow, false)
  assert.equal(await page.evaluate(() => typeof window.require), 'undefined')
  assert.equal(await page.evaluate(() => typeof window.process), 'undefined')
  const actor = page.locator('.character')
  assert.equal(await actor.getAttribute('data-character'), 'gojo')
  console.log('✓ Default character and non-focusable, floating sandboxed window')

  // Observe native calls while still forwarding them. Capture the right-click
  // menu without opening a modal native menu on the developer's machine.
  await instance.evaluate(({ BrowserWindow, Menu, Tray }) => {
    const win = BrowserWindow.getAllWindows()[0]
    const ignore = win.setIgnoreMouseEvents.bind(win)
    win.setIgnoreMouseEvents = (value, options) => {
      globalThis.pipPassThrough = value
      return ignore(value, options)
    }
    Menu.prototype.popup = function () { globalThis.pipMenu = this }
    const attach = Tray.prototype.setContextMenu
    Tray.prototype.setContextMenu = function (menu) {
      globalThis.pipMenu = menu
      return attach.call(this, menu)
    }
  })
  const area = await actor.boundingBox()
  const x = Math.round(area.x + area.width / 2)
  const y = Math.round(area.y + area.height * .46)
  const passes = () => instance.evaluate(() => globalThis.pipPassThrough)
  await page.mouse.move(x, y)
  assert.equal(await passes(), false)
  await page.mouse.move(area.x + 2, area.y + 2)
  assert.equal(await passes(), true)
  await page.mouse.click(x, y)
  await page.waitForSelector('[data-pose="hello"]')
  await page.getByText('Hi, study buddy!').waitFor()
  await page.mouse.move(3, 3)
  assert.equal(await passes(), true)
  console.log('✓ Body accepts clicks, transparent corners pass them through, greeting appears')

  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 60, y - 55)
  await page.waitForSelector('[data-pose="lifted"]')
  await page.mouse.up()
  await page.waitForSelector('[data-pose="land"]')
  const moved = await companionFacts()
  assert.notDeepEqual(moved.bounds, initial.bounds)
  console.log('✓ Drag, move and land')

  const box = await actor.boundingBox()
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' })
  const opened = instance.waitForEvent('window', { timeout: 5000 })
  await menuClick('Pip Settings…')
  const panel = await opened
  panel.setDefaultTimeout(5000)
  panel.on('pageerror', error => failures.push('Settings ' + (error.stack || error.message)))
  await panel.waitForSelector('.preview')
  const button = name => panel.getByRole('button', { name, exact: true })
  const toggle = name => panel.getByRole('switch', { name })
  const slider = name => panel.getByRole('slider', { name })
  await button('Jelly').click()
  await button('Lilac').click()
  await slider('Size').press('End')
  await slider('Opacity').press('Home')
  await slider('Motion').press('Home')
  await toggle('Occasional comments').click()
  await page.waitForSelector('[data-theme="lilac"] .character[data-character="jelly"][data-still="true"]')
  const snapshot = () => page.evaluate(() => window.pip.read())
  const { preferences } = await snapshot()
  assert.deepEqual(preferences, {
    character: 'jelly', theme: 'lilac', size: 240, opacity: 30, motion: 0,
    comments: false, visible: true, sleeping: false,
    assistance: true, pauseMs: 2000, silent: false, includeWarnings: false,
    followErrors: true, errorMotion: 'walk', glideMs: 450,
    chatTheme: 'light', aiModel: 'qwen2.5-coder:3b'
  })
  assert.equal((await actor.boundingBox()).width, 240)
  assert.equal(await actor.evaluate(element => getComputedStyle(element).opacity), '0.3')
  assert.equal(await actor.evaluate(element => element.getAnimations({ subtree: true }).length), 0)
  console.log('✓ Right-click settings, themes, character, all sliders and comments')

  // Supply elapsed seconds in the test process without reading any user input.
  const idleFor = seconds => instance.evaluate(({ powerMonitor }, seconds) => {
    powerMonitor.getSystemIdleTime = () => seconds
    powerMonitor.emit('resume')
  }, seconds)
  await idleFor(181)
  await page.waitForSelector('[data-pose="doze"]')
  await idleFor(0)
  await page.waitForSelector('[data-pose="rest"]')
  console.log('✓ Automatic doze and return on activity')

  // Advance only the companion's clock, not the Mac's clock.
  await page.clock.install()
  await page.clock.fastForward(721_000)
  assert.equal(await page.locator('.speech').textContent(), '')
  await toggle('Occasional comments').click()
  await page.waitForFunction(async () => (await window.pip.read()).preferences.comments)
  await page.clock.fastForward(721_000)
  await page.locator('.speech span').waitFor()
  await page.clock.fastForward(4000)
  await page.locator('.speech span').waitFor({ state: 'detached' })
  await toggle('Occasional comments').click()
  console.log('✓ Optional local comments and bubble timeout')

  await button('Sleep').click()
  await page.waitForSelector('[data-pose="sleep"]')
  await menuClick('Wake Pip')
  await page.waitForSelector('[data-pose="rest"]')
  await menuClick('Put Pip to Sleep')
  await page.waitForSelector('[data-pose="sleep"]')
  await button('Wake up').click()
  await toggle('Show on desktop').click()
  assert.equal((await companionFacts()).visible, false)
  await actor.waitFor({ state: 'detached' })
  await menuClick('Show Pip')
  assert.equal((await companionFacts()).visible, true)
  await menuClick('Hide Pip')
  assert.equal((await companionFacts()).visible, false)
  await menuClick('Show Pip')
  const focused = () => instance.evaluate(({ BrowserWindow }) => BrowserWindow.getFocusedWindow()?.id)
  const focusedBefore = await focused()
  await button('Say hi').click()
  await page.waitForSelector('[data-pose="hello"]')
  await page.locator('.speech span').waitFor()
  // Playwright emulates document focus. Check the real native window instead.
  assert.equal((await companionFacts()).focused, false)
  assert.equal(await focused(), focusedBefore)
  console.log('✓ Menu actions, hidden state, sleep, wake and manual greetings')
  await Promise.all([panel.waitForEvent('close'), button('Done').click()])
  await instance.close()
  instance = undefined
  const saved = JSON.parse(await readFile(join(profile, 'preferences.json'), 'utf8'))
  assert.deepEqual(saved.preferences, preferences)
  assert.ok(saved.position)
  const second = await launch()
  const current = await second.evaluate(() => window.pip.read())
  assert.deepEqual(current.preferences, preferences)
  const { bounds } = await companionFacts()
  assert.equal(bounds.x + current.layout.left, saved.position.x)
  const height = await second.locator('.character').evaluate(el => el.offsetHeight)
  assert.equal(bounds.y + current.layout.top + height, saved.position.y)
  assert.deepEqual(failures, [])
  console.log('✓ Saved position and preferences survive restart')

  const options = await openSettings()
  await options.getByRole('button', { name: 'Sleep' }).click()
  await options.getByRole('switch', { name: 'Show on desktop' }).click()
  await second.locator('.character').waitFor({ state: 'detached' })
  await instance.close()
  instance = undefined
  const hidden = await launch(true)
  const savedHidden = await hidden.evaluate(() => window.pip.read())
  assert.equal(savedHidden.preferences.visible, false)
  assert.equal(savedHidden.preferences.sleeping, true)
  assert.equal((await companionFacts()).visible, false)
  const restore = await openSettings()
  await restore.getByRole('switch', { name: 'Show on desktop' }).click()
  await hidden.waitForSelector('[data-pose="sleep"]')
  await restore.getByRole('button', { name: 'Reset defaults' }).click()
  await hidden.waitForSelector('[data-character="gojo"]')
  const reset = await hidden.evaluate(() => window.pip.read())
  assert.equal(reset.preferences.size, 144)
  assert.equal(reset.preferences.sleeping, false)
  assert.equal((await companionFacts()).visible, true)
  assert.deepEqual(failures, [])
  console.log('✓ Relaunch hidden and asleep, restore and reset to defaults')
}

try {
  await checkDesktop()
} finally {
  await instance?.close()
  await rm(profile, { recursive: true, force: true })
}
