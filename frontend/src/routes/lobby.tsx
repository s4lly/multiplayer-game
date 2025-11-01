import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState, useEffect, useCallback } from 'react'
import { useRequireAuth } from '../hooks/useAuth'
import type { LobbyData } from '../schemas/lobby.schema'
import { parseLobbyResponseFromAPI } from '../schemas/lobby.schema'

export const Route = createFileRoute('/lobby')({
  component: Lobby,
})

function Lobby() {
  const navigate = useNavigate()
  const [isCreating, setIsCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lobbyData, setLobbyData] = useState<LobbyData | null>(null)
  const [isLoadingLobby, setIsLoadingLobby] = useState(false)
  const [lobbyError, setLobbyError] = useState<string | null>(null)
  const { user, isLoading, error: authError, isAuthenticated } = useRequireAuth()

  const fetchLobbyData = useCallback(async () => {
    if (!isAuthenticated || !user) {
      return
    }

    try {
      setIsLoadingLobby(true)
      setLobbyError(null)

      const response = await fetch('http://localhost:5001/api/lobby', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include', // Include session cookies
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'Failed to fetch lobby data')
      }

      const result = await parseLobbyResponseFromAPI(response)
      
      if (result.success) {
        setLobbyData(result.data)
      } else {
        throw new Error(result.error)
      }
    } catch (err) {
      console.error('Error fetching lobby data:', err)
      setLobbyError(err instanceof Error ? err.message : 'An unexpected error occurred')
    } finally {
      setIsLoadingLobby(false)
    }
  }, [isAuthenticated, user])

  // Fetch lobby data when component mounts and user is authenticated
  useEffect(() => {
    if (isAuthenticated && user && !isLoading) {
      fetchLobbyData()
    }
  }, [isAuthenticated, user, isLoading, fetchLobbyData])

  const handleCreateGame = async () => {
    if (!isAuthenticated || !user) {
      setError('You must be authenticated to create a game')
      return
    }

    try {
      setIsCreating(true)
      setError(null)

      const response = await fetch(`http://localhost:5001/api/games?userId=${encodeURIComponent(user.id)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include', // Include session cookies
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || 'Failed to create game')
      }

      const data = await response.json()
      
      if (data.success && data.gameId) {
        // Refresh lobby data after creating a game
        await fetchLobbyData()
        
        // Navigate to the game page with the new game ID
        navigate({ 
          to: '/game/$gameId', 
          params: { gameId: data.gameId },
        })
      } else {
        throw new Error('Invalid response from server')
      }
    } catch (err) {
      console.error('Error creating game:', err)
      setError(err instanceof Error ? err.message : 'An unexpected error occurred')
    } finally {
      setIsCreating(false)
    }
  }

  const handleJoinGame = async (gameId: string) => {
    try {
      // Navigate to the game page
      navigate({ 
        to: '/game/$gameId', 
        params: { gameId },
      })
    } catch (err) {
      console.error('Error joining game:', err)
      setError(err instanceof Error ? err.message : 'An unexpected error occurred')
    }
  }

  const handleRefreshLobby = () => {
    fetchLobbyData()
  }

  // Show loading state while authentication is being determined
  if (isLoading) {
    return (
      <div className="p-4 max-w-md mx-auto">
        <div className="flex items-center justify-center">
          <div className="text-lg">Loading...</div>
        </div>
      </div>
    )
  }

  // Show error state if authentication failed
  if (authError) {
    return (
      <div className="p-4 max-w-md mx-auto">
        <div className="p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
          <p className="font-semibold">Authentication Error:</p>
          <p>{authError.message}</p>
        </div>
      </div>
    )
  }

  // Show authentication required message if not authenticated
  if (!isAuthenticated || !user) {
    return (
      <div className="p-4 max-w-md mx-auto">
        <div className="p-4 bg-yellow-100 border border-yellow-400 text-yellow-700 rounded-lg">
          <p className="font-semibold">Authentication Required</p>
          <p>Please wait while we authenticate you...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 max-w-4xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold">Game Lobby</h1>
        <button
          onClick={handleRefreshLobby}
          disabled={isLoadingLobby}
          className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:bg-gray-400"
        >
          {isLoadingLobby ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>
      
      <div className="space-y-6">
        {/* Create Game Section */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold mb-4">Create New Game</h2>
          <button
            onClick={handleCreateGame}
            disabled={isCreating}
            className={`w-full py-3 px-6 rounded-lg font-semibold text-white transition-colors ${
              isCreating
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800'
            }`}
          >
            {isCreating ? 'Creating Game...' : 'Create New Game'}
          </button>
          <p className="text-gray-600 text-sm mt-2">
            Create a new game and share the game ID with a friend to play together!
          </p>
        </div>

        {/* Error Display */}
        {(error || lobbyError) && (
          <div className="p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
            <p className="font-semibold">Error:</p>
            <p>{error || lobbyError}</p>
          </div>
        )}

        {/* Lobby Data Section */}
        {lobbyData && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Waiting Games */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">
                Waiting Games ({lobbyData.waitingGames.length})
              </h2>
              <p className="text-gray-600 text-sm">Waiting games are games that are waiting for one more player to join.</p>
              {lobbyData.waitingGames.length === 0 ? (
                <p className="text-gray-600 text-sm">No waiting games found.</p>
              ) : (
                <div className="space-y-3">
                  {lobbyData.waitingGames.map((game) => (
                    <div key={game.gameId} className="border rounded-lg p-4 bg-gray-50">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="font-medium text-sm">Game ID: {game.gameId.slice(0, 8)}...</p>
                          <p className="text-xs text-gray-600">
                            Players: {game.players.length}/2 | Status: {game.status}
                          </p>
                        </div>
                        <button
                          onClick={() => handleJoinGame(game.gameId)}
                          className="px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700"
                        >
                          Join
                        </button>
                      </div>
                      <div className="text-xs text-gray-600">
                        <p>Players: {game.players.map(p => `${p.playerId.slice(0, 6)}... (${p.character})`).join(', ')}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Unfinished Games */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">
                Unfinished Games ({lobbyData.unfinishedGames.length})
              </h2>
              <p className="text-gray-600 text-sm">Unfinished games are games that have started and have not yet reached the end state.</p>
              {lobbyData.unfinishedGames.length === 0 ? (
                <p className="text-gray-600 text-sm">No unfinished games found.</p>
              ) : (
                <div className="space-y-3">
                  {lobbyData.unfinishedGames.map((game) => (
                    <div key={game.gameId} className="border rounded-lg p-4 bg-gray-50">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="font-medium text-sm">Game ID: {game.gameId.slice(0, 8)}...</p>
                          <p className="text-xs text-gray-600">
                            Moves: {game.movesCount} | Status: {game.status}
                          </p>
                        </div>
                        <button
                          onClick={() => handleJoinGame(game.gameId)}
                          className="px-3 py-1 bg-orange-600 text-white text-sm rounded hover:bg-orange-700"
                        >
                          Continue
                        </button>
                      </div>
                      <div className="text-xs text-gray-600">
                        <p>Players: {game.players.map(p => `${p.playerId.slice(0, 6)}... (${p.character})`).join(', ')}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Loading State for Lobby Data */}
        {isLoadingLobby && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-center">
              <div className="text-lg">Loading lobby data...</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
