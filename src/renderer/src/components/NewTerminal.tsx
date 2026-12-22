import { useEffect, useRef, useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { ROLE_IDS, ROLES, type RoleId } from '@shared/roles'
import type { Adapter } from '@shared/workspace'
import { transition } from '@/lib/motion'
import { useWorkspace } from '@/store/workspace'
import { defaultName, nameTaken, type CanvasNode } from '@/store/nodes'
import { AgentLogo } from './AgentLogo'

const OPTIONS: { adapter: Adapter; title: string; detail: string }[] = [
  { adapter: 'claude', title: 'Claude', detail: 'Claude Code' },
  { adapter: 'codex', title: 'GPT', detail: 'Codex CLI' },
  { adapter: 'gemini', title: 'Gemini', detail: 'Gemini CLI' },
  { adapter: 'opencode', title: 'OpenCode', detail: 'Código aberto' },
  { adapter: 'shell', title: 'Terminal padrão', detail: 'Sem IA' },
]

interface Props {
  nodes: CanvasNode[]
  onCreate(adapter: Adapter, name: string, role?: RoleId, isolated?: boolean): void
  onClose(): void
}

/** Left: what runs. Right: who it will be, previewed as it is filled in. */
export function NewTerminal({ nodes, onCreate, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [installed, setInstalled] = useState<Adapter[] | null>(null)
  const [adapter, setAdapter] = useState<Adapter>('claude')
  const workspaceId = useWorkspace((s) => s.meta?.id ?? '')
  const [canIsolate, setCanIsolate] = useState(false)
  const [isolated, setIsolated] = useState(false)
  const [typed, setTyped] = useState('')
  const [chosenRole, setRole] = useState<RoleId | ''>('')

  useEffect(() => {
    ref.current?.showModal()
    void window.orq.agents.installed().then((found) => {
      setInstalled(found)
      // Never leave something that cannot start selected.
      setAdapter((current) => (found.includes(current) ? current : 'shell'))
    })
  }, [])

  useEffect(() => {
    void window.orq.worktree.supported(workspaceId).then(setCanIsolate, () => setCanIsolate(false))
  }, [workspaceId])

  // Only Claude receives the role instructions.
  const takesRole = adapter === 'claude'
  const role = takesRole && chosenRole ? chosenRole : undefined
  const suggestion = defaultName(adapter, nodes, role)
  const name = typed.trim() || suggestion
  // Agents address each other by name, so two cannot share one.
  const taken = nameTaken(name, nodes)
  const ready = installed?.includes(adapter) === true && !taken

  const summary = role
    ? ROLES[role].summary
    : takesRole
      ? 'Conversa com os agentes conectados a ele.'
      : adapter === 'shell'
        ? 'Abre na pasta do projeto.'
        : 'Pode enviar mensagens, mas ainda não recebe.'

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (ready) onCreate(adapter, name, role, isolated || undefined)
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="new-terminal-title"
      className="app-no-drag m-auto w-[760px] max-w-[calc(100vw-32px)] overflow-hidden rounded-2xl border border-line-strong bg-surface p-0 text-fg backdrop:bg-black/60"
      onClose={onClose}
      // Only a click on the backdrop itself closes.
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.form
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={transition.interaction}
        onSubmit={submit}
        className={`grid max-h-[calc(100vh-32px)] grid-cols-[232px_1fr] role-${role ?? 'none'}`}
      >
        <fieldset className="min-w-0 border-r border-line bg-bg p-3">
          <h2 id="new-terminal-title" className="px-3 pb-3 pt-2 text-panel font-semibold">
            Novo terminal
          </h2>
          <legend className="sr-only">O que vai rodar</legend>
          <div className="flex flex-col gap-1">
            {OPTIONS.map((option) => {
              const missing = installed !== null && !installed.includes(option.adapter)
              return (
                <label key={option.adapter} className="pick-row">
                  <input
                    type="radio"
                    name="adapter"
                    className="sr-only"
                    value={option.adapter}
                    checked={adapter === option.adapter}
                    disabled={installed === null || missing}
                    onChange={() => setAdapter(option.adapter)}
                  />
                  <AgentLogo adapter={option.adapter} size={20} />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-ui font-semibold">{option.title}</span>
                    <span className="truncate text-meta text-muted">{missing ? 'Não instalado' : option.detail}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <div className="flex min-h-[440px] min-w-0 flex-col overflow-y-auto p-6">
          <div className="flex items-center gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl border-2 border-accent/60 bg-accent/10 transition-colors duration-200">
              <AgentLogo adapter={adapter} size={28} />
            </span>
            <div className="min-w-0 flex-1">
              <input
                type="text"
                autoFocus
                aria-label="Nome"
                maxLength={80}
                value={typed}
                placeholder={suggestion}
                aria-invalid={taken}
                aria-describedby="new-terminal-hint"
                onChange={(e) => setTyped(e.target.value)}
                className="w-full border-b border-line-strong bg-transparent pb-1 text-[22px] font-bold leading-7 tracking-tight text-fg transition-colors duration-200 placeholder:text-faint hover:border-fg/40 focus:border-fg focus:outline-none"
              />
              <p id="new-terminal-hint" role="status" className="mt-1.5 truncate text-meta text-muted">
                {taken ? `Já existe "${name}" no canvas. Escolha outro nome.` : summary}
              </p>
            </div>
          </div>

          {takesRole && (
            <fieldset className="mt-6">
              <legend className="mb-2 text-ui font-semibold">Papel</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {ROLE_IDS.map((id) => (
                  <label key={id} className={`role-pick role-${id}`}>
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={chosenRole === id}
                      onChange={() => setRole(chosenRole === id ? '' : id)}
                    />
                    <span className="size-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                    <span className="truncate">{ROLES[id].name}</span>
                  </label>
                ))}
              </div>
              <p className="mt-2 text-meta text-faint">Opcional. Clique de novo para tirar.</p>
            </fieldset>
          )}

          <label className="pick-check mt-5">
            <input
              type="checkbox"
              className="mt-0.5 size-4 shrink-0"
              checked={isolated}
              disabled={!canIsolate}
              onChange={(e) => setIsolated(e.target.checked)}
            />
            <span>
              <span className="block text-ui font-semibold">Trabalhar numa cópia separada</span>
              <span className="block text-meta text-muted">
                {canIsolate
                  ? 'Parte do último commit. Você revisa as mudanças antes de trazer para o projeto.'
                  : 'Precisa de um projeto git com pelo menos um commit.'}
              </span>
            </span>
          </label>

          <div className="mt-auto flex justify-end gap-2 pt-6">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={!ready}>
              Criar terminal
            </button>
          </div>
        </div>
      </motion.form>
    </dialog>
  )
}
