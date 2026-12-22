import type { ReactNode } from 'react'
import logo from '../../../../resources/icon.svg'

/** Room for the window controls: traffic lights on the left (macOS), overlay buttons on the right (Windows). */
const CONTROLS_PADDING = window.orq.platform === 'darwin' ? 'pl-20 pr-3' : 'pl-3 pr-[144px]'

export function TopBar({ project, children }: { project?: string; children?: ReactNode }) {
  return (
    <header className={`app-drag flex h-10 shrink-0 items-center gap-2 border-b border-line bg-bg ${CONTROLS_PADDING}`}>
      <img src={logo} alt="" width={30} height={30} draggable={false} className="shrink-0" />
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
