import React from 'react'
import { ThemeProvider } from './context/ThemeContext'
import ThemeToggle from './components/ThemeToggle'
import Login from './pages/login/Login.jsx'

const App = () => {
  return (
    <ThemeProvider>
      <ThemeToggle />
      <Login />
    </ThemeProvider>
  )
}

export default App