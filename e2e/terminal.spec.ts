import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { launch, sandbox, screenText, useTerminal, wheel, zoomLabel } from './helpers'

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
  // PowerShell can take a while to start on a busy computer.
  await expect(screenText(page)).toContainText('orq-42 demo-project', { timeout: 25_000 })
  await page.screenshot({ path: 'test-results/zoom-100.png' })
})

/** The terminal's own drawing, and how much of its card it covers on screen. */
const drawing = () =>
  page.locator('.xterm-screen').evaluate((e: HTMLElement) => {
    const screen = e.getBoundingClientRect()
    const card = e.closest('.react-flow__node')!.getBoundingClientRect()
    return {
      size: [e.offsetWidth, e.offsetHeight],
      inCard: [
        (screen.left - card.left) / card.width,
        (screen.top - card.top) / card.height,
        screen.width / card.width,
        screen.height / card.height,
      ].map((n) => Math.round(n * 200) / 200),
      text: e.querySelector('.xterm-rows')!.textContent,
    }
  })

test('zooming never changes what the terminal shows', async () => {
  const before = await drawing()
  for (const [i, amount] of [60, 120, 300, 600, -500, -700].entries()) {
    await wheel(page, amount)
    await page.screenshot({ path: `test-results/zoom-step-${i}.png` })
    expect(await drawing()).toEqual(before)
  }
})

test('too small to read, a click brings the terminal to 100% with the keyboard', async () => {
  for (let i = 0; i < 6; i++) await wheel(page, 300)
  await useTerminal(page, 'Terminal 1')
  await expect(zoomLabel(page)).toHaveText('100%')
  await page.keyboard.type(process.platform === 'win32' ? 'echo "back-$(1+1)"' : 'echo back-$((1+1))')
  await page.keyboard.press('Enter')
  await expect(screenText(page)).toContainText('back-2')
})

test('at a mid zoom it can be typed in, and the mouse lines up', async () => {
  await page.mouse.click(600, 80) // leaves the terminal
  await wheel(page, 150)
  const zoom = Number((await zoomLabel(page).textContent())?.replace('%', ''))
  expect(zoom).toBeGreaterThanOrEqual(50)
  expect(zoom).toBeLessThan(90)
  await useTerminal(page, 'Terminal 1')
  await page.keyboard.type(process.platform === 'win32' ? 'echo "mid-$(1+2)"' : 'echo mid-$((1+2))')
  await page.keyboard.press('Enter')
  await expect(screenText(page)).toContainText('mid-3')
  await expect(zoomLabel(page)).toHaveText(`${zoom}%`)

  // A double click near the right end of a line selects the word under it.
  const row = page.locator('.xterm-rows > div').filter({ hasText: 'echo "mid-' }).or(page.locator('.xterm-rows > div').filter({ hasText: 'echo mid-' })).first()
  const word = await row.evaluate((e) => {
    const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.textContent!.indexOf('echo')
      if (at === -1) continue
      const range = document.createRange()
      range.setStart(node, at)
      range.setEnd(node, at + 4)
      const { left, top, width, height } = range.getBoundingClientRect()
      return { left, top, width, height }
    }
    return null
  })
  await page.mouse.dblclick(word!.left + word!.width / 2, word!.top + word!.height / 2)
  const selected = (await page.locator('.xterm-selection > div').first().boundingBox())!
  await page.screenshot({ path: 'test-results/zoom-mid.png' })
  expect(Math.abs(selected.x - word!.left)).toBeLessThan(3)
  expect(Math.abs(selected.width - word!.width)).toBeLessThan(3)
  await page.getByTitle('Voltar para 100%').click()
  await page.waitForTimeout(400)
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
