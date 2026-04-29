import { Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { Landing } from './routes/Landing'
import { Board } from './routes/Board'
import { Admin } from './routes/Admin'

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/b/:slug" element={<Board />} />
        <Route path="/b/:slug/admin" element={<Admin />} />
        <Route
          path="*"
          element={
            <div className="text-text-secondary mx-auto max-w-md px-6 py-20 text-center">
              Page not found.
            </div>
          }
        />
      </Routes>
    </AppShell>
  )
}
