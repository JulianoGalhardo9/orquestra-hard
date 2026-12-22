/**
 * Collects PTY output and flushes it at most once per interval, so a chatty
 * process sends a few large IPC messages instead of thousands of tiny ones.
 */
export class OutputBatcher {
  private chunks: string[] = []
  private size = 0
  private timer: ReturnType<typeof setTimeout> | null = null

  constructor(
    private readonly flush: (data: string) => void,
    private readonly intervalMs = 8,
    private readonly maxBytes = 256 * 1024,
  ) {}

  push(data: string): void {
    this.chunks.push(data)
    this.size += data.length
    if (this.size >= this.maxBytes) {
      this.drain()
    } else if (!this.timer) {
      this.timer = setTimeout(() => this.drain(), this.intervalMs)
    }
  }

  drain(): void {
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
    if (this.size === 0) return
    const data = this.chunks.join('')
    this.chunks = []
    this.size = 0
    this.flush(data)
  }
}
