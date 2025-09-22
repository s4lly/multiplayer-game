import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <div className="p-4">
      <h1 className="text-3xl font-bold text-center">Welcome to Game</h1>
    </div>
  )
}
