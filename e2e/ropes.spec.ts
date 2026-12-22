import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { launch, sandbox } from './helpers'

const node = (id: string, name: string, x: number, y: number, role?: string) => ({
  id, name, position: { x, y }, size: { width: 520, height: 320 },
  ...(role ? { kind: 'terminal', role, launch: { adapter: 'shell' } } : { kind: 'note' }),
})

/** Points of the rope that are behind a card, away from its own ends. */
const hiddenPoints = (page: Page) =>
  page.evaluate(() => {
    const path = document.querySelector<SVGPathElement>('.message-edge')!
    const cards = [...document.querySelectorAll('.react-flow__node')].map((n) => n.getBoundingClientRect())
    const length = path.getTotalLength()
    let hidden = 0
    for (let i = 0; i <= 300; i++) {
      const { x, y } = path.getPointAtLength((length * i) / 300).matrixTransform(path.getScreenCTM()!)
      if (cards.some((c) => x > c.left + 1 && x < c.right - 1 && y > c.top + 1 && y < c.bottom - 1)) hidden++
    }
    return hidden
  })

test('a rope goes around the terminals in its way, also while one is dragged there', async () => {
  const { home, project } = await sandbox()
  const path = resolve(project)
  const id = createHash('sha256').update(path).digest('hex').slice(0, 16)
  await mkdir(join(home, 'workspaces', id), { recursive: true })
  await writeFile(join(home, 'workspaces', id, 'workspace.json'), JSON.stringify({
    version: 2, id, path, name: 'demo-project',
    nodes: [node('a', 'Líder', 0, 0, 'lead'), node('b', 'Dev', 1500, 60, 'dev'), node('c', 'Revisor', 750, 30, 'reviewer'), node('d', 'Nota 1', 750, 700)],
    edges: [{ id: 'e', source: 'a', target: 'b' }],
    viewport: { x: 40, y: 120, zoom: 0.5 }, updatedAt: new Date().toISOString(),
  }))
  const { app, page } = await launch(home, project)
  await expect(page.locator('.react-flow__edge')).toHaveCount(1)
  await page.waitForTimeout(3000)
  await page.screenshot({ path: 'test-results/rope-around.png' })
  expect(await hiddenPoints(page)).toBe(0)

  // Out of the way the rope is direct again; back in the way it goes around.
  const header = page.locator('.react-flow__node').filter({ hasText: 'Revisor' }).locator('.node-drag-handle')
  const drag = async (dx: number, dy: number) => {
    const box = (await header.boundingBox())!
    await page.mouse.move(box.x + 60, box.y + 8)
    await page.mouse.down()
    await page.mouse.move(box.x + 60 + dx, box.y + 8 + dy, { steps: 15 })
    await page.mouse.up()
    await page.waitForTimeout(3000)
  }
  await drag(0, 175)
  await page.screenshot({ path: 'test-results/rope-free.png' })
  expect(await hiddenPoints(page)).toBe(0)
  await drag(0, -215)
  await page.screenshot({ path: 'test-results/rope-back.png' })
  expect(await hiddenPoints(page)).toBe(0)
  await app.close()
})
