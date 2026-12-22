/** Wire format between `orq` and the app: one JSON object per line, one request per connection. */
export type BusRequest = { token: string } & (
  | { command: 'peers' }
  | { command: 'send'; to: string; body: string }
  | { command: 'ask'; to: string; body: string; timeoutMs: number }
  | { command: 'reply'; id: string; body: string }
  | { command: 'create'; role: string; name?: string; body: string; isolated: boolean; timeoutMs: number }
  | { command: 'note-read'; name: string }
  | { command: 'note-write'; name: string; body: string }
  | { command: 'hook'; event: string; payload: unknown }
)

export type BusResponse = { ok: true; output: string } | { ok: false; error: string }
