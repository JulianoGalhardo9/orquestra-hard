import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test'

let app: ElectronApplication
let page: Page

test.beforeAll(async () => {
  app = await electron.launch({ args: ['.'] })
  page = await app.firstWindow()
  await page.waitForSelector('.xterm-screen')
})

test.afterAll(async () => {
  await app.close()
})

const zoomLabel = () => page.getByTitle('Voltar para 100%')

/** The terminal renders to a canvas, so read its text from the zoomed-out summary. */
async function zoomOut() {
  await page.mouse.move(40, 300)
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 300)
  await page.waitForTimeout(400)
}

test('a shell runs inside the terminal node at 100%', async () => {
  await expect(page.getByText('Em execução')).toBeVisible({ timeout: 15_000 })
  await expect(zoomLabel()).toHaveText('100%')
  await page.locator('.xterm-screen').click()
  await page.keyboard.type('echo orq-$((40+2))')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/zoom-100.png' })
})

test('zooming out shows a summary of the output', async () => {
  await zoomOut()
  await expect(page.getByTestId('terminal-summary').getByText('orq-42', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/zoom-out.png' })
})

test('clicking the node brings it back to 100% with the keyboard', async () => {
  await page.locator('[data-node-id="terminal-1"]').hover()
  await page.getByRole('button', { name: 'Abrir em 100%' }).click()
  await expect(zoomLabel()).toHaveText('100%')
  await page.keyboard.type('echo back-$((1+1))')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(500)
  await page.screenshot({ path: 'test-results/zoom-back.png' })
  await zoomOut()
  await expect(page.getByTestId('terminal-summary').getByText('back-2', { exact: true })).toBeVisible()
})

test('a mid zoom keeps the terminal visible but not interactive', async () => {
  await page.locator('[data-node-id="terminal-1"]').hover()
  await page.getByRole('button', { name: 'Abrir em 100%' }).click()
  await expect(zoomLabel()).toHaveText('100%')
  await page.waitForTimeout(400)
  await page.mouse.move(40, 300)
  await page.mouse.wheel(0, 40)
  await page.waitForTimeout(400)
  const zoom = Number((await zoomLabel().textContent())?.replace('%', ''))
  expect(zoom).toBeGreaterThanOrEqual(50)
  expect(zoom).toBeLessThan(100)
  await expect(page.locator('.terminal-host')).toHaveClass(/pointer-events-none/)
  await expect(page.locator('.terminal-host')).not.toHaveClass(/opacity-0/)
  await page.screenshot({ path: 'test-results/zoom-mid.png' })
})
