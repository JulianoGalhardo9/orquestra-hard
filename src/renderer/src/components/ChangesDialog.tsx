import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { ChangedFile, WorktreeChanges } from '@shared/ipc'
import { revealHidden } from '@shared/text'
import { errorMessage } from '@/lib/errors'
import { useWorkspace } from '@/store/workspace'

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
  /** The copy could not be read or deleted: closing must still be possible. */
  const [failed, setFailed] = useState(false)
  /** The user chose to close before the reading ended: it goes on once nothing is found pending. */
  const leavingRef = useRef(false)
  const [closingNow, setClosingNow] = useState(false)
  const [discarding, setDiscarding] = useState(false)

  const refresh = useCallback(
    () =>
      window.orq.worktree
        .changes(workspaceId, nodeId)
        .then(
          (found) => {
            setChanges(found)
            return found
          },
          (e) => {
          setFailed(true)
          setMessage(errorMessage(e, 'Não foi possível ler as mudanças.'))
            return null
          },
        )
        .finally(() => setBusy(false)),
    [workspaceId, nodeId],
  )

  const removeRef = useRef<(tree: string) => void>(() => {})
  useEffect(() => {
    ref.current?.showModal()
    void refresh().then((found) => {
      if (!leavingRef.current) return
      leavingRef.current = false
      if (found && !found.files.length) removeRef.current(found.tree)
      else setClosingNow(false)
    })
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
      setFailed(true)
      setMessage(errorMessage(error, 'Não foi possível concluir.'))
    }
    await refresh()
  }

  const target = (tree: string) => ({ workspaceId, nodeId, tree })
  const bring = () => act((tree) => window.orq.worktree.bring(target(tree)), 'Mudanças trazidas para o projeto, sem commit.')
  const discard = () => act((tree) => window.orq.worktree.discard(target(tree)), 'Mudanças descartadas.')
  // The terminal goes at once; the main process closes the agent and deletes the copy behind it.
  const remove = (tree: string) => {
    window.orq.worktree.remove(target(tree)).catch((error) =>
      useWorkspace.setState({ notice: `${name} foi encerrado. ${errorMessage(error, 'Não foi possível apagar a cópia dele.')}` }),
    )
    onRemoved()
  }

  // Reading the copy takes a moment, so the choice to close never waits for it.
  const leave = () => {
    if (changes) return remove(changes.tree)
    leavingRef.current = true
    setClosingNow(true)
  }

  useEffect(() => {
    removeRef.current = remove
  })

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
                <li key={file.path} className="flex items-baseline gap-2 px-4 py-1 text-meta" title={revealHidden(file.path)}>
                  {/* Long paths keep their end, where the file name is. */}
                  <span className="min-w-0 flex-1 truncate text-left text-fg [direction:rtl]">
                    <bdi>{revealHidden(file.path)}</bdi>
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
              {revealHidden(changes!.diff).split('\n').map((line, i) => (
                <div key={i} className={`w-max min-w-full whitespace-pre ${lineClass(line)}`}>
                  {line || ' '}
                </div>
              ))}
              {changes!.truncated && <p className="mt-4 text-muted">Diferença longa demais: o resto não aparece aqui, mas será trazido.</p>}
            </div>
          </div>
        ) : (
          <p className="grid flex-1 place-items-center text-ui text-muted">
            {closingNow
              ? 'Encerrando…'
              : changes
                ? 'Nenhuma mudança pendente.'
                : busy
                  ? closing
                    ? 'Conferindo se há mudanças pendentes. Você já pode encerrar: se houver alguma, ela aparece aqui antes.'
                    : 'Lendo as mudanças…'
                  : ''}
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
            <button type="button" className="btn-primary" disabled={busy} onClick={() => (closing ? leave() : void discard())}>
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
              {closing && failed && (
                <button type="button" className="btn-secondary" disabled={busy} onClick={onRemoved}>
                  Encerrar e manter a cópia
                </button>
              )}
              {closing && !pending && !(failed && !changes) && (
                <button type="button" className="btn-primary" disabled={closingNow} autoFocus onClick={leave}>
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
