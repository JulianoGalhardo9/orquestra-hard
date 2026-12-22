import { expect, test } from '@playwright/test'
import { launch, sandbox } from './helpers'

test('the start screen plays its story, and rests when motion is reduced', async () => {
  const { home, project } = await sandbox()
  // Opening it once puts the project in the recent list.
  let { app, page } = await launch(home, project)
  await expect(page.getByText('Canvas vazio')).toBeVisible()
  await page.waitForTimeout(600)
  await app.close()

  ;({ app, page } = await launch(home))
  const story = page.getByTestId('showcase')
  await expect(page.getByRole('heading', { name: 'Orquestra Hard' })).toBeVisible()
  await page.waitForTimeout(450)
  await page.screenshot({ path: 'test-results/home-name.png' })
  for (const step of ['1', '2', '6', '7', '8']) {
    await expect(story).toHaveAttribute('data-step', step, { timeout: 12_000 })
    await page.waitForTimeout(step === '2' ? 2500 : 450)
    await page.screenshot({ path: `test-results/home-${step}.png` })
  }

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await expect(story).toContainText('Pronto para você ver.')
  const at = await story.getAttribute('data-step')
  await page.waitForTimeout(1500)
  await expect(story).toHaveAttribute('data-step', at!)
  await page.screenshot({ path: 'test-results/home-still.png' })

  // The projects stay in reach in any window; the story only shows where it fits.
  for (const [width, height] of [[900, 600], [1100, 640], [1920, 1040]] as const) {
    await app.evaluate(({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0]!.setContentSize(size[0]!, size[1]!), [width, height])
    await page.waitForTimeout(500)
    await expect(page.getByRole('button', { name: 'Abrir projeto' })).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: /demo-project/ })).toBeInViewport({ ratio: 1 })
    await page.screenshot({ path: `test-results/home-${width}.png` })
  }

  await page.getByRole('button', { name: /demo-project/ }).click()
  await expect(page.getByText('Canvas vazio')).toBeVisible()
  await app.close()
})
