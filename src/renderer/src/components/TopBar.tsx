import type { ReactNode } from 'react'

/** Four-point spark: the only decorative use of `signal`. */
function Spark() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M5 0 L6 4 L10 5 L6 6 L5 10 L4 6 L0 5 L4 4 Z" fill="#FF5A1F" />
    </svg>
  )
}

/** Room for the window controls: traffic lights on the left (macOS), overlay buttons on the right (Windows). */
const CONTROLS_PADDING = window.orq.platform === 'darwin' ? 'pl-20 pr-3' : 'pl-3 pr-[144px]'

export function TopBar({ project, children }: { project?: string; children?: ReactNode }) {
  return (
    <header className={`app-drag flex h-10 shrink-0 items-center gap-2 border-b border-line bg-bg ${CONTROLS_PADDING}`}>
      <Spark />
      <span className="text-ui font-semibold tracking-tight">Orquestra Hard</span>
      {project && (
        <>
          <span className="text-faint" aria-hidden="true">
            /
          </span>
          <span className="truncate text-ui text-muted">{project}</span>
        </>
      )}
      {children && <div className="app-no-drag ml-auto flex shrink-0 items-center gap-2">{children}</div>}
    </header>
  )
}
