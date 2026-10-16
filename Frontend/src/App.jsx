import React, { useState } from 'react'
import { ThemeProvider } from './context/ThemeContext'
import Login from './pages/login/Login.jsx'
import Annotator from './pages/annotator/Annotator.jsx'

const App = () => {
  const [page, setPage] = useState('annotator')

  return (
    <ThemeProvider>
      <div style={{ position: 'fixed', bottom: 12, left: 12, zIndex: 9999, display: 'flex', gap: 6 }}>
        <button
          onClick={() => setPage('annotator')}
          style={{
            padding: '5px 10px',
            fontSize: '11px',
            borderRadius: '6px',
            border: '1px solid var(--line)',
            background: page === 'annotator' ? 'var(--brand)' : 'var(--card)',
            color: page === 'annotator' ? '#fff' : 'var(--ink)',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            fontWeight: 600,
          }}
        >
          Annotator View
        </button>
        <button
          onClick={() => setPage('login')}
          style={{
            padding: '5px 10px',
            fontSize: '11px',
            borderRadius: '6px',
            border: '1px solid var(--line)',
            background: page === 'login' ? 'var(--brand)' : 'var(--card)',
            color: page === 'login' ? '#fff' : 'var(--ink)',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            fontWeight: 600,
          }}
        >
          Login View
        </button>
      </div>

      {page === 'annotator' ? <Annotator /> : <Login />}
    </ThemeProvider>
  )
}

export default App