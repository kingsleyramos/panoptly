// Typed IPC channel names and payload types shared between main process and renderer.
// Import from both sides to keep the contract in sync.

export const IPC = {
  // Lifecycle / ping
  PING: 'ping',
  PONG: 'pong',
} as const

export type IpcChannels = typeof IPC[keyof typeof IPC]

// Payload types per channel (expand in future milestones)
export interface IpcPayloads {
  [IPC.PING]: void
  [IPC.PONG]: string
}
