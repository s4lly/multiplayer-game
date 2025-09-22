import { useContext } from 'react'
import { AuthContext } from '../contexts/AuthContextDefinition'

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

// Hook to ensure user is authenticated before proceeding
export function useRequireAuth() {
  const { user, isLoading, error } = useAuth()
  
  return {
    user,
    isLoading,
    error,
    isAuthenticated: !!user && !isLoading && !error,
  }
}
