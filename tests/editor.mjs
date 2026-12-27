import assert from 'node:assert/strict'
import { createConnection } from 'node:net'
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron } from 'playwright'

const profile = await mkdtemp(join(await realpath('/tmp'), 'pip-ed-'))
const failures = []
let instance
let socket

function frame(message) {
  return JSON.stringify(message) + '\n'
}

async function connectEditor(editorDir) {
  let session
  for (let i = 0; i < 40; i++) {
    try {
      session = JSON.parse(await readFile(join(editorDir, 'session.json'), 'utf8'))
      break
    } catch {
      await new Promise(r => setTimeout(r, 100))
    }
  }
  assert.ok(session?.id && session?.token, 'Expected editor session manifest')
  const endpoint = process.platform === 'win32'
    ? `\\\\.\\pipe\\pip-${session.id}`
    : join(editorDir, session.id)

  const received = []
  const client = createConnection(endpoint)
  let buffer = ''
  client.on('data', chunk => {
    buffer += chunk.toString('utf8')
    let idx
    while ((idx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, idx).trim()
      buffer = buffer.slice(idx + 1)
      if (line) received.push(JSON.parse(line))
    }
  })

  await new Promise((resolve, reject) => {
    client.once('connect', resolve)
    client.once('error', reject)
  })
  client.write(frame({ type: 'hello', version: 1, editor: 'VS Code', token: session.token }))

  for (let i = 0; i < 30 && !received.some(m => m.type === 'options'); i++) {
    await new Promise(r => setTimeout(r, 50))
  }
  assert.ok(received.some(m => m.type === 'options'), 'Expected initial options from Pip')
  return { client, received }
}

async function checkWalk(page, foot, arm) {
  await page.waitForSelector('.character[data-pose="walk"]')
  assert.equal(await page.locator('.error-pointer').count(), 0)
  const moving = await page.evaluate(() => window.pip.read())
  assert.equal(moving.approach.phase, 'moving')
  for (const part of [foot, arm]) {
    const timing = await page.locator(part).evaluateAll(elements => elements.map(element => {
      const animation = element.getAnimations()[0]
      const { delay, duration } = animation.effect.getTiming()
      return { delay, duration }
    }))
    assert.equal(timing.length, 2)
    assert.equal(timing[0].duration, timing[1].duration)
    assert.equal(Math.abs(timing[0].delay - timing[1].delay), timing[0].duration / 2)
  }
}

async function checkPoint(page, line, direction) {
  await page.getByText('Line ' + line, { exact: true }).waitFor()
  await page.waitForSelector('.character[data-pose="point"] .reach')
  assert.equal((await page.evaluate(() => window.pip.read())).approach.phase, 'arrived')
  assert.equal(await page.locator('.character').getAttribute('data-direction'), direction)
  assert.equal(await page.locator('.error-pointer').textContent(), 'Line ' + line)
  await page.locator('.reach').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)))
  const label = await page.locator('.error-pointer').boundingBox()
  const hand = await page.locator('.reach').boundingBox()
  const gap = direction === 'left' ? hand.x - label.x - label.width : label.x - hand.x - hand.width
  assert.ok(gap >= 0 && gap <= 10, 'Line number should clear the tip of the hand')
  assert.ok(label.y <= hand.y + hand.height && label.y + label.height >= hand.y)
  assert.ok(label.x >= 0 && label.x + label.width <= await page.evaluate(() => innerWidth))
}

try {
  instance = await electron.launch({ args: ['.', '--user-data-dir=' + profile], timeout: 15000 })
  const page = await instance.firstWindow()
  page.setDefaultTimeout(5000)
  page.on('pageerror', error => failures.push('Pip ' + (error.stack || error.message)))
  await instance.evaluate(({ app, BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].setOpacity(0)
    app.on('browser-window-created', (_event, win) => {
      win.setOpacity(0)
      win.setFocusable(false)
      win.setIgnoreMouseEvents(true)
    })
  })
  // Exercise the real offline path without depending on an installed model.
  await instance.evaluate(({ powerMonitor, systemPreferences }) => {
    globalThis.fetch = async () => new Response(null, { status: 503 })
    powerMonitor.getSystemIdleTime = () => 0
    systemPreferences.getAnimationSettings = () => ({ prefersReducedMotion: false })
    powerMonitor.emit('resume')
  })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.waitForSelector('.character', { state: 'attached' })

  const link = await connectEditor(join(profile, 'editor'))
  socket = link.client
  const hintId = '0123456789abcdef0123456789abcdef'

  socket.write(frame({ type: 'focus', file: { name: 'main.py', language: 'python' } }))
  socket.write(frame({
    type: 'hint',
    hint: { id: hintId, line: 4, severity: 'error', rule: 'colon' }
  }))

  await checkWalk(page, '.step-leg', '.swing-arm')
  await checkPoint(page, 4, 'left')
  console.log('✓ Gojo takes opposite steps, then reaches toward the line number')
  await page.locator('.hint-card').waitFor()
  await page.getByText('main.py · Python · Line 4').waitFor()
  await page.getByText('Missing a colon (:) on this header.').waitFor()
  console.log('✓ Editor hint card renders with file, language, and line')

  await page.getByRole('button', { name: 'Explain' }).click()
  await page.locator('.hint-explain').waitFor()
  await page.getByRole('button', { name: 'Go to line' }).click()
  for (let i = 0; i < 20 && !link.received.some(m => m.type === 'navigate' && m.id === hintId); i++) {
    await new Promise(r => setTimeout(r, 50))
  }
  assert.ok(link.received.some(m => m.type === 'navigate' && m.id === hintId), 'Expected navigate message')
  console.log('✓ Explain expands details and Go to line notifies editor')

  await page.evaluate(() => window.pip.sayHello())
  await page.getByRole('button', { name: 'Ignore', exact: true }).click()
  await page.locator('.hint-card').waitFor({ state: 'detached' })
  assert.equal(await page.locator('.character').getAttribute('data-pose'), 'rest')
  assert.equal(await page.locator('.error-pointer').count(), 0)
  for (let i = 0; i < 20 && !link.received.some(m => m.type === 'dismiss' && m.id === hintId); i++) {
    await new Promise(r => setTimeout(r, 50))
  }
  assert.ok(link.received.some(m => m.type === 'dismiss' && m.id === hintId), 'Expected dismiss message')
  console.log('✓ Ignore dismisses hint and notifies editor')

  socket.write(frame({ type: 'hint', hint: { id: hintId, line: 4, severity: 'error', rule: 'colon' } }))
  await page.locator('.hint-card').waitFor()
  socket.write(frame({ type: 'fixed' }))
  await page.getByText('Fixed! Nice catch.').waitFor()
  await page.waitForSelector('.character[data-pose="rest"]')
  assert.equal((await page.evaluate(() => window.pip.read())).approach, null)
  console.log('✓ Fixed diagnostic clears the gesture and Pip acknowledges it')

  const opened = instance.waitForEvent('window')
  await instance.evaluate(({ Menu }) => Menu.getApplicationMenu().items[0].submenu.items[0].click())
  const settings = await opened
  await settings.waitForSelector('.preview')
  const change = values => settings.evaluate(values => window.pip.change(values), values)
  await change({ character: 'jelly', size: 240, glideMs: 720 })
  await page.waitForSelector('.character[data-character="jelly"]')
  await page.evaluate(() => {
    window.pip.drag('start', { x: 1000, y: 300 })
    window.pip.drag('end', { x: -2000, y: 300 })
  })
  const hint = (line, letter) => socket.write(frame({
    type: 'hint', hint: { id: letter.repeat(32), line, severity: 'error', rule: 'colon' }
  }))
  hint(7, 'b')
  await checkWalk(page, '.jelly-foot', '.jelly-arm')
  await checkPoint(page, 7, 'right')
  hint(10000000, 'c')
  await checkPoint(page, 10000000, 'right')
  assert.equal(await settings.locator('.preview [data-pose="point"]').count(), 0)
  await page.getByRole('button', { name: 'Ask Pip' }).click()
  await page.waitForSelector('.chat-card')
  await page.waitForSelector('.character[data-pose="rest"]')
  await page.getByRole('button', { name: 'Close chat' }).click()
  await page.waitForSelector('.character[data-pose="walk"]')
  socket.write(frame({ type: 'fixed' }))
  await page.waitForSelector('.character[data-pose="rest"]')
  await page.waitForTimeout(800)
  assert.equal(await page.locator('.character').getAttribute('data-pose'), 'rest')
  console.log('✓ Jelly points right, handles long labels, retargets and cancels a walk')

  await change({ motion: 0, size: 80 })
  await page.waitForSelector('.character[data-still="true"]')
  hint(1, 'd')
  await checkPoint(page, 1, 'right')
  assert.equal(await page.locator('.character').evaluate(el => el.getAnimations({ subtree: true }).length), 0)
  await change({ errorMotion: 'stay', motion: 50 })
  await page.waitForSelector('.character[data-pose="rest"]')
  assert.equal((await page.evaluate(() => window.pip.read())).approach, null)
  await change({ errorMotion: 'glide' })
  await page.waitForFunction(async () => (await window.pip.read()).preferences.errorMotion === 'glide')
  assert.equal(await page.locator('.character').getAttribute('data-pose'), 'rest')
  assert.equal(await page.locator('.error-pointer').count(), 0)
  socket.write(frame({ type: 'context', code: 'if ready\n    print(1)' }))
  await page.getByRole('button', { name: 'Ask Pip' }).click()
  await page.locator('.chat-card').waitFor()
  socket.write(frame({ type: 'away' }))
  await page.getByRole('button', { name: 'Explain error' }).click()
  await page.getByText('if ready:', { exact: true }).waitFor()
  socket.write(frame({ type: 'focus', file: { name: 'other.py', language: 'python' } }))
  await page.getByRole('button', { name: 'Check code' }).waitFor()
  await page.getByRole('button', { name: 'Clear chat' }).click()
  await page.getByRole('button', { name: 'Close chat' }).click()
  console.log('✓ Focusing the chat retains the hint until the editor changes files')
  await change({ errorMotion: 'walk', size: 144 })
  await settings.close()
  console.log('✓ Motion off keeps the pose still, Stay and Glide keep their own behavior')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await instance.evaluate(({ systemPreferences }) => {
    systemPreferences.getAnimationSettings = () => ({ prefersReducedMotion: true })
  })
  hint(9, 'e')
  await checkPoint(page, 9, 'right')
  assert.equal(await page.locator('.character').evaluate(el => el.getAnimations({ subtree: true }).length), 0)
  socket.write(frame({ type: 'clear' }))
  await page.waitForSelector('.character[data-pose="rest"]')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await instance.evaluate(({ systemPreferences }) => {
    systemPreferences.getAnimationSettings = () => ({ prefersReducedMotion: false })
  })
  console.log('✓ Reduce Motion holds a static pointing silhouette with no animations')

  socket.write(frame({ type: 'focus', file: { name: 'pip.c', language: 'c' } }))
  socket.write(frame({
    type: 'context',
    code: '#include <stdio.h>\nint main() {\n  printf("hello")\n  return 0;\n}'
  }))
  const failedCommand = frame({
    type: 'terminal',
    terminal: {
      command: 'gcc pip.c -o pip',
      output: "pip.c:3:18: error: expected ';' after expression",
      exitCode: 1
    }
  })
  socket.write(failedCommand)
  await page.getByText('Your last command hit an error.').waitFor()
  await checkPoint(page, 3, 'right')
  socket.write(frame({ type: 'terminal', terminal: { command: '', output: '', exitCode: 0 } }))
  await page.waitForSelector('.character[data-pose="rest"]')
  assert.equal((await page.evaluate(() => window.pip.read())).editor.terminal, null)
  console.log('✓ A successful retry clears the terminal pointing pose')
  socket.write(failedCommand)
  await page.getByRole('button', { name: 'Explain error' }).click()
  await page.locator('.chat-card').waitFor()
  const answers = page.locator('.chat-msg[data-role="pip"]')
  await answers.first().waitFor()
  assert.match(await answers.first().textContent(), /Line 3.*\nprintf\("hello"\);$/)
  console.log('✓ Terminal guidance and the code correction agree on the line number')

  const input = page.getByRole('textbox', { name: 'Message Pip' })
  await input.fill('for n in range(3):')
  await input.press('Shift+Enter')
  await input.pressSequentially('    print(n)')
  assert.equal(await input.inputValue(), 'for n in range(3):\n    print(n)')
  assert.equal(await answers.count(), 1)
  const ask = async text => {
    const next = await answers.count()
    await input.fill(text)
    await input.press('Enter')
    return answers.filter({ hasNotText: 'Thinking…' }).nth(next).textContent()
  }
  assert.match(await ask('Could you call me Mira?'), /Mira/)
  await ask('I am learning Python')
  await ask('Remember my favorite color is blue')
  await page.getByRole('button', { name: 'Memory' }).click()
  await answers.filter({ hasText: /Mira.*Python/s }).waitFor()
  await page.getByRole('button', { name: 'Clear chat' }).click()
  await page.locator('.chat-empty').waitFor()
  assert.match(await ask('Hey Pip!'), /Mira.*Python/)
  await ask('What is a loop?')
  assert.match(await ask('Show me an example'), /range\(3\)/)
  assert.match(await ask('Can you forget my name?'), /forgotten/)
  assert.doesNotMatch(await ask('What’s my name?'), /Mira/)
  const saved = await readFile(join(profile, 'learning.json'), 'utf8')
  assert.match(saved, /blue/)
  assert.doesNotMatch(saved, /Mira|Show me|printf|hello|gcc/)
  console.log('✓ Chat remembers preferences, handles follow-ups and forgets without saving the transcript')

  await instance.evaluate(() => {
    globalThis.fetch = async url => {
      if (url.endsWith('/api/tags')) return Response.json({ models: [{ name: 'small' }] })
      return new Promise(resolve => {
        globalThis.finishReply = () => resolve(Response.json({ message: { content: 'Late reply' } }))
      })
    }
  })
  await input.fill('Could you explain an array?')
  await input.press('Enter')
  await page.getByText('Thinking…').waitFor()
  await page.getByRole('button', { name: 'Clear chat' }).click()
  await page.locator('.chat-empty').waitFor()
  await instance.evaluate(() => globalThis.finishReply())
  assert.match(await ask('What am I learning?'), /Python/)
  assert.equal(await answers.count(), 1)
  assert.equal(await page.getByText('Late reply').count(), 0)
  console.log('✓ Clearing a busy chat prevents a late response from coming back')

  assert.deepEqual(failures, [])
} finally {
  socket?.destroy()
  await instance?.close().catch(() => {})
  await rm(profile, { recursive: true, force: true })
}
