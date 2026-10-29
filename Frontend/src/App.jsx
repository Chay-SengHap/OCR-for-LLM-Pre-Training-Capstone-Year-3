import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import toast, { Toaster, ToastBar } from 'react-hot-toast'
import { X } from 'lucide-react'
import { ThemeProvider } from './context/ThemeContext'
import { AuthProvider } from './context/AuthContext'
import Login from './pages/login/Login.jsx'
import Dashboard from './pages/admin/Dashboard.jsx'
import Annotator from './pages/annotator/Annotator.jsx'
import Reviewer from './pages/reviewer/Reviewer.jsx'
import { ProtectedRoute, PublicRoute } from './components/ProtectedRoute.jsx'
import Landing from './pages/landing/Landing.jsx'

const App = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              borderRadius: '10px',
              background: '#1e1e2e',
              color: '#cdd6f4',
              fontSize: '14px',
            },
            success: {
              iconTheme: { primary: '#a6e3a1', secondary: '#1e1e2e' },
            },
            error: {
              iconTheme: { primary: '#f38ba8', secondary: '#1e1e2e' },
            },
          }}
        >
          {(t) => (
            <ToastBar toast={t}>
              {({ icon, message }) => (
                <>
                  {icon}
                  {message}
                  {t.type !== 'loading' && (
                    <button
                      type="button"
                      onClick={() => toast.dismiss(t.id)}
                      aria-label="Close"
                      title="Close"
                      style={{
                        marginLeft: '8px',
                        background: 'transparent',
                        border: 'none',
                        color: '#a6adc8',
                        cursor: 'pointer',
                        padding: '2px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: '4px',
                        transition: 'color 0.15s ease, background 0.15s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = '#cdd6f4';
                        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = '#a6adc8';
                        e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </>
              )}
            </ToastBar>
          )}
        </Toaster>
      <BrowserRouter>
        <Routes>
          <Route
            path="/"
            element={
              <PublicRoute>
                <Landing />
              </PublicRoute>
            }
          />
          <Route
            path="/login"
            element={
              <PublicRoute>
                <Login />
              </PublicRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/annotator"
            element={
              <ProtectedRoute allowedRoles={['ANNOTATOR']}>
                <Annotator />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reviewer"
            element={
              <ProtectedRoute allowedRoles={['ANNOTATOR', 'ADMIN']}>
                <Reviewer />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
