import React from 'react'
import { ThemeProvider } from './context/ThemeContext'
import Login from './pages/login/Login.jsx'
import Annotator from './pages/annotator/Annotator.jsx'

const App = () => {
  const [page, setPage] = useState('annotator')

  return (
    <ThemeProvider>
      <ThemeToggle />
      <Login />
    </ThemeProvider>
  )
}

export default App
