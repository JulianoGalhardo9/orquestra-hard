import { mkdir, readdir, readFile, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { launch, sandbox, terminalNode, useTerminal } from './helpers'

/**
 * Uses the real `claude` and spends tokens, so it only runs on request: ORQ_E2E_CLAUDE=1.
 * It never answers a permission or trust prompt. On macOS, also set ORQ_E2E_ROOT to a folder inside
 * one Claude Code trusts (e.g. `test-results` of this repository) and ORQ_E2E_PROJECT to a trusted project.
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
  const claude = terminalNode(page, 'Claude 1')
  const shell = terminalNode(page, 'Terminal 1')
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
      await useTerminal(page, 'Terminal 1')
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

test('a real Lead asks for an agent, hands it a task and gets the answer', async () => {
  test.setTimeout(300_000)
  const box = await sandbox()
  // Windows gives a short name (`JULIAN~1`), which Claude Code does not match with a trusted folder.
  const [home, project] = [box.home, await realpath(box.project)]
  process.env.ANTHROPIC_MODEL ??= 'haiku'
  await writeFile(join(project, 'soma.js'), 'export function soma(a, b) {\n  return a - b\n}\n')
  // Only `orq` is allowed ahead. Anything else would ask, and nobody here answers.
  await mkdir(join(project, '.claude'))
  await writeFile(
    join(project, '.claude', 'settings.local.json'),
    JSON.stringify({ permissions: { allow: ['Bash(orq:*)', 'PowerShell(orq:*)'] } }),
  )
  const { app, page } = await launch(home, project)
  const terminals = page.locator('.react-flow__node-terminal')
  const lead = terminalNode(page, 'Chefe')
  const shot = (name: string) => page.screenshot({ path: `test-results/real-lead-${name}.png` })
  const log = async () => {
    const [id] = await readdir(join(home, 'workspaces'))
    const text = await readFile(join(home, 'workspaces', id!, 'messages.jsonl'), 'utf8').catch(() => '')
    return text.split('\n').filter(Boolean).map((line) => JSON.parse(line) as { from: string; body: string; replyTo?: string; status: string })
  }
  try {
    await page.getByRole('button', { name: 'Novo terminal' }).click()
    await page.getByText('Claude Code', { exact: true }).click()
    await page.getByRole('button', { name: 'Líder', exact: true }).or(page.getByText('Líder', { exact: true })).first().click()
    await page.getByPlaceholder('Claude 1').or(page.getByRole('textbox')).first().fill('Chefe')
    await shot('new')
    await page.getByRole('button', { name: 'Criar terminal' }).click()
    await page.waitForTimeout(6000)
    await shot('start')
    await expect(lead.getByText('Ocioso')).toBeVisible({ timeout: 30_000 })

    await useTerminal(page, 'Chefe')
    await page.keyboard.type(
      'Peça um agente Revisor para ler soma.js e dizer se há erro, sem alterar nada. Quando ele responder, me diga em uma frase o que ele achou.',
    )
    await page.keyboard.press('Enter')

    const request = page.getByRole('region', { name: 'Chefe quer criar um agente' })
    await expect(request).toBeVisible({ timeout: 90_000 })
    await shot('request')
    await expect(terminals).toHaveCount(1)
    await request.getByRole('button', { name: 'Criar agente' }).click()
    await expect(terminals).toHaveCount(2)

    await expect.poll(async () => (await log()).some((m) => m.replyTo && m.status === 'delivered'), { timeout: 120_000 }).toBe(true)
    await expect(lead.getByText('Ocioso')).toBeVisible({ timeout: 60_000 })
    await page.waitForTimeout(1000)
    for (const m of await log()) console.log(m.status, m.replyTo ? 'reply' : 'message', JSON.stringify(m.body.slice(0, 300)))
  } finally {
    await page.getByRole('button', { name: 'Ver tudo' }).click()
    await page.waitForTimeout(1500)
    await shot('end')
    await app.close()
  }
})
