import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import UserProvider from './components/UserProvider.jsx'
import Board from './pages/Board/Board.jsx'
import Login from './pages/Login/Login.jsx'
import Profile from './pages/Profile/Profile.jsx'
import Project from './pages/Project/Project.jsx'
import Projects from './pages/Projects/Projects.jsx'
import TaskList from './pages/TaskList/TaskList.jsx'

function App() {
  return (
    <BrowserRouter>
      <UserProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<Layout />}>
              <Route path="/profile" element={<Profile />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/projects/:projectId" element={<Project />} />
              <Route path="/projects/:projectId/tasks" element={<TaskList />} />
              <Route path="/projects/:projectId/boards/:boardId" element={<Board />} />
            </Route>
          </Route>

          {/* Dupa login, serverul ne trimite la "/" */}
          <Route path="*" element={<Navigate to="/profile" replace />} />
        </Routes>
      </UserProvider>
    </BrowserRouter>
  )
}

export default App
