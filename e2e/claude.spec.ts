import { expect, test } from '@playwright/test'
import { launch, sandbox } from './helpers'

/**
 * Uses the real `claude` and spends tokens, so it only runs on request: ORQ_E2E_CLAUDE=1.
 * It never answers a permission or trust prompt.
 */
test.skip(!process.env.ORQ_E2E_CLAUDE, 'set ORQ_E2E_CLAUDE=1 to run against the real Claude Code')

test('a message reaches a real Claude, whose state follows its hooks', async () => {
  test.setTimeout(240_000)
  const box = await sandbox()
  const home = box.home
  // A folder you already trust in Claude Code; without it the run stops at the trust prompt.
  const project = process.env.ORQ_E2E_PROJECT ?? box.project
  process.env.ANTHROPIC_MODEL ??= 'haiku'
  const { app, page } = await launch(home, project)
  const claude = page.locator('.react-flow__node-terminal').filter({ hasText: 'Claude 1' })
  const shell = page.locator('.react-flow__node-terminal').filter({ hasText: 'Terminal 1' })
  const shot = (name: string) => page.screenshot({ path: `test-results/claude-${name}.png` })
  const fit = async () => {
    await page.getByRole('button', { name: 'Ver tudo' }).click()
    await page.waitForTimeout(600)
  }

  try {
    await page.getByRole('button', { name: 'Novo terminal' }).click()
    await page.getByText('Claude Code', { exact: true }).click()
    await page.getByRole('button', { name: 'Criar terminal' }).click()
    await page.waitForTimeout(8000)
    await shot('start')
    await expect(claude.getByText('Ocioso')).toBeVisible({ timeout: 30_000 })

    await page.getByRole('button', { name: 'Novo terminal' }).click()
    await page.getByText(/^Terminal padrão$/).click()
    await page.getByRole('button', { name: 'Criar terminal' }).click()
    await expect(shell.getByText('Em execução')).toBeVisible({ timeout: 15_000 })
    await fit()
    await page.getByRole('button', { name: 'Conectar', exact: true }).click()
    await page.getByRole('button', { name: 'Começar por Terminal 1' }).click()
    await page.getByRole('button', { name: 'Conectar com Terminal 1' }).click()
    await shot('connected')
    await expect(page.locator('.react-flow__edge')).toHaveCount(1)

    const send = async (message: string) => {
      await shell.hover()
      await shell.getByRole('button', { name: 'Abrir em 100%' }).click()
      await page.waitForTimeout(600)
      await shell.locator('.xterm-screen').click()
      await page.keyboard.type(`orq send "Claude 1" "${message}"`)
      await page.keyboard.press('Enter')
    }

    await send('Responda apenas com a palavra PRONTO, sem usar ferramentas.')
    await expect(claude.getByText('Trabalhando')).toBeVisible({ timeout: 20_000 })
    await expect(claude.getByText('Ocioso')).toBeVisible({ timeout: 90_000 })
    await fit()
    await shot('answered')

    // Running a command may ask for permission: the node must then say so.
    await send('Rode exatamente este comando no terminal: orq peers')
    await expect(claude.getByText('Trabalhando')).toBeVisible({ timeout: 20_000 })
    await expect(claude.getByText(/Ocioso|Precisa de você/)).toBeVisible({ timeout: 90_000 })
    await fit()
    await shot('command')
    if (await claude.getByText('Precisa de você').isVisible()) {
      await page.keyboard.press('Control+j')
      await page.waitForTimeout(800)
      await shot('needs-you')
    }
  } finally {
    await app.close()
  }
})
