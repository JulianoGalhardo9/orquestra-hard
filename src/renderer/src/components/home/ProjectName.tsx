import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '@/lib/motion'

const WORDS = ['Orquestra', 'Hard']
/** Time the spark takes from one letter to the next. */
const BEAT_MS = 75
const SPRING = 'cubic-bezier(0.34, 1.7, 0.5, 1)'

/** One letter answers the baton. */
function play(letter: HTMLElement, delay = 0): void {
  letter.animate(
    [
      { transform: 'translateY(0) rotate(0)' },
      { transform: 'translateY(-0.16em) rotate(-3deg)', offset: 0.3, easing: SPRING },
      { transform: 'translateY(0) rotate(0)' },
    ],
    { duration: 620, delay, easing: 'ease-out' },
  )
}

/**
 * The project's name, conducted by its spark: it leaps from letter to letter like a baton and
 * each one answers. `beat` plays it again; the first time the letters come in with it.
 */
export function ProjectName({ beat }: { beat: number }) {
  const rootRef = useRef<HTMLHeadingElement>(null)
  const sparkRef = useRef<SVGSVGElement>(null)
  const entered = useRef(false)

  useEffect(() => {
    const root = rootRef.current
    const spark = sparkRef.current
    if (!root || !spark || prefersReducedMotion()) return
    let cancelled = false
    // Positions are only right with the real font.
    void document.fonts.ready.then(() => {
      if (cancelled) return
      const letters = [...root.querySelectorAll<HTMLElement>('[data-letter]')]
      const rest = { x: spark.getBoundingClientRect().left, y: spark.getBoundingClientRect().top }
      const size = spark.getBoundingClientRect().width
      const stops = letters.map((letter) => {
        const box = letter.getBoundingClientRect()
        return { x: box.left + box.width / 2 - size / 2 - rest.x, y: box.top - size * 0.35 - rest.y }
      })
      const hop = size * 0.9
      const path = stops.flatMap((stop, i) => {
        const next = stops[i + 1] ?? { x: 0, y: 0 }
        return [
          { transform: `translate(${stop.x}px, ${stop.y}px) rotate(${i * 45}deg)`, easing: 'ease-out' },
          {
            transform: `translate(${(stop.x + next.x) / 2}px, ${Math.min(stop.y, next.y) - hop}px) rotate(${i * 45 + 22}deg)`,
            easing: 'ease-in',
          },
        ]
      })
      const turns = Math.ceil((letters.length * 45) / 90) * 90
      spark.animate([...path, { transform: `translate(0, 0) rotate(${turns}deg)` }], { duration: letters.length * BEAT_MS })

      letters.forEach((letter, i) => {
        if (!entered.current) {
          letter.animate([{ opacity: 0, transform: 'translateY(0.35em)' }, { opacity: 1, transform: 'none' }], {
            duration: 700,
            delay: i * BEAT_MS,
            easing: SPRING,
            fill: 'backwards',
          })
        } else play(letter, i * BEAT_MS)
      })
      entered.current = true
    })
    return () => {
      cancelled = true
    }
  }, [beat])

  return (
    <h1 ref={rootRef} aria-label={WORDS.join(' ')} className="text-[clamp(52px,6vw,84px)] font-bold leading-[0.98] tracking-[-0.045em]">
      {WORDS.map((word, w) => (
        <span key={word} aria-hidden="true" className="block whitespace-nowrap">
          {[...word].map((letter, i) => (
            <span
              key={i}
              data-letter
              className="inline-block origin-bottom"
              onPointerEnter={(e) => !prefersReducedMotion() && play(e.currentTarget)}
            >
              {letter}
            </span>
          ))}
          {w === WORDS.length - 1 && (
            <svg ref={sparkRef} viewBox="0 0 24 24" className="ml-[0.1em] inline-block size-[0.34em] align-baseline">
              <path fill="#FF5A1F" d="M12 0 C13 7.5 16.5 11 24 12 C16.5 13 13 16.5 12 24 C11 16.5 7.5 13 0 12 C7.5 11 11 7.5 12 0 Z" />
            </svg>
          )}
        </span>
      ))}
    </h1>
  )
}
