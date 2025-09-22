# multiplayer-game

A real-time multiplayer game application with React frontend and Express backend.

![Demo](demo.gif)

## Prerequisites

- Node.js (v18 or higher)
- npm

## Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd multiplayer-game
   ```

2. **Install backend dependencies**
   ```bash
   cd backend
   npm install
   ```

3. **Install frontend dependencies**
   ```bash
   cd ../frontend
   npm install
   ```

## Running the Application

### Development Mode

1. **Start the backend server** (from the `backend` directory):
   ```bash
   npm run dev
   ```
   The backend will run on `http://localhost:5001`

2. **Start the frontend development server** (from the `frontend` directory):
   ```bash
   npm run dev
   ```
   The frontend will run on `http://localhost:5173`

### Production Mode

1. **Build the frontend**:
   ```bash
   cd frontend
   npm run build
   ```

2. **Build the backend**:
   ```bash
   cd ../backend
   npm run build
   ```

3. **Start the production server**:
   ```bash
   npm start
   ```
   The application will be available at `http://localhost:5001`

## Project Structure

- `frontend/` - React application with TanStack Router and Tailwind CSS
- `backend/` - Express.js server with TypeScript
- Real-time features powered by Server-Sent Events (SSE)

## Features

- User authentication
- Real-time game lobby
- Multiplayer game functionality
- Responsive UI with modern design
