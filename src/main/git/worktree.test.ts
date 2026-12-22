import { execFile, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { describe, expect, it, vi } from 'vitest'
import { Worktrees } from './worktree'

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 })

const WS = 'abcdef0123456789'
const NODE = '11111111-2222-4333-8444-555555555555'

const run = promisify(execFile)
const read = (path: string) => readFile(path, 'utf8')

/** Each test has its own repository, so they can all run at once: git is slow to start on Windows. */
async function setup(autocrlf: 'true' | 'false' = 'false') {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'orq-git-')))
  const project = join(root, 'project')
  await mkdir(project)
  const git = async (...args: string[]) => (await run('git', args, { cwd: project })).stdout.trim()
  const trees = new Worktrees(join(root, 'home'))
  await git('init', '-q')
  await git('config', 'core.autocrlf', autocrlf)
  await git('config', 'user.name', 'Test')
  await git('config', 'user.email', 'test@example.com')
  const eol = autocrlf === 'true' ? '\r\n' : '\n'
  await writeFile(join(project, 'a.txt'), ['one', 'two', 'three', ''].join(eol))
  await writeFile(join(project, 'old.txt'), `bye${eol}`)
  await git('add', '-A')
  await git('commit', '-qm', 'first')
  return { project, git, trees, eol, dir: await trees.ensure(project, WS, NODE) }
}

describe.each(['false', 'true'] as const)('Worktrees with core.autocrlf=%s', (autocrlf) => {
  it.concurrent('starts clean, and brings edits, new, deleted and binary files without committing', async () => {
    const { project, git, trees, eol, dir } = await setup(autocrlf)
    expect((await trees.changes(WS, NODE)).files).toEqual([])
    const binary = Buffer.from([0, 1, 2, 255, 13, 10, 0])
    await writeFile(join(dir, 'a.txt'), ['one', 'TWO', 'three', ''].join(eol))
    await writeFile(join(dir, 'ação nova.txt'), `oi${eol}`)
    await writeFile(join(dir, 'b.bin'), binary)
    await rm(join(dir, 'old.txt'))

    const seen = await trees.changes(WS, NODE)
    expect(Object.fromEntries(seen.files.map((f) => [f.path, f.status]))).toEqual({
      'a.txt': 'modified',
      'ação nova.txt': 'added',
      'b.bin': 'added',
      'old.txt': 'deleted',
    })
    expect(seen.diff).toContain('+TWO')

    const head = await git('rev-parse', 'HEAD')
    await trees.bring(project, WS, NODE, seen.tree)
    expect(await read(join(project, 'a.txt'))).toBe(['one', 'TWO', 'three', ''].join(eol))
    expect(await readFile(join(project, 'b.bin'))).toEqual(binary)
    expect(existsSync(join(project, 'ação nova.txt'))).toBe(true)
    expect(existsSync(join(project, 'old.txt'))).toBe(false)
    expect(await git('rev-parse', 'HEAD')).toBe(head)
    expect(await git('diff', '--cached', '--name-only')).toBe('')
    expect((await trees.changes(WS, NODE)).files).toEqual([])
  })

  it.concurrent('brings only what is new the second time, commits of the agent included', async () => {
    const { project, trees, eol, dir } = await setup(autocrlf)
    await writeFile(join(dir, 'a.txt'), ['ONE', 'two', 'three', ''].join(eol))
    await trees.bring(project, WS, NODE, (await trees.changes(WS, NODE)).tree)
    await writeFile(join(dir, 'a.txt'), ['ONE', 'two', 'THREE', ''].join(eol))
    await run('git', ['commit', '-qam', 'agent'], { cwd: dir })
    const seen = await trees.changes(WS, NODE)
    expect(seen.diff).not.toContain('+ONE')
    await trees.bring(project, WS, NODE, seen.tree)
    expect(await read(join(project, 'a.txt'))).toBe(['ONE', 'two', 'THREE', ''].join(eol))
  })
})

describe('Worktrees', () => {
  it.concurrent('changes nothing in the project when one file conflicts', async () => {
    const { project, trees, dir } = await setup()
    await writeFile(join(dir, 'a.txt'), 'one\nagent\nthree\n')
    await writeFile(join(dir, 'new.txt'), 'x\n')
    await writeFile(join(project, 'a.txt'), 'one\nuser\nthree\n')
    const { tree } = await trees.changes(WS, NODE)
    await expect(trees.bring(project, WS, NODE, tree)).rejects.toThrow(/Nada foi trazido.*a\.txt/)
    expect(await read(join(project, 'a.txt'))).toBe('one\nuser\nthree\n')
    expect(existsSync(join(project, 'new.txt'))).toBe(false)
    expect((await trees.changes(WS, NODE)).files).toHaveLength(2)
  })

  it.concurrent('never overwrites a new file the user also created', async () => {
    const { project, trees, dir } = await setup()
    await writeFile(join(dir, 'new.txt'), 'agent\n')
    await writeFile(join(project, 'new.txt'), 'user\n')
    await expect(trees.bring(project, WS, NODE, (await trees.changes(WS, NODE)).tree)).rejects.toThrow(/new\.txt/)
    expect(await read(join(project, 'new.txt'))).toBe('user\n')
  })

  it.concurrent('discards what the user saw, and refuses when there is more', async () => {
    const { trees, dir } = await setup()
    await writeFile(join(dir, 'a.txt'), 'changed\n')
    const { tree } = await trees.changes(WS, NODE)
    await writeFile(join(dir, 'later.txt'), 'x\n')
    await expect(trees.discard(WS, NODE, tree)).rejects.toThrow(/mudou mais arquivos/)
    expect(existsSync(join(dir, 'later.txt'))).toBe(true)

    await trees.discard(WS, NODE, (await trees.changes(WS, NODE)).tree)
    expect(await read(join(dir, 'a.txt'))).toBe('one\ntwo\nthree\n')
    expect(existsSync(join(dir, 'later.txt'))).toBe(false)
  })

  it.concurrent('leaves no trace in the repository after removal, and can start again', async () => {
    const { project, git, trees, dir } = await setup()
    await writeFile(join(dir, 'a.txt'), 'changed\n')
    await expect(trees.check(WS, NODE, '0'.repeat(40))).rejects.toThrow(/mudou mais arquivos/)
    await trees.check(WS, NODE, (await trees.changes(WS, NODE)).tree)
    await trees.remove(project, WS, NODE)
    expect(existsSync(dir)).toBe(false)
    expect((await git('worktree', 'list')).split('\n')).toHaveLength(1)
    expect(await git('for-each-ref', 'refs/orquestra')).toBe('')
    expect(await git('status', '--porcelain')).toBe('')
    expect(await trees.ensure(project, WS, NODE)).toBe(dir)
  })

  it.concurrent('is removed even with a program inside, without touching other worktrees', async () => {
    const { project, git, trees, dir } = await setup()
    const mine = join(project, '..', 'mine')
    await git('worktree', 'add', '--detach', mine)
    await rm(mine, { recursive: true })
    const helper = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { cwd: dir, stdio: 'ignore' })
    try {
      await trees.remove(project, WS, NODE)
      expect(existsSync(join(dir, 'a.txt'))).toBe(false)
      const list = await git('worktree', 'list')
      expect(list).not.toContain('home')
      expect(list).toContain('mine')
    } finally {
      const gone = new Promise((done) => helper.once('exit', done))
      helper.kill()
      await gone
    }
    await trees.sweep()
    expect(existsSync(dir)).toBe(false)
  })

  it.concurrent('sweeping keeps the copies in use', async () => {
    const { trees, dir } = await setup()
    await trees.sweep()
    expect(existsSync(join(dir, 'a.txt'))).toBe(true)
  })

  it.concurrent('works from a folder inside the repository', async () => {
    const { project, git, trees } = await setup()
    await mkdir(join(project, 'app'))
    await writeFile(join(project, 'app', 'x.txt'), 'x\n')
    await git('add', '-A')
    await git('commit', '-qm', 'app')
    const other = '99999999-2222-4333-8444-555555555555'
    const inner = await trees.ensure(join(project, 'app'), WS, other)
    await writeFile(join(inner, 'x.txt'), 'y\n')
    await trees.bring(join(project, 'app'), WS, other, (await trees.changes(WS, other)).tree)
    expect(await read(join(project, 'app', 'x.txt'))).toBe('y\n')
  })

  it.concurrent('is not offered without a commit', async () => {
    const { trees } = await setup()
    const empty = await mkdtemp(join(tmpdir(), 'orq-empty-'))
    expect(await trees.supported(empty)).toBe(false)
    await expect(trees.ensure(empty, WS, NODE)).rejects.toThrow(/repositório git/)
  })
})
