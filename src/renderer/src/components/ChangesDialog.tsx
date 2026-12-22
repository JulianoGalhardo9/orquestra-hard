import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ChangedFile, WorktreeChanges } from '@shared/ipc'
import { errorMessage } from '@/lib/errors'

const STATUS: Record<ChangedFile['status'], string> = { added: 'novo', modified: 'alterado', deleted: 'apagado' }

function lineClass(line: string): string {
  if (line.startsWith('diff --git')) return 'mt-4 font-semibold text-fg first:mt-0'
  if (line.startsWith('@@')) return 'text-faint'
  if (line.startsWith('+++') || line.startsWith('---')) return 'text-faint'
  if (line.startsWith('+')) return 'diff-added'
  if (line.startsWith('-')) return 'diff-deleted'
  return 'text-muted'
}

interface Props {
  workspaceId: string
  nodeId: string
  name: string
  /** Opened by the close button: the agent and its copy go away at the end. */
  closing: boolean
  onClose(): void
  onRemoved(): void
}

/** What an isolated agent changed: review it, bring it to the project or throw it away. */
export function ChangesDialog({ workspaceId, nodeId, name, closing, onClose, onRemoved }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [changes, setChanges] = useState<WorktreeChanges | null>(null)
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState('')
  const [discarding, setDiscarding] = useState(false)

  const refresh = useCallback(
    () =>
      window.orq.worktree
        .changes(workspaceId, nodeId)
        .then(setChanges, (e) => setMessage(errorMessage(e, 'Não foi possível ler as mudanças.')))
        .finally(() => setBusy(false)),
    [workspaceId, nodeId],
  )

  useEffect(() => {
    ref.current?.showModal()
    void refresh()
  }, [refresh])

  const act = async (action: (tree: string) => Promise<void>, done: string) => {
    if (!changes) return
    setBusy(true)
    setMessage('')
    setDiscarding(false)
    try {
      await action(changes.tree)
      setMessage(done)
    } catch (error) {
      setMessage(errorMessage(error, 'Não foi possível concluir.'))
    }
    await refresh()
  }

  const target = (tree: string) => ({ workspaceId, nodeId, tree })
  const bring = () => act((tree) => window.orq.worktree.bring(target(tree)), 'Mudanças trazidas para o projeto, sem commit.')
  const discard = () => act((tree) => window.orq.worktree.discard(target(tree)), 'Mudanças descartadas.')
  const remove = () =>
    act(async (tree) => {
      await window.orq.worktree.remove(target(tree))
      onRemoved()
    }, '')

  const files = changes?.files ?? []
  const pending = files.length > 0

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby="changes-title"
      className="app-no-drag m-auto h-[min(680px,calc(100vh-32px))] w-[960px] max-w-[calc(100vw-32px)] overflow-hidden rounded-2xl border border-line-strong bg-surface p-0 text-fg backdrop:bg-black/60"
      onClose={onClose}
      // React events cross the portal: keep keys away from the canvas node.
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="flex h-full flex-col">
        <header className="flex items-baseline gap-3 border-b border-line px-5 py-4">
          <h2 id="changes-title" className="truncate text-panel font-semibold">
            {closing ? `Encerrar ${name}` : `Mudanças de ${name}`}
          </h2>
          {changes && (
            <span className="shrink-0 text-meta tabular-nums text-muted">
              {files.length} {files.length === 1 ? 'arquivo' : 'arquivos'}
            </span>
          )}
        </header>

        {pending ? (
          <div className="grid min-h-0 flex-1 grid-cols-[280px_1fr]">
            <ul aria-label="Arquivos mudados" className="overflow-y-auto border-r border-line bg-bg py-2">
              {files.map((file) => (
                <li key={file.path} className="flex items-baseline gap-2 px-4 py-1 text-meta" title={file.path}>
                  {/* Long paths keep their end, where the file name is. */}
                  <span className="min-w-0 flex-1 truncate text-left text-fg [direction:rtl]">
                    <bdi>{file.path}</bdi>
                  </span>
                  <span className="shrink-0 tabular-nums text-faint">
                    {STATUS[file.status]}
                    {file.added + file.deleted > 0 && ` +${file.added} −${file.deleted}`}
                  </span>
                </li>
              ))}
            </ul>
            <div
              tabIndex={0}
              role="region"
              aria-label="Diferenças"
              className="select-text overflow-auto p-4 font-mono text-meta leading-5"
            >
              {changes!.diff.split('\n').map((line, i) => (
                <div key={i} className={`w-max min-w-full whitespace-pre ${lineClass(line)}`}>
                  {line || ' '}
                </div>
              ))}
              {changes!.truncated && <p className="mt-4 text-muted">Diferença longa demais: o resto não aparece aqui, mas será trazido.</p>}
            </div>
          </div>
        ) : (
          <p className="grid flex-1 place-items-center text-ui text-muted">
            {changes ? 'Nenhuma mudança pendente.' : busy ? 'Lendo as mudanças…' : ''}
          </p>
        )}

        <footer className="flex items-center gap-2 border-t border-line px-5 py-3">
          <p role="status" className="mr-auto min-w-0 pr-3 text-meta text-fg">
            {discarding
              ? `Descartar ${files.length === 1 ? 'a mudança neste arquivo' : `as mudanças nos ${files.length} arquivos`}? Não dá para desfazer.`
              : message}
          </p>
          <button type="button" className="btn-secondary" onClick={() => (discarding ? setDiscarding(false) : onClose())}>
            {discarding ? 'Voltar' : closing ? 'Cancelar' : 'Fechar'}
          </button>
          {discarding ? (
            <button type="button" className="btn-primary" disabled={busy} onClick={() => void (closing ? remove() : discard())}>
              {closing ? 'Descartar e encerrar' : 'Descartar mudanças'}
            </button>
          ) : (
            <>
              {pending && (
                <>
                  <button type="button" className="btn-secondary" disabled={busy} onClick={() => setDiscarding(true)}>
                    Descartar
                  </button>
                  <button type="button" className="btn-primary" disabled={busy} onClick={() => void bring()}>
                    Trazer para o projeto
                  </button>
                </>
              )}
              {closing && changes && !pending && (
                <button type="button" className="btn-primary" disabled={busy} onClick={() => void remove()}>
                  Encerrar terminal
                </button>
              )}
            </>
          )}
        </footer>
      </div>
    </dialog>,
    document.body,
  )
}
