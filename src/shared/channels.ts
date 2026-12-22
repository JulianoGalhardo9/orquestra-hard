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
  workspaceList: 'workspace:list',
  workspacePick: 'workspace:pick',
  workspaceOpen: 'workspace:open',
  workspaceSave: 'workspace:save',
  workspaceInitial: 'workspace:initial',
  noteRead: 'note:read',
  noteWrite: 'note:write',
  agentStatus: 'agent:status',
  transit: 'bus:transit',
  busPause: 'bus:pause',
  spawnRequests: 'spawn:requests',
  spawnDecide: 'spawn:decide',
  noteChanged: 'note:changed',
  agentsInstalled: 'agents:installed',
  filesList: 'files:list',
  worktreeSupported: 'worktree:supported',
  worktreeChanges: 'worktree:changes',
  worktreeBring: 'worktree:bring',
  worktreeDiscard: 'worktree:discard',
  worktreeRemove: 'worktree:remove',
} as const
