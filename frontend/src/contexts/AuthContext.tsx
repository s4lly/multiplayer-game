import type { ReactNode } from 'react'
import { useQuery, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { parseUserFromAPI, type User } from '../schemas/user.schema'
import { AuthContext } from './AuthContextDefinition'

// Create a separate QueryClient for authentication to avoid conflicts
const authQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 1,
    },
  },
})

interface AuthProviderProps {
  children: ReactNode
}

function AuthProviderInner({ children }: AuthProviderProps) {
  const BASE_URL = "http://localhost:5001"
  
  const {
    data: user,
    isLoading,
    error,
    refetch,
  } = useQuery<User>({
    queryKey: ["auth", "user"],
    queryFn: async () => {
      const res = await fetch(`${BASE_URL}/auth/user`, {
        credentials: "include",
      })

      const result = await parseUserFromAPI(res)

      if (result.success) {
        return result.data
      } else {
        throw new Error(result.error)
      }
    },
    // Always fetch user data when component mounts
    staleTime: 0,
  })

  return (
    <AuthContext.Provider 
      value={{ 
        user: user || null, 
        isLoading, 
        error: error as Error | null, 
        refetch 
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function AuthProvider({ children }: AuthProviderProps) {
  return (
    <QueryClientProvider client={authQueryClient}>
      <AuthProviderInner>{children}</AuthProviderInner>
    </QueryClientProvider>
  )
}

