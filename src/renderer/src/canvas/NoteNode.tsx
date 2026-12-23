import { useCallback, useEffect, useRef, useState } from 'react'
import type { NodeProps } from '@xyflow/react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { NOTE_MIN, type NoteFlowNode } from '@/store/nodes'
import { useWorkspace } from '@/store/workspace'
import { NodeFrame } from './NodeFrame'

const SAVE_DELAY_MS = 400

function NoteGlyph() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" className="text-accent" aria-hidden="true">
      <path d="M2 1.5 H10 V10.5 H2 Z M4 4.5 H8 M4 7 H8" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  )
}

export function NoteNode({ id, data, selected }: NodeProps<NoteFlowNode>) {
  const workspaceId = useWorkspace((s) => s.meta?.id ?? '')
  const removeNode = useWorkspace((s) => s.removeNode)
  const [body, setBody] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [editing, setEditing] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; body: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    void window.orq.note.read(workspaceId, id).then((text) => {
      if (cancelled) return
      setBody(text)
      setLoaded(true)
      // A brand-new note opens ready for typing.
      if (!text) setEditing(true)
    })
    return () => {
      cancelled = true
    }
  }, [workspaceId, id])

  // An agent wrote this note: show it, unless the user is in the middle of typing.
  useEffect(
    () =>
      window.orq.note.onChanged(({ noteId }) => {
        if (noteId !== id || pending.current) return
        void window.orq.note.read(workspaceId, id).then(setBody)
      }),
    [workspaceId, id],
  )

  const write = useCallback(
    (text: string) => {
      window.orq.note
        .write(workspaceId, id, text)
        .then(() => setSaveError(false))
        .catch(() => setSaveError(true))
    },
    [workspaceId, id],
  )

  const flush = useCallback(() => {
    if (!pending.current) return
    clearTimeout(pending.current.timer)
    write(pending.current.body)
    pending.current = null
  }, [write])

  // Unsaved text is written when the node goes away.
  useEffect(() => flush, [flush])

  const change = (text: string) => {
    setBody(text)
    if (pending.current) clearTimeout(pending.current.timer)
    pending.current = { body: text, timer: setTimeout(flush, SAVE_DELAY_MS) }
  }

  const stopEditing = () => {
    flush()
    setEditing(false)
  }

  return (
    <NodeFrame
      id={id}
      selected={selected}
      minWidth={NOTE_MIN.width}
      minHeight={NOTE_MIN.height}
      kind={
        <>
          <NoteGlyph />
          Nota
        </>
      }
      name={data.name}
      meta={saveError ? 'não salva' : editing ? 'editando' : ''}
      closeLabel="Remover nota"
      confirmClose={body.trim() ? `Remover ${data.name}? O texto será apagado.` : null}
      onClose={() => removeNode(id)}
    >
      {editing ? (
        <textarea
          className="nodrag nowheel nopan absolute inset-0 h-full w-full resize-none bg-transparent p-3 font-mono text-[13px] leading-relaxed text-fg outline-none placeholder:text-faint"
          value={body}
          placeholder="Escreva em markdown…"
          aria-label={`Texto de ${data.name}`}
          autoFocus
          onChange={(e) => change(e.target.value)}
          onBlur={stopEditing}
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.currentTarget.blur()
          }}
        />
      ) : (
        <div
          className={`markdown absolute inset-0 select-text overflow-auto p-3 ${selected ? 'nowheel' : ''}`}
          onDoubleClick={() => setEditing(true)}
          title="Clique duas vezes para editar"
        >
          {loaded && !body.trim() ? (
            <p className="text-faint">Nota vazia. Clique duas vezes para escrever.</p>
          ) : (
            <Markdown
              remarkPlugins={[remarkGfm]}
              components={{
                // Agents write notes: an image would reach a server just by being shown.
                img: ({ alt }) => <span className="text-faint">[imagem: {alt || 'sem descrição'}]</span>,
                a: ({ href, children }) => (
                  // The title tells where it really goes, whatever the text says.
                  <a href={href} title={href} target="_blank" rel="noreferrer">
                    {children}
                  </a>
                ),
              }}
            >
              {body}
            </Markdown>
          )}
        </div>
      )}
    </NodeFrame>
  )
}
