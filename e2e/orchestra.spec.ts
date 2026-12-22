import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { launch, sandbox } from './helpers'

let app: ElectronApplication
let page: Page
let project: string

test.beforeAll(async () => {
  const box = await sandbox()
  project = box.project
  ;({ app, page } = await launch(box.home, project))
})

test.afterAll(async () => {
  await app.close()
})

async function connect(from: string, to: string) {
  await page.getByRole('button', { name: 'Ver tudo' }).click()
  await page.waitForTimeout(500)
  const start = (await page.locator(`.react-flow__node-terminal [aria-label="Ponto de conexão de ${from}"][data-handleid="bottom"]`).boundingBox())!
  const end = (await page.locator(`.react-flow__node [aria-label="Ponto de conexão de ${to}"][data-handleid="top"]`).boundingBox())!
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
  await page.mouse.down()
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 12 })
  await page.mouse.up()
}

async function run(command: string) {
  await page.locator('.react-flow__node-terminal').hover()
  const open = page.getByRole('button', { name: 'Abrir em 100%' })
  if (await open.isVisible()) await open.click()
  await page.waitForTimeout(500)
  await page.locator('.react-flow__node-terminal .xterm-screen').click()
  await page.keyboard.type(command)
  await page.keyboard.press('Enter')
}

test('a connected terminal writes a note through orq, and loses access with the line', async () => {
  await page.getByRole('button', { name: 'Novo terminal' }).click()
  await page.waitForTimeout(700)
  await page.screenshot({ path: 'test-results/new-terminal.png' })
  await page.getByText(/^Terminal padrão$/).click()
  await page.getByRole('button', { name: 'Criar terminal' }).click()
  await expect(page.getByText('Em execução')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: 'Nova nota' }).click()
  await expect(page.getByRole('textbox', { name: 'Texto de Nota 1' })).toBeFocused()
  await page.keyboard.press('Escape')

  await connect('Terminal 1', 'Nota 1')
  await expect(page.locator('.react-flow__edge')).toHaveCount(1)

  await run('orq note write "Nota 1" "escrito pelo orq"')
  await expect(page.locator('.react-flow__node-note')).toContainText('escrito pelo orq', { timeout: 15_000 })
  await page.screenshot({ path: 'test-results/orchestra-note.png' })

  await page.getByRole('button', { name: 'Ver tudo' }).click()
  await page.waitForTimeout(500)
  await page.waitForTimeout(2000) // the rope stops swinging
  // Part of the rope may hang behind a card, so click a point of it that shows.
  const visible = await page.locator('.react-flow__edge-interaction').evaluate((path: SVGPathElement) => {
    for (let i = 1; i < 40; i++) {
      const at = path.getPointAtLength((path.getTotalLength() * i) / 40).matrixTransform(path.getScreenCTM()!)
      if (document.elementFromPoint(at.x, at.y) === path) return { x: at.x, y: at.y }
    }
    return null
  })
  expect(visible).not.toBeNull()
  await page.mouse.click(visible!.x, visible!.y)
  await page.getByRole('button', { name: 'Desconectar' }).click()
  await expect(page.locator('.react-flow__edge')).toHaveCount(0)

  await run('orq note write "Nota 1" "sem linha"')
  await page.waitForTimeout(3000)
  await expect(page.locator('.react-flow__node-note')).not.toContainText('sem linha')
})

test('the Conectar button in the top bar links and unlinks by clicking', async () => {
  await page.getByRole('button', { name: 'Ver tudo' }).click()
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Conectar', exact: true }).click()
  await page.getByRole('button', { name: 'Começar por Terminal 1' }).click()
  await page.getByRole('button', { name: 'Conectar com Terminal 1' }).click()
  await expect(page.locator('.react-flow__edge')).toHaveCount(1)
  // The second click ends the mode, and both ends of the line get a dot.
  const idle = page.getByRole('button', { name: 'Conectar', exact: true })
  await expect(idle).toBeVisible()
  await expect(page.locator('.react-flow__handle.linked')).toHaveCount(2)
  await page.waitForTimeout(400)
  await page.screenshot({ path: 'test-results/connected.png' })

  await idle.click()
  await page.getByRole('button', { name: 'Começar por Terminal 1' }).click()
  await page.getByRole('button', { name: 'Desconectar de Terminal 1' }).click()
  await expect(page.locator('.react-flow__edge')).toHaveCount(0)
  await expect(idle).toBeVisible()
})

test('the file bar shows the project and collapses', async () => {
  await writeFile(join(project, 'leia-me.txt'), 'oi')
  await page.getByRole('button', { name: 'Atualizar arquivos' }).click()
  await expect(page.getByText('leia-me.txt')).toBeVisible()
  await page.getByRole('button', { name: 'Recolher arquivos' }).click()
  await expect(page.getByText('leia-me.txt')).toHaveCount(0)
  await page.getByRole('button', { name: 'Mostrar arquivos' }).click()
  await expect(page.getByText('leia-me.txt')).toBeVisible()
})

test('pausing is always one click away', async () => {
  await page.getByRole('button', { name: 'Pausar tudo' }).click()
  await page.getByRole('button', { name: 'Retomar entregas' }).click()
  await expect(page.getByRole('button', { name: 'Pausar tudo' })).toBeVisible()
})
