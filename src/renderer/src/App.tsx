import { MotionConfig } from 'framer-motion'
import { ReactFlowProvider } from '@xyflow/react'
import { Canvas } from './canvas/Canvas'
import { TopBar } from './components/TopBar'

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ReactFlowProvider>
        <div className="flex h-full flex-col">
          <TopBar />
          <main className="relative min-h-0 flex-1">
            <Canvas />
          </main>
        </div>
      </ReactFlowProvider>
    </MotionConfig>
  )
}
