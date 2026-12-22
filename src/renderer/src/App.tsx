import { useEffect, useState } from 'react'
import { MotionConfig } from 'framer-motion'
import { ReactFlowProvider } from '@xyflow/react'
import type { Workspace } from '@shared/workspace'
import { Canvas } from './canvas/Canvas'
import { CanvasActions } from './canvas/CanvasActions'
import { FileSidebar } from './components/FileSidebar'
import { TopBar } from './components/TopBar'
import { Welcome } from './components/Welcome'
import { errorMessage } from './lib/errors'
import { connectRuntime } from './store/runtime'
import { flushSave, useWorkspace } from './store/workspace'

export function App() {
  const meta = useWorkspace((s) => s.meta)
  const load = useWorkspace((s) => s.load)
  const close = useWorkspace((s) => s.close)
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

  const leave = () => {
    flushSave()
    close()
  }

  return (
    <MotionConfig reducedMotion="user">
      <ReactFlowProvider>
        <div className="flex h-full flex-col">
          <TopBar project={meta?.name}>
            {meta && (
              <>
                <CanvasActions />
                <button type="button" className="btn-secondary" onClick={leave}>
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
          <div className="flex min-h-0 flex-1">
            {meta && <FileSidebar key={meta.id} workspaceId={meta.id} project={meta.name} />}
            <main className="relative min-w-0 flex-1">
              {meta ? (
                <Canvas key={meta.id} />
              ) : booting ? null : (
                <>
                  {bootError && (
                    <p role="alert" className="absolute inset-x-0 top-4 text-center text-ui">
                      {bootError}
                    </p>
                  )}
                  <Welcome onOpen={(workspace: Workspace) => load(workspace)} />
                </>
              )}
            </main>
          </div>
        </div>
      </ReactFlowProvider>
    </MotionConfig>
  )
}
