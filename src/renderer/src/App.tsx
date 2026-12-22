import { useCallback, useEffect, useState } from 'react'
import { MotionConfig } from 'framer-motion'
import { ReactFlowProvider } from '@xyflow/react'
import type { Workspace } from '@shared/workspace'
import { Canvas } from './canvas/Canvas'
import { CanvasActions } from './canvas/CanvasActions'
import { FileSidebar } from './components/FileSidebar'
import { Projects } from './components/Projects'
import { TopBar } from './components/TopBar'
import { Welcome } from './components/Welcome'
import { errorMessage } from './lib/errors'
import { connectRuntime, useRuntime } from './store/runtime'
import { flushSave, useWorkspace } from './store/workspace'

export function App() {
  const meta = useWorkspace((s) => s.meta)
  const load = useWorkspace((s) => s.load)
  const notice = useWorkspace((s) => s.notice)
  const saveError = useWorkspace((s) => s.saveError)
  const [booting, setBooting] = useState(true)
  const [bootError, setBootError] = useState<string | null>(null)

  // A folder passed on the command line opens straight away.
  useEffect(() => {
    window.orq.workspace
      .initial()
      .then((workspace) => workspace && load(workspace))
      .catch((e) => setBootError(errorMessage(e, 'Não foi possível abrir a pasta pedida.')))
      .finally(() => setBooting(false))
  }, [load])

  useEffect(() => connectRuntime(), [])

  useEffect(() => {
    window.addEventListener('beforeunload', flushSave)
    return () => window.removeEventListener('beforeunload', flushSave)
  }, [])

  // These screens open over the project, which stays as it is until another one is chosen.
  // With no project open, the start screen is what lies below.
  const [over, setOver] = useState<'home' | 'projects' | null>(null)
  const showProjects = () => {
    flushSave()
    setOver('projects')
  }
  const showHome = () => {
    flushSave()
    setOver(meta ? 'home' : null)
  }
  const goBack = useCallback(() => setOver(null), [])
  useEffect(() => {
    if (!over) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && goBack()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [over, goBack])
  const open = (workspace: Workspace) => {
    if (workspace.id !== meta?.id) {
      flushSave()
      load(workspace)
    }
    setOver(null)
  }
  // Going to an agent (Ctrl+J) leads back to the canvas.
  useEffect(() => useRuntime.subscribe((s, before) => s.focus !== before.focus && setOver(null)), [])

  return (
    <MotionConfig reducedMotion="user">
      <ReactFlowProvider>
        <div className="flex h-full flex-col">
          <TopBar project={meta?.name} onHome={showHome}>
            {over ? (
              <button type="button" className="btn-secondary" onClick={goBack}>
                {meta ? 'Voltar ao canvas' : 'Voltar ao início'}
              </button>
            ) : meta && (
              <>
                <CanvasActions />
                <button type="button" className="btn-secondary" onClick={showProjects}>
                  Projetos
                </button>
              </>
            )}
          </TopBar>
          {saveError && (
            <p role="alert" className="border-b border-line bg-bg px-4 py-2 text-meta text-fg">
              {saveError}
            </p>
          )}
          {notice && (
            <div role="alert" className="flex items-center gap-3 border-b border-line bg-bg px-4 py-2 text-meta text-fg">
              <span className="min-w-0 flex-1 select-text break-words">{notice}</span>
              <button type="button" className="btn-secondary shrink-0" onClick={() => useWorkspace.setState({ notice: null })}>
                Fechar aviso
              </button>
            </div>
          )}
          <div className="relative min-h-0 flex-1">
            <div className="flex h-full" inert={over !== null}>
            {meta && <FileSidebar key={meta.id} workspaceId={meta.id} project={meta.name} />}
            <main className="relative min-w-0 flex-1">
              {meta ? (
                <Canvas key={meta.id} />
              ) : booting || over ? null : (
                <>
                  {bootError && (
                    <p role="alert" className="absolute inset-x-0 top-4 text-center text-ui">
                      {bootError}
                    </p>
                  )}
                  <Welcome onOpen={open} onShowAll={showProjects} />
                </>
              )}
            </main>
            </div>
            {over && (
              <div className="absolute inset-0 z-30">
                {over === 'projects' ? <Projects onOpen={open} onBack={goBack} /> : <Welcome onOpen={open} onShowAll={showProjects} />}
              </div>
            )}
          </div>
        </div>
      </ReactFlowProvider>
    </MotionConfig>
  )
}
