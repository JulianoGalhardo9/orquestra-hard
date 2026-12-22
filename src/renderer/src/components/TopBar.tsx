import type { ReactNode } from 'react'
import logo from '../../../../resources/icon.svg'

/** Room for the window controls: traffic lights on the left (macOS), overlay buttons on the right (Windows). */
const CONTROLS_PADDING = window.orq.platform === 'darwin' ? 'pl-20 pr-3' : 'pl-3 pr-[144px]'

export function TopBar({ project, onHome, children }: { project?: string; onHome(): void; children?: ReactNode }) {
  return (
    <header className={`app-drag flex h-10 shrink-0 items-center gap-2 border-b border-line bg-bg ${CONTROLS_PADDING}`}>
      <button
        type="button"
        title="Ir para a tela inicial"
        className="app-no-drag -ml-1 flex h-8 shrink-0 items-center gap-2 rounded-lg pl-1 pr-2 transition-colors duration-200 hover:bg-fg/10"
        onClick={onHome}
      >
        <img src={logo} alt="" width={30} height={30} draggable={false} className="shrink-0" />
        <span className="text-ui font-semibold tracking-tight">Orquestra Hard</span>
      </button>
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
