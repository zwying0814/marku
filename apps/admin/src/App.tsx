import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import { Router } from 'wouter'

import { queryClient } from '@/lib/query-client'
import { AppRoutes } from '@/routes/router'
import { useThemeStore } from '@/stores/theme'

function App() {
  const theme = useThemeStore((state) => state.theme)

  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <AppRoutes />
      </Router>
      <Toaster
        position="top-right"
        toastOptions={{
          className: 'font-sans',
          duration: 3000,
          style: {
            borderRadius: '12px',
            border:
              theme === 'dark'
                ? '1px solid #1e293b'
                : '1px solid #e2e8f0',
            background: theme === 'dark' ? '#0f172a' : '#ffffff',
            color: theme === 'dark' ? '#f8fafc' : '#0f172a',
            boxShadow: '0 10px 30px rgb(15 23 42 / 0.12)',
            fontSize: '13px',
          },
          success: {
            iconTheme: { primary: '#4f46e5', secondary: '#ffffff' },
          },
          error: {
            iconTheme: { primary: '#e11d48', secondary: '#ffffff' },
          },
        }}
      />
    </QueryClientProvider>
  )
}

export default App
