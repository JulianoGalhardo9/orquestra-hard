import { useId } from 'react'
import type { Adapter } from '@shared/workspace'

/** Simplified marks, drawn here so nothing is downloaded. Each one only identifies its CLI. */
export function AgentLogo({ adapter, size = 24 }: { adapter: Adapter; size?: number }) {
  const gradient = useId()
  const svg = { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true } as const

  switch (adapter) {
    case 'claude':
      return (
        <svg {...svg} fill="none" stroke="#D97757" strokeWidth="2" strokeLinecap="round">
          {[0, 33, 65, 92, 125, 158, 182, 214, 248, 275, 305, 334].map((angle, i) => (
            <path key={angle} d={`M12 12 V${i % 2 ? 3.6 : 1.8}`} transform={`rotate(${angle} 12 12)`} />
          ))}
        </svg>
      )
    case 'codex':
      return (
        <svg {...svg} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
          {[0, 60, 120, 180, 240, 300].map((angle) => (
            <path key={angle} d="M8.2 10 V5.6 a3.8 3.8 0 0 1 7.3 -1.4" strokeLinecap="round" transform={`rotate(${angle} 12 12)`} />
          ))}
        </svg>
      )
    case 'gemini':
      return (
        <svg {...svg}>
          <defs>
            <linearGradient id={gradient} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#4285F4" />
              <stop offset="0.6" stopColor="#9B72CB" />
              <stop offset="1" stopColor="#D96570" />
            </linearGradient>
          </defs>
          <path fill={`url(#${gradient})`} d="M12 1 C13 7.5 16.5 11 23 12 C16.5 13 13 16.5 12 23 C11 16.5 7.5 13 1 12 C7.5 11 11 7.5 12 1 Z" />
        </svg>
      )
    case 'opencode':
      return (
        <svg {...svg} fill="currentColor">
          <path fillRule="evenodd" d="M5 2 H19 V22 H5 Z M9 6 V18 H15 V6 Z" />
          <path opacity="0.4" d="M9 11 H15 V18 H9 Z" />
        </svg>
      )
    case 'shell':
      return (
        <svg {...svg} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="4" width="20" height="16" rx="3" />
          <path d="M6.5 9 L10 12 L6.5 15 M12.5 15.5 H17" />
        </svg>
      )
  }
}
