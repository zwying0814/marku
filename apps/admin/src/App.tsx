import { QueryClientProvider } from '@tanstack/react-query'
import { Router } from 'wouter'

import { queryClient } from '@/lib/query-client'
import { AppRoutes } from '@/routes/router'

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <AppRoutes />
      </Router>
    </QueryClientProvider>
  )
}

export default App
