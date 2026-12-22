import { mkdir, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test'

/** A throwaway app home and project folder, so tests never touch the real ~/.orquestra. */
export async function sandbox(): Promise<{ home: string; project: string }> {
  const root = await mkdtemp(join(tmpdir(), 'orq-e2e-'))
  const project = join(root, 'demo-project')
  await mkdir(project)
  return { home: join(root, 'home'), project }
}

/** Set ORQ_E2E_APP to an installed or unpacked executable to test it instead of the build in out/. */
const packaged = process.env.ORQ_E2E_APP

export async function launch(home: string, project?: string): Promise<{ app: ElectronApplication; page: Page }> {
  const args = [
    ...(packaged ? [] : ['.']),
    // Its own profile, never the one of the app the user has open.
    `--user-data-dir=${join(home, 'profile')}`,
    // A test window covered by another one must keep animating.
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
    ...(project ? [`--workspace=${project}`] : []),
  ]
  const app = await electron.launch({ args, executablePath: packaged, env: { ...process.env, ORQ_HOME: home } })
  const page = await app.firstWindow()
  return { app, page }
}

export const zoomLabel = (page: Page) => page.getByTitle('Voltar para 100%')

/** The terminal renders to a canvas, so tests read its text from the zoomed-out summary. */
export async function zoomOut(page: Page) {
  await page.mouse.move(280, 300) // empty canvas, right of the file bar
  for (let i = 0; i < 12; i++) await page.mouse.wheel(0, 300)
  await page.waitForTimeout(400)
}
