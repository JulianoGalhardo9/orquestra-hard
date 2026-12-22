import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ROLES } from '@shared/roles'
import { createRope, ropePath, STEP, stepRope, type Point, type Rope } from '@/canvas/rope'
import { StatusDot } from '@/components/StatusDot'
import { prefersReducedMotion, transition } from '@/lib/motion'
import { sceneAt, STEPS, type Actor, type Scene } from './story'

/** Drawn at this size and scaled to the room there is. */
const STAGE = { width: 660, height: 590 }

const CARDS: Record<Actor, { x: number; y: number; width: number; height: number }> = {
  lead: { x: 208, y: 0, width: 300, height: 112 },
  dev: { x: 0, y: 206, width: 330, height: 172 },
  reviewer: { x: 386, y: 206, width: 274, height: 132 },
  tester: { x: 221, y: 474, width: 274, height: 112 },
}

type Follower = Exclude<Actor, 'lead'>

/** Every line leaves the Lead. Tight enough to reach its dot from above and never swing behind another card. */
const LINES: Record<Follower, { a: Point; b: Point; slack: number }> = {
  dev: { a: { x: 208, y: 56 }, b: { x: 130, y: 206 }, slack: 0.5 },
  reviewer: { a: { x: 508, y: 56 }, b: { x: 586, y: 206 }, slack: 0.5 },
  tester: { a: { x: 358, y: 112 }, b: { x: 358, y: 474 }, slack: 0.2 },
}
const FOLLOWERS = Object.keys(LINES) as Follower[]

const KEYWORDS = /\b(export|async|function|const|await|if|return)\b/

function Line({ text, code }: { text: string; code: boolean }) {
  if (!code) return <>{text}</>
  return text.split(KEYWORDS).map((part, i) => (
    <span key={i} className={KEYWORDS.test(part) ? 'text-accent' : undefined}>
      {part}
    </span>
  ))
}

/** Writes the lines letter by letter; mounted again for each new scene. */
function Lines({ scene, code, lasts }: { scene: Scene; code: boolean; lasts: number }) {
  const total = scene.lines.join('').length
  const [written, setWritten] = useState(scene.typing && !prefersReducedMotion() ? 0 : total)

  useEffect(() => {
    if (!scene.typing || prefersReducedMotion()) return
    const start = performance.now()
    // Finished a little before the step ends.
    const speed = total / Math.min(lasts * 0.85, total * 45)
    const timer = setInterval(() => {
      const count = Math.min(total, Math.round((performance.now() - start) * speed))
      setWritten(count)
      if (count === total) clearInterval(timer)
    }, 30)
    return () => clearInterval(timer)
  }, [scene, total, lasts])

  const starts = scene.lines.map((_, i) => scene.lines.slice(0, i).join('').length)
  return scene.lines.map((line, i) => {
    const shown = line.slice(0, Math.max(0, written - starts[i]!))
    const cursor = written < total && written >= starts[i]! && written < starts[i]! + line.length
    return (
      <div key={i} className="h-5 whitespace-pre">
        <Line text={shown} code={code} />
        {cursor && <span className="ml-px inline-block h-3.5 w-[7px] translate-y-0.5 bg-accent" />}
      </div>
    )
  })
}

function Card({ actor, scene, step, index }: { actor: Actor; scene: Scene; step: number; index: number }) {
  const { x, y, width, height } = CARDS[actor]
  // A new scene starts writing again; one that merely stays keeps its text.
  const key = scene.typing ? step : 'written'
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...transition.enter, delay: 0.25 + index * 0.12 }}
      className={`absolute flex flex-col overflow-hidden rounded-node border bg-surface transition-colors duration-300 role-${actor} ${
        scene.state === 'working' ? 'border-accent/70' : 'border-line-strong'
      }`}
      style={{ left: x, top: y, width, height }}
    >
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-line px-3">
        <span className="size-2 rounded-full bg-accent" />
        <span className="text-meta font-semibold">{ROLES[actor].name}</span>
        <span className="ml-auto">
          <StatusDot status={scene.state} />
        </span>
      </div>
      <div className="flex-1 bg-black px-3 py-2 font-mono text-[12px] leading-5 text-fg/90">
        <Lines key={key} scene={scene} code={actor === 'dev'} lasts={STEPS[step]!.lasts} />
      </div>
    </motion.div>
  )
}

/** Where a message is along a rope, from 0 to 1. */
function pointAt({ points }: Rope, t: number): Point {
  const at = Math.min(Math.max(t, 0), 1) * (points.length - 1)
  const i = Math.min(Math.floor(at), points.length - 2)
  const [p, q] = [points[i]!, points[i + 1]!]
  return { x: p.x + (q.x - p.x) * (at - i), y: p.y + (q.y - p.y) * (at - i) }
}

/** The same ropes as the canvas. A message makes the one it travels on swing. */
function Ropes({ step }: { step: number }) {
  const paths = useRef<Partial<Record<Follower, SVGPathElement | null>>>({})
  const pulses = useRef<Partial<Record<Follower, SVGCircleElement | null>>>({})
  const ropes = useRef<Record<Follower, Rope> | null>(null)
  const sent = useRef({ step: 0, at: 0 })

  useEffect(() => {
    sent.current = { step, at: performance.now() }
    for (const { from, to } of STEPS[step]!.messages ?? []) {
      const rope = ropes.current?.[(from === 'lead' ? to : from) as Follower]
      if (!rope || prefersReducedMotion()) continue
      const side = step % 2 ? 1 : -1
      rope.points.forEach((p, i) => (p.px -= side * 2.6 * Math.sin((Math.PI * i) / (rope.points.length - 1))))
    }
  }, [step])

  useEffect(() => {
    const all = Object.fromEntries(FOLLOWERS.map((id) => [id, createRope(LINES[id].a, LINES[id].b)])) as Record<Follower, Rope>
    ropes.current = all
    const advance = () => FOLLOWERS.forEach((id) => stepRope(all[id], LINES[id].a, LINES[id].b, LINES[id].slack))
    const draw = (now: number) => {
      const { step: current, at } = sent.current
      const { messages = [], lasts } = STEPS[current]!
      for (const id of FOLLOWERS) {
        paths.current[id]?.setAttribute('d', ropePath(all[id]))
        const pulse = pulses.current[id]
        const message = messages.find((m) => m.from === id || m.to === id)
        pulse?.setAttribute('opacity', message ? '1' : '0')
        if (!message || !pulse) continue
        const t = Math.min(1, (now - at) / (lasts * 0.92))
        const eased = t * t * (3 - 2 * t)
        const { x, y } = pointAt(all[id], message.from === 'lead' ? eased : 1 - eased)
        pulse.setAttribute('cx', String(x))
        pulse.setAttribute('cy', String(y))
      }
    }

    if (prefersReducedMotion()) {
      for (let i = 0; i < 600; i++) advance()
      draw(0)
      return
    }
    let frame = 0
    let last = performance.now()
    let owed = 0
    const loop = (now: number) => {
      // Same speed on any screen, and no leap after the window was hidden.
      owed += Math.min((now - last) / 1000, 0.05)
      last = now
      for (; owed >= STEP; owed -= STEP) advance()
      draw(now)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])

  const messages = STEPS[step]!.messages ?? []
  return (
    <svg className="absolute inset-0 overflow-visible" width={STAGE.width} height={STAGE.height}>
      {FOLLOWERS.map((id) => {
        const message = messages.find((m) => m.from === id || m.to === id)
        return (
          <g key={id} className={`role-${message?.from ?? 'none'}`}>
            <path
              ref={(el) => void (paths.current[id] = el)}
              fill="none"
              strokeWidth="2"
              strokeLinecap="round"
              className={`transition-[stroke] duration-300 ${message ? 'stroke-accent' : 'stroke-fg/50'}`}
            />
            <circle ref={(el) => void (pulses.current[id] = el)} r="5" opacity="0" className="edge-pulse" />
          </g>
        )
      })}
    </svg>
  )
}

function Ends() {
  return (
    <svg className="absolute inset-0 overflow-visible" width={STAGE.width} height={STAGE.height}>
      {FOLLOWERS.flatMap((id) =>
        [LINES[id].a, LINES[id].b].map(({ x, y }, i) => <circle key={`${id}${i}`} cx={x} cy={y} r="4" className="fill-fg stroke-canvas" strokeWidth="2" />),
      )}
    </svg>
  )
}

/** A small team at work, drawn with the pieces of the real canvas. `onDone` marks the end of each job. */
export function Showcase({ onDone }: { onDone(): void }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  // Without motion it shows the end of the job.
  const [step, setStep] = useState(() => (prefersReducedMotion() ? STEPS.length - 1 : 0))

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const observer = new ResizeObserver(() =>
      setScale(Math.min(box.clientWidth / STAGE.width, box.clientHeight / STAGE.height, 1.15)),
    )
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (prefersReducedMotion()) return
    if (step === STEPS.length - 1) onDone()
    const timer = setTimeout(() => setStep((step + 1) % STEPS.length), STEPS[step]!.lasts)
    return () => clearTimeout(timer)
  }, [step, onDone])

  const scenes = sceneAt(step)
  return (
    <div ref={boxRef} aria-hidden="true" data-testid="showcase" data-step={step} className="grid h-full w-full place-items-center overflow-hidden">
      <div style={{ width: STAGE.width * scale, height: STAGE.height * scale }}>
        <div className="relative origin-top-left" style={{ ...STAGE, transform: `scale(${scale})` }}>
          <Ropes step={step} />
          {(Object.keys(CARDS) as Actor[]).map((actor, i) => (
            <Card key={actor} actor={actor} scene={scenes[actor]} step={step} index={i} />
          ))}
          <Ends />
        </div>
      </div>
    </div>
  )
}
