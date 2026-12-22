import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { delimiter, join, resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { launch, sandbox } from './helpers'

/** A PATH without `claude`: approving puts the agent on the canvas, but no real one starts. */
function pathWithoutClaude(): Record<string, string> {
  const key = Object.keys(process.env).find((k) => k.toUpperCase() === 'PATH')!
  const has = (dir: string) => ['claude', 'claude.exe', 'claude.cmd'].some((f) => existsSync(join(dir, f)))
  return { [key]: process.env[key]!.split(delimiter).filter((dir) => dir && !has(dir)).join(delimiter) }
}

test('a Lead gets an agent only after the user approves, and absences are summed up', async () => {
  test.setTimeout(90_000)
  const { home, project } = await sandbox()
  const id = createHash('sha256').update(resolve(project)).digest('hex').slice(0, 16)
  const box = { size: { width: 820, height: 520 } }
  // A shell playing the Lead, so the test runs `orq` itself and spends no tokens.
  await mkdir(join(home, 'workspaces', id), { recursive: true })
  await writeFile(
    join(home, 'workspaces', id, 'workspace.json'),
    JSON.stringify({
      version: 2, id, path: resolve(project), name: 'demo-project',
      nodes: [
        { ...box, kind: 'terminal', id: 'lead', name: 'Líder', role: 'lead', launch: { adapter: 'shell' }, position: { x: 0, y: 0 } },
        { ...box, size: { width: 340, height: 260 }, kind: 'note', id: 'note', name: 'Plano', position: { x: 0, y: 560 } },
      ],
      edges: [{ id: 'e1', source: 'lead', target: 'note' }],
      viewport: { x: 20, y: 20, zoom: 1 },
      updatedAt: new Date().toISOString(),
    }),
  )
  const { app, page } = await launch(home, project, pathWithoutClaude())
  const run = async (command: string) => {
    await page.locator('[data-id="lead"] .xterm-screen').click({ position: { x: 200, y: 200 } })
    await page.keyboard.type(command)
    await page.keyboard.press('Enter')
  }
  const terminals = page.locator('.react-flow__node-terminal')
  const request = page.getByRole('region', { name: 'Líder quer criar um agente' })
  try {
    await expect(page.getByText('Em execução')).toBeVisible({ timeout: 15_000 })
    await page.waitForTimeout(1500)

    await run('orq create revisor "Revise o login e liste os erros."')
    await expect(request).toContainText('Revise o login', { timeout: 15_000 })
    await page.waitForTimeout(300)
    await page.screenshot({ path: 'test-results/lead-request.png' })
    await expect(terminals).toHaveCount(1)
    await request.getByRole('button', { name: 'Recusar' }).click()
    await expect(request).toHaveCount(0)
    await expect(terminals).toHaveCount(1)

    await run('orq create dev "Implemente o login." --name Bia')
    await request.getByRole('button', { name: 'Criar agente' }).click()
    await expect(terminals).toHaveCount(2)
    await expect(page.locator('.react-flow__edge')).toHaveCount(2)
    await expect
      .poll(async () => JSON.parse(await readFile(join(home, 'workspaces', id, 'workspace.json'), 'utf8')).nodes.at(-1))
      .toMatchObject({ name: 'Bia', role: 'dev', createdBy: 'lead' })

    // Away for five minutes, by the window's clock.
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await run('orq note write Plano "feito"')
    await expect(page.locator('.react-flow__node-note')).toContainText('feito', { timeout: 15_000 })
    await page.evaluate(() => {
      const now = Date.now
      Date.now = () => now() + 5 * 60_000
      window.dispatchEvent(new Event('focus'))
    })
    const summary = page.getByRole('region', { name: 'Enquanto você esteve fora' })
    await expect(summary).toContainText('Plano')
    await expect(summary).toContainText('atualizada 1 vez')
    await page.waitForTimeout(300)
    await page.screenshot({ path: 'test-results/away.png' })
    await summary.getByRole('button', { name: 'Fechar resumo' }).click()
    await expect(summary).toHaveCount(0)
  } finally {
    await app.close()
  }
})
