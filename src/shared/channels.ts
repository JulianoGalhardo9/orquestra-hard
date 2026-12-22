/**
 * Every IPC channel name, shared by main, preload and renderer.
 * Kept free of imports: the sandboxed preload cannot load packages like zod.
 */
export const IPC = {
  ptyCreate: 'pty:create',
  ptyWrite: 'pty:write',
  ptyResize: 'pty:resize',
  ptyKill: 'pty:kill',
  ptyData: 'pty:data',
  ptyExit: 'pty:exit',
} as const
