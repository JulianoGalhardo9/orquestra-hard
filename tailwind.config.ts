import type { Config } from 'tailwindcss'

/** Theme colors are CSS variables in RGB channels, so `.theme-light` flips them in place. */
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`

export default {
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: v('bg'),
        fg: v('fg'),
        muted: v('muted'),
        faint: v('faint'),
        surface: v('surface'),
        /** Per-role accent, set through `--accent` on the node (neutral by default). */
        accent: v('accent'),
        canvas: 'rgb(var(--canvas) / <alpha-value>)',
        line: 'rgb(var(--fg) / 0.1)',
        'line-strong': 'rgb(var(--fg) / 0.2)',
        /** Means only "needs you". Never for buttons, links or decoration. */
        signal: '#FF5A1F',
      },
      fontFamily: {
        sans: ['"Sora Variable"', 'Sora', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', '"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      /** Tool scale, not the portfolio's site scale. */
      fontSize: {
        meta: ['12px', { lineHeight: '16px' }],
        ui: ['13px', { lineHeight: '18px' }],
        panel: ['15px', { lineHeight: '20px' }],
        eyebrow: ['11px', { lineHeight: '14px', letterSpacing: '0.14em' }],
        hero: ['40px', { lineHeight: '1.05', letterSpacing: '-0.035em' }],
      },
      borderRadius: {
        node: '12px',
      },
      transitionTimingFunction: {
        'expo-out': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'in-out-quart': 'cubic-bezier(0.76, 0, 0.24, 1)',
      },
    },
  },
  plugins: [],
} satisfies Config
