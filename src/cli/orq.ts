/** `orq`: how an agent talks to the others. Runs with the app's Node, using only builtins. */
import { connect } from 'node:net'
import type { BusRequest, BusResponse } from '@shared/bus'

const USAGE = `uso:
  orq peers                          agentes e notas conectados a você
  orq send <nome> "<mensagem>"       envia sem esperar
  orq ask <nome> "<pergunta>"        envia e espera a resposta (--timeout <segundos>, padrão 110)
  orq reply <id> "<resposta>"
  orq create <papel> "<tarefa>"       pede ao usuário um agente novo (só o Líder)
                                     opções: --name <nome>, --copy (cópia separada do projeto)
  orq note read <nome>
  orq note write <nome> "<texto>"
Use - no lugar do texto para lê-lo da entrada padrão (várias linhas, aspas).`

const DEFAULT_TIMEOUT_S = 110

type Command = Omit<BusRequest, 'token'>

async function stdin(): Promise<string> {
  let text = ''
  process.stdin.setEncoding('utf8')
  for await (const chunk of process.stdin) text += chunk
  return text
}

async function text(parts: string[]): Promise<string> {
  return parts.length === 1 && parts[0] === '-' ? stdin() : parts.join(' ')
}

async function parse(argv: string[]): Promise<Command | null> {
  const args = [...argv]
  let timeoutMs = DEFAULT_TIMEOUT_S * 1000
  const flag = args.indexOf('--timeout')
  if (flag !== -1) timeoutMs = Number(args.splice(flag, 2)[1]) * 1000
  let name: string | undefined
  let isolated = false
  if (args[0] === 'create') {
    const named = args.indexOf('--name')
    if (named !== -1) name = args.splice(named, 2)[1]
    const copy = args.indexOf('--copy')
    if (copy !== -1) isolated = args.splice(copy, 1).length > 0
  }
  const [command, first, ...rest] = args

  if (command === 'peers') return { command } as Command
  if (command === 'hook' && first) {
    const payload: unknown = JSON.parse((await stdin()) || '{}')
    return { command, event: first, payload } as Command
  }
  if ((command === 'send' || command === 'ask') && first && rest.length) {
    return { command, to: first, body: await text(rest), timeoutMs } as Command
  }
  if (command === 'create' && first && rest.length) {
    return { command, role: first, name, body: await text(rest), isolated, timeoutMs } as Command
  }
  if (command === 'reply' && first && rest.length) return { command, id: first, body: await text(rest) } as Command
  if (command === 'note' && first === 'read' && rest.length) {
    return { command: 'note-read', name: rest.join(' ') } as Command
  }
  if (command === 'note' && first === 'write' && rest.length > 1) {
    return { command: 'note-write', name: rest[0], body: await text(rest.slice(1)) } as Command
  }
  return null
}

function call(address: string, request: BusRequest): Promise<BusResponse> {
  return new Promise((resolve, reject) => {
    let buffer = ''
    const socket = connect(address, () => socket.write(`${JSON.stringify(request)}\n`))
    socket.setEncoding('utf8')
    socket.on('data', (chunk: string) => (buffer += chunk))
    socket.on('error', reject)
    socket.on('close', () => {
      try {
        resolve(JSON.parse(buffer) as BusResponse)
      } catch {
        reject(new Error('sem resposta'))
      }
    })
  })
}

async function main(): Promise<number> {
  const argv = process.argv.slice(2)
  // A hook must never block the agent or print into its context, so it always succeeds in silence.
  const isHook = argv[0] === 'hook'
  const { ORQ_SOCKET: address, ORQ_TOKEN: token } = process.env
  try {
    if (!address || !token) throw new Error('`orq` só funciona dentro de um terminal do Orquestra Hard.')
    const command = await parse(argv)
    if (!command) throw new Error(USAGE)
    const response = await call(address, { ...command, token } as BusRequest)
    if (isHook) return 0
    if (!response.ok) throw new Error(response.error)
    process.stdout.write(`${response.output}\n`)
    return 0
  } catch (error) {
    if (isHook) return 0
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    return 1
  }
}

void main().then((code) => {
  process.exitCode = code
})
