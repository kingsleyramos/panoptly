import React, { useCallback, useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { FluentProvider } from '@fluentui/react-components'
import App from './App'
import { panoptlyDarkTheme, panoptlyLightTheme, type ThemeMode } from './theme/theme'
// Design-token layer (custom design language) — loaded before index.css so the
// document reset can reference the new CSS variables. IBM Plex Mono is the data
// typeface; the UI font stays on the system stack.
import './theme/tokens.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import '@fontsource/ibm-plex-mono/600.css'
import './index.css'

const THEME_STORAGE_KEY = 'panoptly.theme'

// Keep the launch splash up for at least this long so it reads as an intentional
// brand moment rather than a flash — measured from when it first painted, so a
// slow bundle load (which already shows the splash) just counts toward it.
const MIN_SPLASH_MS = 2500

function getInitialTheme(): ThemeMode {
  return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark'
}

/**
 * Owns the active Fluent theme above the FluentProvider so the whole app can
 * switch dark/light. The choice is persisted and mirrored onto <html data-theme>
 * so the bits outside the Fluent scope (body background, scrollbars in
 * index.css) track the theme too.
 */
function Root(): JSX.Element {
  const [mode, setMode] = useState<ThemeMode>(getInitialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = mode
    localStorage.setItem(THEME_STORAGE_KEY, mode)
  }, [mode])

  // Dismiss the static launch splash once the app has mounted — but not before
  // it has been visible for MIN_SPLASH_MS, so a fast load still shows it fully.
  useEffect(() => {
    const splash = document.getElementById('app-splash')
    if (!splash) return
    const start = (window as { __panoSplashStart?: number }).__panoSplashStart ?? Date.now()
    const remaining = Math.max(0, MIN_SPLASH_MS - (Date.now() - start))
    let removeTimer = 0
    const hideTimer = window.setTimeout(() => {
      splash.classList.add('is-hidden')
      const done = (): void => splash.remove()
      splash.addEventListener('transitionend', done, { once: true })
      removeTimer = window.setTimeout(done, 600) // fallback if transitionend doesn't fire
    }, remaining)
    return () => {
      window.clearTimeout(hideTimer)
      window.clearTimeout(removeTimer)
    }
  }, [])

  const toggleTheme = useCallback(() => {
    setMode((m) => (m === 'dark' ? 'light' : 'dark'))
  }, [])

  return (
    <FluentProvider
      theme={mode === 'light' ? panoptlyLightTheme : panoptlyDarkTheme}
      style={{ height: '100vh', overflow: 'hidden' }}
    >
      <App themeMode={mode} onToggleTheme={toggleTheme} />
    </FluentProvider>
  )
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
)
