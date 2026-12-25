// Opens the container the way a person does: the link of the log, in a browser, typing in a
// terminal. Run after `docker compose up -d --build`, with an empty home volume.
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { userInfo } from 'node:os'
import { chromium } from '@playwright/test'

const docker = (args, input) => execFileSync('docker', args, { encoding: 'utf8', input })
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
async function until(what, check, seconds = 40) {
  for (let i = 0; i < seconds * 2; i++) {
    const found = await check()
    if (found) return found
    await wait(500)
  }
  throw new Error(`Timed out: ${what}`)
}
// The first start installs Claude Code before showing the link, so it may take a few minutes.
const link = (id) => until('link', () => docker(['logs', id]).match(/http:\/\/localhost:\S+/)?.[0], 300)
const connected = (page) => page.evaluate(() => document.documentElement.classList.contains('noVNC_connected'))

mkdirSync('test-results', { recursive: true })
const browser = await chromium.launch()
async function open(url) {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } })
  await page.goto(url)
  await until('screen', () => connected(page))
  await wait(6000)
  return page
}

// A new project folder each run, deleted at the end: Docker Desktop may still see a folder that
// was deleted on the computer, and a fixed name would meet it.
const name = `smoke-${Date.now()}`

try {
  const url = await link(docker(['compose', 'ps', '-q', 'orquestra']).trim())
  const start = await open(url)
  await start.screenshot({ path: 'test-results/docker-start.png' })

  const stranger = await browser.newPage()
  await stranger.goto(url.replace(/password=.*/, 'password=wrongpwd'))
  await wait(3000)
  if (await connected(stranger)) throw new Error('A wrong password was accepted')
  await stranger.close()
  console.log('ok: only the password opens the screen')

  if (process.env.SMOKE_CLICK) {
    const [x, y] = process.env.SMOKE_CLICK.split(',').map(Number)
    await start.mouse.click(x, y)
    await wait(3000)
    await start.screenshot({ path: 'test-results/docker-dialog.png' })
  }
  await start.close()
  docker(['compose', 'down'])

  // A project with a terminal already in it, so the test needs no clicks to get one.
  const path = `/projects/${name}`
  const id = createHash('sha256').update(path).digest('hex').slice(0, 16)
  const workspace = {
    version: 2,
    id,
    path,
    name,
    edges: [],
    viewport: { x: 20, y: 20, zoom: 1 },
    updatedAt: new Date().toISOString(),
    nodes: [
      {
        kind: 'terminal',
        id: 'sh',
        name: 'Terminal 1',
        launch: { adapter: 'shell' },
        position: { x: 0, y: 0 },
        size: { width: 820, height: 520 },
      },
    ],
  }
  const folder = `~/.orquestra/workspaces/${id}`
  docker(
    ['compose', 'run', '--rm', '-T', '--entrypoint', 'sh', 'orquestra', '-c', `mkdir -p ${path} ${folder} && cat > ${folder}/workspace.json`],
    JSON.stringify(workspace),
  )
  const container = docker(['compose', 'run', '-d', '--service-ports', 'orquestra', `--workspace=${path}`]).trim()
  const page = await open(await link(container))
  await page.screenshot({ path: 'test-results/docker-project.png' })
  await page.mouse.click(700, 400)
  // Over VNC the click reaches the app a moment later: typed too soon, the first keys are lost.
  await wait(1500)
  await page.keyboard.type('(orq peers; claude --version; id -u) > out.txt 2>&1', { delay: 20 })
  await page.keyboard.press('Enter')
  const file = `projects/${name}/out.txt`
  const last = new RegExp(`^${userInfo().uid}$`, 'm')
  const output = await until('terminal output', () => existsSync(file) && last.test(readFileSync(file, 'utf8')) && readFileSync(file, 'utf8')).finally(
    () => page.screenshot({ path: 'test-results/docker-terminal.png' }),
  )
  console.log(output)
  if (!output.includes('Nada conectado') || !output.includes('Claude Code')) throw new Error('orq or claude is missing')
  console.log('ok: a terminal works, with orq and claude, and writes to the folder of this computer')

  // Signing in happens in the computer's terminal: it must show the link and wait for the code.
  const login = spawn('docker', ['compose', 'run', '--rm', '-T', '--name', 'orq-smoke-login', 'orquestra', 'login'])
  let said = ''
  login.stdout.on('data', (chunk) => (said += chunk))
  login.stderr.on('data', (chunk) => (said += chunk))
  await until('login link', () => said.includes('claude.ai/oauth/authorize') && said.includes('Paste code'), 60).finally(() => {
    execFileSync('docker', ['rm', '-f', 'orq-smoke-login'], { stdio: 'ignore' })
    login.kill()
  })
  console.log('ok: login shows its link and waits for the code')

  const stopping = Date.now()
  docker(['stop', container])
  const code = docker(['inspect', '-f', '{{.State.ExitCode}}', container]).trim()
  if (Date.now() - stopping > 9000) throw new Error('The app had to be killed to stop')
  console.log(`ok: stops by itself (code ${code})`)
} finally {
  await browser.close()
  // Only the folder of this run; the rest of projects/ is the user's.
  rmSync(`projects/${name}`, { recursive: true, force: true })
}
