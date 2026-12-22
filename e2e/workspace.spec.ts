import { expect, test } from '@playwright/test'
import { launch, sandbox } from './helpers'

test('layout, notes and terminals come back after reopening', async () => {
  const { home, project } = await sandbox()

  // First run: build a small canvas.
  let { app, page } = await launch(home, project)
  await expect(page.getByText('Canvas vazio')).toBeVisible()
  await page.getByRole('button', { name: 'Novo terminal' }).click()
  await page.getByText(/^Terminal padrão$/).click()
  await page.getByRole('button', { name: 'Criar terminal' }).click()
  await expect(page.getByText('Em execução')).toBeVisible({ timeout: 15_000 })

  // Move the terminal by its header.
  const header = page.locator('.react-flow__node-terminal .node-drag-handle')
  const box = (await header.boundingBox())!
  await page.mouse.move(box.x + 200, box.y + 18)
  await page.mouse.down()
  await page.mouse.move(box.x + 50, box.y - 100, { steps: 8 })
  await page.mouse.up()
  const moved = (await page.locator('.react-flow__node-terminal').boundingBox())!

  await page.getByRole('button', { name: 'Nova nota' }).click()
  const editor = page.getByRole('textbox', { name: 'Texto de Nota 1' })
  await expect(editor).toBeFocused()
  await page.keyboard.type('# Plano do dia\n\n- [x] Fase 0\n- [ ] Fase 1')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Plano do dia' })).toBeVisible()
  // The note was placed beside the terminal, not under it.
  const noteBox = (await page.locator('.react-flow__node-note').boundingBox())!
  const termBox = (await page.locator('.react-flow__node-terminal').boundingBox())!
  const overlap =
    noteBox.x < termBox.x + termBox.width && termBox.x < noteBox.x + noteBox.width &&
    noteBox.y < termBox.y + termBox.height && termBox.y < noteBox.y + noteBox.height
  expect(overlap).toBe(false)
  await page.screenshot({ path: 'test-results/workspace-first-run.png' })
  await page.waitForTimeout(800) // let the debounced save land
  await app.close()

  // Second run: everything is where it was.
  ;({ app, page } = await launch(home, project))
  await expect(page.getByRole('heading', { name: 'Plano do dia' })).toBeVisible()
  await expect(page.locator('.react-flow__node-terminal')).toHaveCount(1)
  await expect(page.getByText('Terminal 1')).toBeVisible()
  await expect(page.getByText('Em execução')).toBeVisible({ timeout: 15_000 })
  const reopened = (await page.locator('.react-flow__node-terminal').boundingBox())!
  expect(Math.abs(reopened.x - moved.x)).toBeLessThan(2)
  expect(Math.abs(reopened.y - moved.y)).toBeLessThan(2)

  // The project shows up in the recent list and opens from there.
  await page.getByRole('button', { name: 'Projetos' }).click()
  await page.getByRole('button', { name: /demo-project/ }).click()
  await expect(page.getByRole('heading', { name: 'Plano do dia' })).toBeVisible()
  await page.waitForTimeout(600) // entrance animation
  await page.screenshot({ path: 'test-results/workspace-reopened.png' })
  await app.close()
})
