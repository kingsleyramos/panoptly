import type { PanoptlyAPI } from './index'

declare global {
  interface Window {
    panoptly: PanoptlyAPI
  }
}
