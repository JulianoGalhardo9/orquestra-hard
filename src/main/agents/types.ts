/** What a PTY should run: resolved by an adapter, never built as a shell string. */
export interface LaunchCommand {
  file: string
  args: string[]
  /** Shown in the node header, e.g. "zsh" or "claude". */
  label: string
  /** Added to the terminal's environment. */
  env?: Record<string, string>
}
