import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { access, copyFile, mkdir, readdir, readFile, rm } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import type { ChangedFile, WorktreeChanges } from '@shared/ipc'
import { findExecutable } from '../platform'

const MAX_BUFFER = 256 * 1024 * 1024
/** Longest diff sent to the window. Bringing changes always uses the whole of it. */
const MAX_DIFF = 400_000

class GitError extends Error {}

interface GitOptions {
  env?: Record<string, string>
  input?: Buffer
}

/** Runs git with an argument list, never through a shell. */
async function git(cwd: string, args: string[], { env, input }: GitOptions = {}): Promise<Buffer> {
  // Resolved from the PATH: on Windows a bare name would also match a `git.exe` inside the project.
  const file = await findExecutable('git')
  if (!file) throw new GitError('O git não está instalado.')
  const clean = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
  return new Promise((done, fail) => {
    const child = execFile(
      file,
      ['-c', 'core.longpaths=true', '-c', 'core.quotepath=false', ...args],
      { cwd, env: { ...clean, LC_ALL: 'C', GIT_TERMINAL_PROMPT: '0', ...env }, maxBuffer: MAX_BUFFER, encoding: 'buffer', windowsHide: true },
      (error, stdout, stderr) => {
        if (error) fail(new GitError(stderr.toString().trim() || error.message))
        else done(stdout)
      },
    )
    // git may refuse a patch before reading all of it.
    child.stdin?.on('error', () => {})
    child.stdin?.end(input)
  })
}

const text = async (cwd: string, args: string[], options?: GitOptions) => (await git(cwd, args, options)).toString().trim()

const exists = (path: string) => access(path).then(() => true, () => false)

/**
 * One git worktree per isolated agent, under `~/.orquestra/worktrees/`. It has no branch, so
 * nothing shows up in the user's repository. `refs/orquestra/<node>` holds the tree the agent
 * started from, or the last one brought to the project: what differs from it is pending.
 */
export class Worktrees {
  constructor(private readonly home: string) {}

  dir(workspaceId: string, nodeId: string): string {
    // Short names: Windows still limits path length for many tools.
    return join(this.home, 'worktrees', workspaceId.slice(0, 8), nodeId.slice(0, 8))
  }

  /** A project can isolate agents when it is in a git repository that has a commit. */
  async supported(project: string): Promise<boolean> {
    return git(project, ['rev-parse', '--verify', '--quiet', 'HEAD^{tree}']).then(() => true, () => false)
  }

  /** Creates the agent's copy the first time; returns the folder where it works. */
  async ensure(project: string, workspaceId: string, nodeId: string): Promise<string> {
    // One call for both answers: starting git takes a while on Windows.
    const [head, prefix = ''] = await text(project, ['rev-parse', 'HEAD^{tree}', '--show-prefix']).then(
      (out) => out.split('\n').map((line) => line.trim()),
      () => {
        throw new Error('Para trabalhar numa cópia separada, o projeto precisa de um repositório git com pelo menos um commit.')
      },
    )
    const dir = this.dir(workspaceId, nodeId)
    if (!(await exists(join(dir, '.git')))) {
      await mkdir(join(dir, '..'), { recursive: true })
      // Twice forced: the folder may be registered from before, but was deleted by hand.
      await git(project, ['worktree', 'add', '--force', '--detach', dir, 'HEAD'])
      await git(project, ['update-ref', ref(nodeId), head!])
    }
    // The project may be a folder inside the repository.
    const cwd = resolve(dir, prefix)
    await mkdir(cwd, { recursive: true })
    return cwd
  }

  /** Deletes what `remove` had to leave behind in an earlier run. */
  async sweep(): Promise<void> {
    const root = join(this.home, 'worktrees')
    for (const workspace of await readdir(root).catch(() => [] as string[])) {
      for (const name of await readdir(join(root, workspace)).catch(() => [] as string[])) {
        const dir = join(root, workspace, name)
        if (!(await exists(join(dir, '.git')))) await erase(dir).catch(() => {})
      }
    }
  }

  async changes(workspaceId: string, nodeId: string): Promise<WorktreeChanges> {
    const dir = this.dir(workspaceId, nodeId)
    if (!(await exists(join(dir, '.git')))) return { tree: '', files: [], diff: '', truncated: false }
    const [tree, base] = await Promise.all([snapshot(dir), text(dir, ['rev-parse', '--verify', ref(nodeId)])])
    if (tree === base) return { tree, files: [], diff: '', truncated: false }
    const range = ['--no-ext-diff', '--no-textconv', '--no-renames', '--no-color', base, tree]
    const [names, counts, diff] = await Promise.all([
      text(dir, ['diff', '--name-status', '-z', ...range]),
      text(dir, ['diff', '--numstat', '-z', ...range]),
      git(dir, ['diff', ...range]).then(String),
    ])
    return { tree, files: parseFiles(names, counts), diff: diff.slice(0, MAX_DIFF), truncated: diff.length > MAX_DIFF }
  }

  /**
   * Applies the changes to the project's files, without committing. All or nothing: when any
   * part does not fit, the project stays as it was. `tree` is what the user looked at.
   */
  async bring(project: string, workspaceId: string, nodeId: string, tree: string): Promise<void> {
    const dir = this.dir(workspaceId, nodeId)
    const base = await text(dir, ['rev-parse', '--verify', ref(nodeId)])
    const patch = await git(dir, ['diff', '--binary', '--full-index', '--no-ext-diff', '--no-textconv', '--no-renames', '--no-color', base, tree])
    if (patch.length) {
      const root = await text(project, ['rev-parse', '--show-toplevel'])
      try {
        await git(root, ['apply', '--whitespace=nowarn', '-'], { input: patch })
      } catch (error) {
        const files = conflicts(error instanceof Error ? error.message : '')
        throw new Error(
          files.length
            ? `Nada foi trazido. O projeto mudou nos mesmos pontos em: ${files.join(', ')}.`
            : 'Nada foi trazido. As mudanças não se encaixam no projeto atual.',
          { cause: error },
        )
      }
    }
    await git(dir, ['update-ref', ref(nodeId), tree])
  }

  /** Puts the copy back to where it had no pending changes. Ignored files stay. */
  async discard(workspaceId: string, nodeId: string, tree: string): Promise<void> {
    const dir = this.dir(workspaceId, nodeId)
    await expectTree(dir, tree)
    await git(dir, ['add', '--all'])
    await git(dir, ['read-tree', '--reset', '-u', ref(nodeId)])
  }

  /** Fails when the copy has something the user has not seen. Call it with the agent closed. */
  async check(workspaceId: string, nodeId: string, tree: string): Promise<void> {
    const dir = this.dir(workspaceId, nodeId)
    if (await exists(join(dir, '.git'))) await expectTree(dir, tree)
  }

  /** Deletes the copy, after `check`. Nobody has to wait for it: `sweep` finishes what is left. */
  async remove(project: string, workspaceId: string, nodeId: string): Promise<void> {
    const dir = this.dir(workspaceId, nodeId)
    // Where git registers this copy. Only this entry goes, never the user's other worktrees.
    const admin = await adminDir(dir).catch(() => '')
    if (admin && basename(dirname(admin)) === 'worktrees') await rm(admin, { recursive: true, force: true })
    await erase(dir)
    await git(project, ['update-ref', '-d', ref(nodeId)]).catch(() => {})
  }
}

const ref = (nodeId: string) => `refs/orquestra/${nodeId}`

/** Where git keeps the state of a worktree: its `.git` is a file that points there. */
async function adminDir(dir: string): Promise<string> {
  const target = /^gitdir: (.+)$/m.exec(await readFile(join(dir, '.git'), 'utf8'))?.[1]
  if (!target) throw new Error('A cópia do agente está incompleta.')
  return resolve(dir, target.trim())
}

/** The folder as a git tree, new files included, without touching the agent's own index. */
async function snapshot(dir: string): Promise<string> {
  const index = join(await adminDir(dir), 'index')
  const temporary = `${index}.orq-${randomUUID()}`
  const env = { GIT_INDEX_FILE: temporary }
  try {
    await copyFile(index, temporary)
    await git(dir, ['add', '--all'], { env })
    return await text(dir, ['write-tree'], { env })
  } finally {
    await rm(temporary, { force: true })
  }
}

async function expectTree(dir: string, tree: string): Promise<void> {
  if ((await snapshot(dir)) !== tree) {
    throw new Error('O agente mudou mais arquivos desde que você abriu esta janela. Confira a lista de novo.')
  }
}

/**
 * Deletes a folder without following links, such as a shared node_modules. A program may still
 * sit in it, like a helper the agent left running: what stays is deleted at the next launch.
 */
async function erase(dir: string): Promise<void> {
  // Without it the folder is no longer a copy, so `sweep` knows it can go.
  await rm(join(dir, '.git'), { force: true, maxRetries: 10, retryDelay: 100 })
  try {
    await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  } catch {
    const left = await readdir(dir).catch(() => [] as string[])
    await Promise.all(left.map((name) => rm(join(dir, name), { recursive: true, force: true }).catch(() => {})))
  }
}

/** Both lists come from the same diff, so they have the same files in the same order. */
function parseFiles(names: string, counts: string): ChangedFile[] {
  const lines = counts.split('\0').filter(Boolean).map((line) => line.split('\t'))
  const fields = names.split('\0').filter(Boolean)
  const files: ChangedFile[] = []
  for (let i = 0; i + 1 < fields.length; i += 2) {
    const [added, deleted] = lines[i / 2] ?? []
    files.push({
      path: fields[i + 1]!,
      status: fields[i] === 'A' ? 'added' : fields[i] === 'D' ? 'deleted' : 'modified',
      // Binary files have no line counts.
      added: Number(added) || 0,
      deleted: Number(deleted) || 0,
    })
  }
  return files
}

function conflicts(stderr: string): string[] {
  const found = stderr.split('\n').map(
    (line) =>
      /^error: patch failed: (.+):\d+$/.exec(line)?.[1] ??
      /^error: (.+): (?:already exists in working directory|No such file or directory|patch does not apply)$/.exec(line)?.[1],
  )
  return [...new Set(found.filter((f): f is string => Boolean(f)))]
}
