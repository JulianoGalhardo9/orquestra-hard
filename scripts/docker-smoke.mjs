// Opens the container the way a person does: the link of the log, in a browser, typing in a
// terminal. Run after `docker compose up -d --build`, with an empty home volume.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const compose = (args, input) => execFileSync('docker', ['compose', ...args], { encoding: 'utf8', input })
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
async function until(what, check, seconds = 40) {
  for (let i = 0; i < seconds * 2; i++) {
    const found = await check()
    if (found) return found
    await wait(500)
  }
  throw new Error(`Timed out: ${what}`)
}
const link = () => until('link', () => compose(['logs', '--no-log-prefix', 'orquestra']).match(/http:\/\/localhost:\S+/g)?.at(-1))

mkdirSync('test-results', { recursive: true })
const browser = await chromium.launch()
try {
  // A project with a terminal already in it, so the test needs no clicks to get one.
  const path = '/projects/demo'
  const id = createHash('sha256').update(path).digest('hex').slice(0, 16)
  const workspace = {
    version: 2, id, path, name: 'demo', edges: [], viewport: { x: 20, y: 20, zoom: 1 }, updatedAt: new Date().toISOString(),
    nodes: [{ kind: 'terminal', id: 'sh', name: 'Terminal 1', launch: { adapter: 'shell' }, position: { x: 0, y: 0 }, size: { width: 820, height: 520 } }],
  }
  compose(['stop'])
  compose(['run', '--rm', '-T', '--entrypoint', 'sh', 'orquestra', '-c', `mkdir -p ${path} ~/.orquestra/workspaces/${id} && cat > ~/.orquestra/workspaces/${id}/workspace.json`], JSON.stringify(workspace))
  compose(['up', '-d'])
  await wait(2000)
  const url = await link()

  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
  const connected = (p) => p.evaluate(() => document.documentElement.classList.contains('noVNC_connected'))
  await page.goto(url)
  await until('screen', () => connected(page))
  await wait(6000)
  await page.screenshot({ path: 'test-results/docker-start.png' })

  const stranger = await browser.newPage()
  await stranger.goto(url.replace(/password=.*/, 'password=wrongpwd'))
  await wait(3000)
  if (await connected(stranger)) throw new Error('A wrong password was accepted')
  await stranger.close()
  console.log('ok: only the password opens the screen')

  // "Recentes" of the start screen, by position: the page only sees pixels.
  if (process.env.SMOKE_CLICK) {
    const [x, y] = process.env.SMOKE_CLICK.split(',').map(Number)
    await page.mouse.click(x, y)
    await wait(6000)
    await page.screenshot({ path: 'test-results/docker-project.png' })
    await page.mouse.click(600, 400)
    await page.keyboard.type('orq peers > /projects/demo/out.txt; claude --version >> /projects/demo/out.txt; id -u >> /projects/demo/out.txt')
    await page.keyboard.press('Enter')
    await until('terminal output', () => existsSync('projects/demo/out.txt') && /\n1000\n$/.test(readFileSync('projects/demo/out.txt', 'utf8')))
    const output = readFileSync('projects/demo/out.txt', 'utf8')
    console.log(output)
    if (!output.includes('Nada conectado') || !output.includes('Claude Code')) throw new Error('orq or claude is missing')
    await page.screenshot({ path: 'test-results/docker-terminal.png' })
    console.log('ok: a terminal works, with orq and claude')
  }
} finally {
  await browser.close()
}
