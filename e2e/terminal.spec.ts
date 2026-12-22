import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { launch, sandbox, zoomLabel, zoomOut } from './helpers'

let app: ElectronApplication
let page: Page

test.beforeAll(async () => {
  const { home, project } = await sandbox()
  ;({ app, page } = await launch(home, project))
  await page.getByRole('button', { name: 'Novo terminal' }).click()
  await page.getByText(/^Terminal padrão$/).click()
  await page.getByRole('button', { name: 'Criar terminal' }).click()
  await page.waitForSelector('.xterm-screen')
})

test.afterAll(async () => {
  await app.close()
})

const summary = () => page.getByTestId('terminal-summary')

test('a shell runs inside the project folder at 100%', async () => {
  await expect(page.getByText('Em execução')).toBeVisible({ timeout: 15_000 })
  await expect(zoomLabel(page)).toHaveText('100%')
  await page.locator('.xterm-screen').click()
  await page.keyboard.type(
    process.platform === 'win32'
      ? 'echo "orq-$(40+2) $(Split-Path -Leaf $PWD)"'
      : 'echo orq-$((40+2)) $(basename "$PWD")',
  )
  await page.keyboard.press('Enter')
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/zoom-100.png' })
})

test('zooming out shows a summary of the output', async () => {
  await zoomOut(page)
  await expect(summary().getByText('orq-42 demo-project', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/zoom-out.png' })
})

test('clicking the node brings it back to 100% with the keyboard', async () => {
  await page.locator('.react-flow__node-terminal').hover()
  await page.getByRole('button', { name: 'Abrir em 100%' }).click()
  await expect(zoomLabel(page)).toHaveText('100%')
  await page.keyboard.type(process.platform === 'win32' ? 'echo "back-$(1+1)"' : 'echo back-$((1+1))')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/zoom-back.png' })
  await zoomOut(page)
  await expect(summary().getByText('back-2', { exact: true })).toBeVisible()
})

test('a mid zoom keeps the terminal visible but not interactive', async () => {
  await page.locator('.react-flow__node-terminal').hover()
  await page.getByRole('button', { name: 'Abrir em 100%' }).click()
  await expect(zoomLabel(page)).toHaveText('100%')
  await page.waitForTimeout(400)
  await page.mouse.move(280, 300)
  await page.mouse.wheel(0, 40)
  await page.waitForTimeout(400)
  const zoom = Number((await zoomLabel(page).textContent())?.replace('%', ''))
  expect(zoom).toBeGreaterThanOrEqual(50)
  expect(zoom).toBeLessThan(100)
  await expect(page.locator('.terminal-host')).toHaveClass(/pointer-events-none/)
  await expect(page.locator('.terminal-host')).not.toHaveClass(/opacity-0/)
})

test('closing a running terminal asks first', async () => {
  await page.getByRole('button', { name: 'Encerrar terminal' }).click()
  const confirm = page.getByRole('alertdialog')
  await expect(confirm).toContainText('Encerrar Terminal 1?')
  await confirm.getByRole('button', { name: 'Cancelar' }).click()
  await expect(page.locator('.react-flow__node-terminal')).toHaveCount(1)
  await page.getByRole('button', { name: 'Encerrar terminal' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Encerrar terminal' }).click()
  await expect(page.locator('.react-flow__node-terminal')).toHaveCount(0)
  await expect(page.getByText('Canvas vazio')).toBeVisible()
})
