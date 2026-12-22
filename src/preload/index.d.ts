import type { OrqApi } from '../shared/ipc'

declare global {
  interface Window {
    orq: OrqApi
  }
}
