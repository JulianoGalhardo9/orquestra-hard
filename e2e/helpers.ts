import { mkdir, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test'

/**
 * A throwaway app home and project folder, so tests never touch the real ~/.orquestra.
 * ORQ_E2E_ROOT puts it inside a folder Claude Code already trusts: on macOS the temp folder is
 * outside the user's home, so a real Claude would stop at its trust prompt.
 */
export async function sandbox(): Promise<{ home: string; project: string }> {
  const base = process.env.ORQ_E2E_ROOT ?? process.env.ORQ_E2E_RUN ?? tmpdir()
  await mkdir(base, { recursive: true })
  const root = await mkdtemp(join(base, 'orq-e2e-'))
  const project = join(root, 'demo-project')
  await mkdir(project)
  return { home: join(root, 'home'), project }
}

/** Set ORQ_E2E_APP to an installed or unpacked executable to test it instead of the build in out/. */
const packaged = process.env.ORQ_E2E_APP

export async function launch(home: string, project?: string, env: Record<string, string> = {}): Promise<{ app: ElectronApplication; page: Page }> {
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
  const app = await electron.launch({ args, executablePath: packaged, env: { ...process.env, ORQ_HOME: home, ...env } })
  const page = await app.firstWindow()
  return { app, page }
}

export const zoomLabel = (page: Page) => page.getByTitle('Voltar para 100%')

/** What the terminals show. xterm draws text, so it can be read at any zoom. */
export const screenText = (page: Page) => page.locator('.xterm-rows')

/** A terminal node by the name in its header. Its screen may show other names, e.g. a sender's. */
export const terminalNode = (page: Page, name: string) =>
  page.locator('.react-flow__node-terminal').filter({ has: page.locator('.node-drag-handle').getByText(name, { exact: true }) })

/** Gives a terminal the keyboard at the current zoom, or at 100% when it is too small. */
export async function useTerminal(page: Page, name: string) {
  const use = page.getByRole('button', { name: `Usar ${name}`, exact: true })
  if (await use.isVisible()) await use.click()
  else await terminalNode(page, name).locator('.xterm-screen').click()
  await page.waitForTimeout(500)
}

/** Turns the wheel over the empty canvas; negative zooms in. */
export async function wheel(page: Page, amount: number) {
  await page.mouse.move(280, 300) // right of the file bar
  await page.mouse.wheel(0, amount)
  await page.waitForTimeout(400)
}
