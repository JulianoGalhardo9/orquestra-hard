import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { expect, test } from '@playwright/test'
import { launch, sandbox, screenText, useTerminal } from './helpers'

const terminal = (id: string, name: string, role: string, x: number, y: number) => ({
  kind: 'terminal', id, name, role, position: { x, y }, size: { width: 800, height: 520 }, launch: { adapter: 'shell' },
})

test('the projects screen shows each canvas and leaves the open terminals running', async () => {
  test.setTimeout(90_000)
  const { home, project } = await sandbox()
  for (const [i, name] of ['loja-online', 'Gestão', 'api-pedidos', 'site-novo', 'relatorios'].entries()) {
    const path = resolve(join(home, '..', name))
    const id = createHash('sha256').update(path).digest('hex').slice(0, 16)
    await mkdir(path, { recursive: true })
    await mkdir(join(home, 'workspaces', id), { recursive: true })
    const team = [
      terminal('a', 'Líder', 'lead', 500, 0),
      terminal('b', 'Dev', 'dev', 0, 700),
      terminal('c', 'Revisor', 'reviewer', 1000, 700),
      { kind: 'note', id: 'd', name: 'Nota 1', position: { x: 1500, y: 60 }, size: { width: 320, height: 240 } },
      terminal('e', 'Testes', 'tester', 2000, 700),
      terminal('f', 'Segurança', 'security', 2000, 1400),
    ].slice(0, [4, 1, 6, 0, 3][i])
    const ids = team.map((n) => n.id)
    const edges = ['b', 'c', 'e'].filter((t) => ids.includes(t)).map((t) => ({ id: `a-${t}`, source: 'a', target: t }))
    await writeFile(join(home, 'workspaces', id, 'workspace.json'), JSON.stringify({
      version: 2, id, path, name, nodes: team, edges, viewport: { x: 0, y: 0, zoom: 0.4 },
      updatedAt: new Date(Date.now() - (i + 1) * 9 * 3_600_000).toISOString(),
    }))
  }

  const { app, page } = await launch(home, project)
  await page.getByRole('button', { name: 'Novo terminal' }).click()
  await page.getByText(/^Terminal padrão$/).click()
  await page.getByRole('button', { name: 'Criar terminal' }).click()
  await expect(screenText(page)).toContainText('demo-project', { timeout: 25_000 })
  await useTerminal(page, 'Terminal 1')
  const windows = process.platform === 'win32'
  await page.keyboard.type(windows ? '$kept = 41' : 'kept=41')
  await page.keyboard.press('Enter')

  // Looking at the list and coming back: the same shell is still there.
  await page.getByRole('button', { name: 'Projetos' }).click()
  const cards = page.getByRole('region', { name: 'Projetos' }).getByRole('listitem')
  await expect(cards).toHaveCount(6)
  await expect(cards.first()).toContainText('Aberto agora')
  await expect(cards.first()).toContainText('Terminal 1')
  await page.waitForTimeout(700)
  await page.screenshot({ path: 'test-results/projects.png' })
  await page.keyboard.press('Escape')
  await expect(cards).toHaveCount(0)
  await useTerminal(page, 'Terminal 1')
  await page.keyboard.type(windows ? 'echo "still-$($kept+1)"' : 'echo still-$((kept+1))')
  await page.keyboard.press('Enter')
  await expect(screenText(page)).toContainText('still-42')

  // The brand leads to the start screen, also without closing anything.
  const brand = page.getByRole('button', { name: 'Orquestra Hard' })
  await brand.click()
  await expect(page.getByRole('heading', { name: 'Orquestra Hard' })).toBeVisible()
  await page.waitForTimeout(1800)
  await page.screenshot({ path: 'test-results/home-over-project.png' })
  await page.getByRole('button', { name: 'Ver todos' }).click()
  await expect(cards).toHaveCount(6)
  await brand.click()
  await page.getByRole('button', { name: /demo-project.*Aberto agora/ }).click()
  await expect(page.getByRole('heading', { name: 'Orquestra Hard' })).toHaveCount(0)
  await useTerminal(page, 'Terminal 1')
  await page.keyboard.type(windows ? 'echo "again-$($kept+2)"' : 'echo again-$((kept+2))')
  await page.keyboard.press('Enter')
  await expect(screenText(page)).toContainText('again-43')

  // Searching ignores accents; choosing another project opens it.
  await page.getByRole('button', { name: 'Projetos' }).click()
  await page.getByRole('searchbox', { name: 'Buscar projeto' }).fill('gestao')
  await expect(cards).toHaveCount(1)
  await cards.getByRole('button').click()
  await expect(page.locator('.react-flow__node-terminal')).toHaveCount(1)
  await expect(page.locator('.react-flow__node-terminal')).toContainText('Líder')

  // What was open is still in the list, as it was left.
  await page.getByRole('button', { name: 'Projetos' }).click()
  await page.getByRole('button', { name: /demo-project/ }).click()
  await expect(page.locator('.react-flow__node-terminal')).toContainText('Terminal 1')
  await app.close()
})
