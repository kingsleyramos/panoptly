import React, { useEffect, useState } from 'react'

export default function App(): JSX.Element {
  const [ipcResult, setIpcResult] = useState<string>('...')

  useEffect(() => {
    window.panoptly.ping().then(setIpcResult)
  }, [])

  return (
    <div style={{ fontFamily: 'sans-serif', padding: 32, color: '#e8e8e8', background: '#1a1a2e', minHeight: '100vh' }}>
      <h1 style={{ margin: 0, fontSize: 28 }}>Panoptly</h1>
      <p style={{ color: '#888', marginTop: 8 }}>Proxy Grid Browser — scaffold ready</p>
      <p>IPC ping: <strong>{ipcResult}</strong></p>
    </div>
  )
}
