import React from 'react'
import ReactDOM from 'react-dom/client'
import { FluentProvider } from '@fluentui/react-components'
import App from './App'
import { panoptlyDarkTheme } from './theme/theme'
import './index.css'

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    {/* Fluent design context — dark theme for now; light theme is wired and
        ready (panoptlyLightTheme) for the theme toggle in a later phase. */}
    <FluentProvider
      theme={panoptlyDarkTheme}
      style={{ height: '100vh', overflow: 'hidden' }}
    >
      <App />
    </FluentProvider>
  </React.StrictMode>,
)
