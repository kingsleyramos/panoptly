import React, { useCallback, useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import { FluentProvider } from '@fluentui/react-components'
import App from './App'
import { panoptlyDarkTheme, panoptlyLightTheme, type ThemeMode } from './theme/theme'
import './index.css'

const THEME_STORAGE_KEY = 'panoptly.theme'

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
