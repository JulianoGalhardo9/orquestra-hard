import { useCallback, useEffect, useState } from 'react'
import type { FileEntry } from '@shared/ipc'
import { errorMessage } from '@/lib/errors'

const STORAGE_KEY = 'orq.files.open'

function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true" className={`shrink-0 transition-transform duration-200 ${open ? 'rotate-90' : ''}`}>
      <path d="M2.5 1 L6 4 L2.5 7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Glyph({ folder }: { folder: boolean }) {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${folder ? 'text-fg' : 'text-faint'}`}>
      {folder ? <path d="M1.5 3 H5.5 L7 4.5 H12.5 V11.5 H1.5 Z" /> : <path d="M3 1.5 H8.5 L11 4 V12.5 H3 Z M8.5 1.5 V4 H11" />}
    </svg>
  )
}

/** One folder's contents, read when it opens. `version` changes to read it again. */
function Folder({ workspaceId, path, depth, version }: { workspaceId: string; path: string; depth: number; version: number }) {
  const [entries, setEntries] = useState<FileEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    let cancelled = false
    window.orq.files
      .list(workspaceId, path)
      .then((found) => {
        if (cancelled) return
        setEntries(found)
        setError(null)
      })
      .catch((e) => !cancelled && setError(errorMessage(e, 'Não foi possível ler a pasta.')))
    return () => {
      cancelled = true
    }
  }, [workspaceId, path, version])

  const toggle = (name: string) =>
    setOpen((current) => {
      const next = new Set(current)
      if (!next.delete(name)) next.add(name)
      return next
    })

  const indent = { paddingLeft: 12 + depth * 14 }
  if (error) return <p role="alert" className="py-1 pr-3 text-meta text-muted" style={indent}>{error}</p>
  if (entries?.length === 0) return <p className="py-1 text-meta text-faint" style={indent}>Pasta vazia</p>

  return (
    <ul>
      {entries?.map(({ name, folder }) => {
        const child = path ? `${path}/${name}` : name
        const expanded = open.has(name)
        return (
          <li key={name}>
            {folder ? (
              <button
                type="button"
                aria-expanded={expanded}
                className="flex h-7 w-full items-center gap-1.5 pr-3 text-left text-ui hover:bg-fg/5"
                style={indent}
                onClick={() => toggle(name)}
              >
                <Chevron open={expanded} />
                <Glyph folder />
                <span className="truncate">{name}</span>
              </button>
            ) : (
              <div className="flex h-7 items-center gap-1.5 pr-3 text-ui text-muted" style={indent} title={child}>
                <span className="w-2 shrink-0" />
                <Glyph folder={false} />
                <span className="truncate">{name}</span>
              </div>
            )}
            {folder && expanded && <Folder workspaceId={workspaceId} path={child} depth={depth + 1} version={version} />}
          </li>
        )
      })}
    </ul>
  )
}

/** The project's folders and files, on the left. It collapses to a thin strip. */
export function FileSidebar({ workspaceId, project }: { workspaceId: string; project: string }) {
  const [open, setOpen] = useState(() => localStorage.getItem(STORAGE_KEY) !== 'false')
  const [version, setVersion] = useState(0)
  const refresh = useCallback(() => setVersion((v) => v + 1), [])

  // Agents change files while the user is elsewhere.
  useEffect(() => {
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [refresh])

  const toggle = () => {
    localStorage.setItem(STORAGE_KEY, String(!open))
    setOpen(!open)
  }

  const collapse = (
    <button
      type="button"
      className="grid size-7 shrink-0 place-items-center rounded-full text-muted transition-colors duration-200 hover:bg-fg/10 hover:text-fg"
      aria-label={open ? 'Recolher arquivos' : 'Mostrar arquivos'}
      title={open ? 'Recolher arquivos' : 'Mostrar arquivos'}
      aria-expanded={open}
      onClick={toggle}
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
        <rect x="1.5" y="2" width="11" height="10" rx="2" />
        <path d="M5.5 2 V12" />
      </svg>
    </button>
  )

  if (!open) return <aside className="flex w-10 shrink-0 justify-center border-r border-line bg-bg pt-2">{collapse}</aside>

  return (
    <aside aria-label="Arquivos do projeto" className="flex w-60 shrink-0 flex-col border-r border-line bg-bg">
      <div className="flex h-11 shrink-0 items-center gap-1 pl-3 pr-1.5">
        <span className="mr-auto truncate text-ui font-semibold" title={project}>
          {project}
        </span>
        <button
          type="button"
          className="grid size-7 shrink-0 place-items-center rounded-full text-muted transition-colors duration-200 hover:bg-fg/10 hover:text-fg"
          aria-label="Atualizar arquivos"
          title="Atualizar arquivos"
          onClick={refresh}
        >
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 7 A5 5 0 1 1 10.5 3.4 M10.8 1.2 V3.7 H8.3" />
          </svg>
        </button>
        {collapse}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pb-3">
        <Folder workspaceId={workspaceId} path="" depth={0} version={version} />
      </div>
    </aside>
  )
}
