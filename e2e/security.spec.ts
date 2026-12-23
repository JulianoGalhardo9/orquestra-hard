import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { launch, sandbox } from './helpers'

let app: ElectronApplication
let page: Page
let project: string

test.beforeAll(async () => {
  const box = await sandbox()
  project = box.project
  await writeFile(join(project, 'secret.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="5" height="5"/>')
  ;({ app, page } = await launch(box.home, project))
})

test.afterAll(async () => {
  await app.close()
})

test('the window has its own origin and cannot reach files, shares or sites', async () => {
  expect(await page.evaluate(() => location.origin)).toBe('orquestra://app')
  const file = pathToFileURL(join(project, 'secret.svg')).href
  // Only this computer: nothing leaves it even if a block fails.
  const blocked = await page.evaluate(async (urls) => {
    const loads = (src: string) =>
      new Promise<boolean>((done) => {
        const image = new Image()
        image.onload = () => done(true)
        image.onerror = () => done(false)
        image.src = src
      })
    const violations: string[] = []
    document.addEventListener('securitypolicyviolation', (e) => violations.push(e.blockedURI))
    const images = []
    for (const url of urls) images.push(await loads(url))
    const fetched = await fetch('https://127.0.0.1/x').then(() => true, () => false)
    await new Promise((done) => setTimeout(done, 300)) // the events come a moment later
    return { images, fetched, violations }
  }, [file, 'file://127.0.0.1/none/x.png', 'https://127.0.0.1/x.png'])
  expect(blocked).toMatchObject({ images: [false, false, false], fetched: false })
  // Refused by the policy, not just unreachable. Files are refused before it, with no event.
  expect(blocked.violations).toEqual(expect.arrayContaining(['https://127.0.0.1/x.png', 'https://127.0.0.1/x']))
})

test('the page has no Node, no new windows and no permissions', async () => {
  const seen = await page.evaluate(async () => ({
    node: ['require', 'process', 'module'].filter((name) => name in window),
    opened: window.open('http://127.0.0.1/') !== null,
    notifications: await Notification.requestPermission(),
    microphone: await navigator.mediaDevices.getUserMedia({ audio: true }).then(() => 'allowed', () => 'refused'),
  }))
  expect(seen).toEqual({ node: [], opened: false, notifications: 'denied', microphone: 'refused' })
  expect(app.windows()).toHaveLength(1)
})

test('a note shows no image and tells where its links go', async () => {
  await page.getByRole('button', { name: 'Nova nota' }).click()
  await page
    .getByRole('textbox', { name: 'Texto de Nota 1' })
    .fill('![plano](//127.0.0.1/none/x.png) [banco](https://example.com/golpe) [x](javascript:alert(1)) <img src=x onerror=alert(1)>')
  await page.keyboard.press('Escape')
  const note = page.locator('.react-flow__node-note')
  await expect(note).toContainText('[imagem: plano]')
  await expect(note.locator('img')).toHaveCount(0)
  await expect(note.getByRole('link', { name: 'banco' })).toHaveAttribute('title', 'https://example.com/golpe')
  expect(await note.locator('a').evaluateAll((links) => links.some((a) => (a as HTMLAnchorElement).href.startsWith('javascript:')))).toBe(false)
  await page.screenshot({ path: 'test-results/security-note.png' })
})

// Last: Playwright keeps waiting for a navigation the app refused.
test('the page cannot leave the app', async () => {
  await page.evaluate(() => {
    location.href = 'http://127.0.0.1/'
  })
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => location.href)).toBe('orquestra://app/index.html')
})
