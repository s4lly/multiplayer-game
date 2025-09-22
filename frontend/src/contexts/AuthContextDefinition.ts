import { createContext } from 'react'
import type { User } from '../schemas/user.schema'

export interface AuthContextType {
  user: User | null
  isLoading: boolean
  error: Error | null
  refetch: () => void
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined)
