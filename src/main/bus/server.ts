import { randomBytes } from 'node:crypto'
import { chmod, mkdir, rm } from 'node:fs/promises'
import { createServer, type Server, type Socket } from 'node:net'
import { join } from 'node:path'
import { z } from 'zod'
import type { BusRequest, BusResponse } from '@shared/bus'
import { busAddress, isWindows } from '../platform'

const MAX_REQUEST_BYTES = 1_000_000

const token = z.string().min(1).max(128)
const name = z.string().min(1).max(80)
const body = z.string().min(1).max(100_000)

export const busRequestSchema = z.discriminatedUnion('command', [
  z.object({ token, command: z.literal('peers') }),
  z.object({ token, command: z.literal('send'), to: name, body }),
  z.object({ token, command: z.literal('ask'), to: name, body, timeoutMs: z.number().int().min(1000).max(3_600_000) }),
  z.object({ token, command: z.literal('reply'), id: name, body }),
  z.object({
    token,
    command: z.literal('create'),
    role: name,
    name: name.optional(),
    body,
    isolated: z.boolean(),
    timeoutMs: z.number().int().min(1000).max(3_600_000),
  }),
  z.object({ token, command: z.literal('note-read'), name }),
  z.object({ token, command: z.literal('note-write'), name, body: z.string().max(1_000_000) }),
  z.object({ token, command: z.literal('hook'), event: name, payload: z.unknown() }),
])

export type BusHandler = (request: BusRequest, signal: AbortSignal) => Promise<BusResponse>

function serve(socket: Socket, handle: BusHandler): void {
  let buffer = ''
  let handled = false
  const gone = new AbortController()
  socket.setEncoding('utf8')
  socket.on('close', () => {
    if (!socket.writableEnded) gone.abort()
  })
  socket.on('error', () => socket.destroy())
  socket.on('data', (chunk: string) => {
    if (handled) return
    buffer += chunk
    if (buffer.length > MAX_REQUEST_BYTES) return socket.destroy()
    const end = buffer.indexOf('\n')
    if (end === -1) return
    handled = true
    const reply = (response: BusResponse) => socket.end(`${JSON.stringify(response)}\n`)
    let request: BusRequest
    try {
      request = busRequestSchema.parse(JSON.parse(buffer.slice(0, end))) as BusRequest
    } catch {
      return reply({ ok: false, error: 'Pedido inválido.' })
    }
    handle(request, gone.signal).then(reply, () => reply({ ok: false, error: 'O app não conseguiu atender o pedido.' }))
  })
}

/** Listens on a local socket or named pipe. No network port is ever opened. */
export async function startBus(
  home: string,
  handle: BusHandler,
): Promise<{ address: string; server: Server }> {
  await mkdir(join(home, 'run'), { recursive: true, mode: 0o700 })
  const address = busAddress(home, randomBytes(8).toString('hex'))
  if (!isWindows) await rm(address, { force: true })
  const server = createServer((socket) => serve(socket, handle))
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(address, resolve)
  })
  if (!isWindows) await chmod(address, 0o600)
  return { address, server }
}
