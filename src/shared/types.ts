// Data models shared between main process and renderer.
// B-3: split by domain into types/; this file is the barrel that re-exports all.
// Existing `import … from '../shared/types'` imports continue to work unchanged.
export * from './types/settings'
export * from './types/cell'
export * from './types/workspace'
export * from './types/ipc'
export * from './types/stats'
export * from './types/emulation'
export * from './types/mirror'
