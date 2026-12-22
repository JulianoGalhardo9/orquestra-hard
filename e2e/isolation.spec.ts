import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { launch, sandbox } from './helpers'

const alive = (pid: number) => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

test('an isolated terminal works in its own copy, and its changes come only when asked', async () => {
  test.setTimeout(90_000)
  const { home, project } = await sandbox()
  const git = (...args: string[]) => execFileSync('git', args, { cwd: project, encoding: 'utf8' }).trim()
  git('init', '-q')
  await writeFile(join(project, 'a.txt'), 'original\n')
  git('add', '-A')
  git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'first')

  const { app, page } = await launch(home, project)
  try {
    await page.getByRole('button', { name: 'Novo terminal' }).click()
    await page.getByText(/^Terminal padrão$/).click()
    await page.getByLabel('Trabalhar numa cópia separada').check()
    await page.waitForTimeout(400)
    await page.screenshot({ path: 'test-results/isolated-new.png' })
    await page.getByRole('button', { name: 'Criar terminal' }).click()
    await expect(page.getByText('Em execução')).toBeVisible({ timeout: 20_000 })
    await page.waitForTimeout(1500)
    await page.locator('.xterm-screen').click()
    // PowerShell's `>` writes UTF-16, which git shows as binary.
    const to = process.platform === 'win32' ? '| Set-Content -Encoding ascii' : '>'
    await page.keyboard.type(`echo agente ${to} a.txt; echo novo ${to} b.txt`)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(1500)
    expect(await readFile(join(project, 'a.txt'), 'utf8')).toContain('original')

    await page.getByRole('button', { name: 'Mudanças' }).click()
    const files = page.getByRole('list', { name: 'Arquivos mudados' })
    await expect(files.getByRole('listitem')).toHaveCount(2, { timeout: 15_000 })
    await expect(page.getByRole('region', { name: 'Diferenças' })).toContainText('+agente')
    await page.screenshot({ path: 'test-results/isolated-changes.png' })
    await page.getByRole('button', { name: 'Trazer para o projeto' }).click()
    await expect(page.getByText('Mudanças trazidas')).toBeVisible({ timeout: 15_000 })
    expect(existsSync(join(project, 'b.txt'))).toBe(true)
    await page.getByRole('button', { name: 'Fechar', exact: true }).click()

    // Closing with something pending lists it and asks.
    await page.locator('.xterm-screen').click()
    await page.keyboard.type('echo mais > c.txt')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(1500)
    await page.getByRole('button', { name: 'Encerrar terminal' }).click()
    await expect(files).toContainText('c.txt', { timeout: 15_000 })
    await page.getByRole('button', { name: 'Descartar', exact: true }).click()
    await page.getByRole('button', { name: 'Descartar e encerrar' }).click()
    await expect(page.locator('.react-flow__node-terminal')).toHaveCount(0, { timeout: 20_000 })
    expect(existsSync(join(project, 'c.txt'))).toBe(false)
    expect(git('worktree', 'list').split('\n')).toHaveLength(1)
  } finally {
    await app.close()
  }
})

test('closing the app leaves no process of its terminals running', async () => {
  const { home, project } = await sandbox()
  const { app, page } = await launch(home, project)
  await page.getByRole('button', { name: 'Novo terminal' }).click()
  await page.getByText(/^Terminal padrão$/).click()
  await page.getByRole('button', { name: 'Criar terminal' }).click()
  await expect(page.getByText('Em execução')).toBeVisible({ timeout: 15_000 })
  await page.waitForTimeout(1500)
  await page.locator('.xterm-screen').click()
  // A program that starts another, like an agent running a dev server.
  await writeFile(
    join(project, 'tree.cjs'),
    `const { spawn } = require('node:child_process')
const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore', windowsHide: true })
require('node:fs').writeFileSync('pids.json', JSON.stringify([process.ppid, process.pid, child.pid]))
setInterval(() => {}, 1000)`,
  )
  await page.keyboard.type('node tree.cjs')
  await page.keyboard.press('Enter')
  await expect.poll(() => existsSync(join(project, 'pids.json')), { timeout: 10_000 }).toBe(true)
  await page.waitForTimeout(300)
  const pids = JSON.parse(await readFile(join(project, 'pids.json'), 'utf8')) as number[]
  expect(pids.map(alive)).toEqual([true, true, true])
  await app.close()
  await expect.poll(() => pids.map(alive), { timeout: 10_000 }).toEqual([false, false, false])
})
