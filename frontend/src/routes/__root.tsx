import { createRootRoute, Link, Outlet } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/router-devtools'
import { AuthProvider } from '../contexts/AuthContext'

export const Route = createRootRoute({
  component: () => (
    <AuthProvider>
      <div className="p-2 flex gap-2">
        <Link to="/" className="[&.active]:font-bold">
          Home
        </Link>
        <Link to="/lobby" className="[&.active]:font-bold">
          Lobby
        </Link>
      </div>
      <hr />
      <Outlet />
      <TanStackRouterDevtools />
    </AuthProvider>
  ),
})
