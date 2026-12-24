import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { claudeArgs, claudeExecutable, hasClaudeSession, isAtLeast, isInheritedClaudeSessionVar, parseVersion } from './claude'

const id = '6f1c2b8e-3d4a-4f5b-9c6d-7e8f9a0b1c2d'
let config: string

beforeEach(async () => {
  config = await mkdtemp(join(tmpdir(), 'orq-claude-'))
})
afterEach(async () => {
  await rm(config, { recursive: true, force: true })
})

describe('claude adapter', () => {
  it('starts a new session until a transcript exists', async () => {
    const env = { CLAUDE_CONFIG_DIR: config }
    expect(await hasClaudeSession(id, env)).toBe(false)
    await mkdir(join(config, 'projects', '-Users-me-project'), { recursive: true })
    await writeFile(join(config, 'projects', '-Users-me-project', `${id}.jsonl`), '')
    expect(await hasClaudeSession(id, env)).toBe(true)
  })

  it('builds argument lists, never a shell string', () => {
    expect(claudeArgs(id, 'Claude 1', false)).toEqual(['--session-id', id, '--name', 'Claude 1'])
    expect(claudeArgs(id, 'Claude 1', true)).toEqual(['--resume', id, '--name', 'Claude 1'])
  })
})

describe.runIf(process.platform === 'win32')('claudeExecutable', () => {
  it('never starts the .cmd of npm, only the program next to it', async () => {
    const env = { PATH: config, PATHEXT: '.EXE;.CMD' }
    await writeFile(join(config, 'claude.cmd'), '')
    await expect(claudeExecutable(env)).rejects.toThrow(/versão nativa/)
    const bin = join(config, 'node_modules', '@anthropic-ai', 'claude-code', 'bin')
    await mkdir(bin, { recursive: true })
    await writeFile(join(bin, 'claude.exe'), '')
    expect(await claudeExecutable(env)).toBe(join(bin, 'claude.exe'))
  })
})

describe('isInheritedClaudeSessionVar', () => {
  it('drops session markers and tokens from a parent Claude Code', () => {
    for (const key of ['CLAUDECODE', 'CLAUDE_CODE_CHILD_SESSION', 'CLAUDE_CODE_MESSAGING_TOKEN', 'CLAUDE_CODE_SESSION_ID', 'CLAUDE_PID']) {
      expect(isInheritedClaudeSessionVar(key)).toBe(true)
    }
  })

  it('keeps user configuration', () => {
    for (const key of ['CLAUDE_CONFIG_DIR', 'ANTHROPIC_API_KEY', 'PATH', 'HOME']) {
      expect(isInheritedClaudeSessionVar(key)).toBe(false)
    }
  })
})

describe('Claude Code version', () => {
  it('reads the version out of `claude --version`', () => {
    expect(parseVersion('2.1.308 (Claude Code)\n')).toBe('2.1.308')
    expect(parseVersion('command not found')).toBeNull()
  })

  it('compares part by part, not as text', () => {
    expect(isAtLeast('2.1.335', '2.1.335')).toBe(true)
    expect(isAtLeast('2.1.1000', '2.1.335')).toBe(true)
    expect(isAtLeast('2.1.308', '2.1.335')).toBe(false)
    expect(isAtLeast('3.0.0', '2.9.999')).toBe(true)
  })
})
