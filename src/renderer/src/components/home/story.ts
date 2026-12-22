import type { AgentState } from '@shared/agents'
import type { RoleId } from '@shared/roles'

/** The start screen shows one small job going through a team of agents, over and over. */
export type Actor = Extract<RoleId, 'lead' | 'dev' | 'reviewer' | 'tester'>

export interface Scene {
  state: AgentState
  lines: string[]
  /** The lines are being written now, letter by letter. */
  typing?: boolean
}

export interface Step {
  /** Milliseconds until the next step. */
  lasts: number
  /** Messages on their way during this step. */
  messages?: { from: Actor; to: Actor }[]
  /** Only what changes; the others stay as they were. */
  scenes?: Partial<Record<Actor, Scene>>
}

const CODE = [
  'export async function login(form) {',
  '  const user = await find(form.email)',
  '  if (!user) return fail()',
  '  return session(user)',
  '}',
]

const idle: Scene = { state: 'idle', lines: [] }

export const STEPS: Step[] = [
  {
    lasts: 2300,
    scenes: {
      lead: { state: 'working', lines: ['Tarefa: tela de login.', 'Dev, pode começar.'], typing: true },
      dev: idle,
      reviewer: idle,
      tester: idle,
    },
  },
  { lasts: 950, messages: [{ from: 'lead', to: 'dev' }] },
  { lasts: 4300, scenes: { lead: { state: 'idle', lines: ['Esperando o Dev.'] }, dev: { state: 'working', lines: CODE, typing: true } } },
  { lasts: 950, messages: [{ from: 'dev', to: 'lead' }], scenes: { dev: { state: 'idle', lines: CODE } } },
  { lasts: 1500, scenes: { lead: { state: 'working', lines: ['Código pronto.', 'Revisor e Testes, confiram.'], typing: true } } },
  {
    lasts: 950,
    messages: [
      { from: 'lead', to: 'reviewer' },
      { from: 'lead', to: 'tester' },
    ],
  },
  {
    lasts: 3000,
    scenes: {
      lead: { state: 'idle', lines: ['Esperando os dois.'] },
      reviewer: { state: 'working', lines: ['login.ts lido.', 'Trata usuário inexistente.', 'Nenhum erro.'], typing: true },
      tester: { state: 'working', lines: ['✓ entra com a senha certa', '✓ recusa a senha errada'], typing: true },
    },
  },
  {
    lasts: 950,
    messages: [
      { from: 'reviewer', to: 'lead' },
      { from: 'tester', to: 'lead' },
    ],
    scenes: {
      reviewer: { state: 'idle', lines: ['login.ts lido.', 'Trata usuário inexistente.', 'Nenhum erro.'] },
      tester: { state: 'idle', lines: ['✓ entra com a senha certa', '✓ recusa a senha errada'] },
    },
  },
  { lasts: 4200, scenes: { lead: { state: 'idle', lines: ['Revisado e testado.', 'Pronto para você ver.'], typing: true } } },
]

/** What every agent shows at a step: the latest scene each one had. */
export function sceneAt(step: number): Record<Actor, Scene> {
  return Object.assign({}, ...STEPS.slice(0, step + 1).map(({ scenes }, i) =>
    // Something typed earlier is already written.
    Object.fromEntries(Object.entries(scenes ?? {}).map(([actor, scene]) => [actor, i === step ? scene : { ...scene, typing: false }])),
  )) as Record<Actor, Scene>
}
