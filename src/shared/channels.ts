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
  noteChanged: 'note:changed',
  agentsInstalled: 'agents:installed',
  filesList: 'files:list',
} as const
