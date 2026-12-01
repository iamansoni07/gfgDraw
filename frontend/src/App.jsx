import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useSearchParams } from 'react-router-dom';
import Dashboard from './components/Dashboard';
import WhiteboardApp from './components/WhiteboardApp';
import { LectureBoard, NewLectureBoard } from './components/LectureBoard';
import AuthPage from './components/AuthPage';
import { AuthProvider, RequireAuth } from './auth/AuthContext';
import './App.css';

function RootRoute({ theme, onToggleTheme }) {
  const [searchParams] = useSearchParams();
  // If user opens a shared multiplayer room link with ?room=, directly load WhiteboardApp
  if (searchParams.has('room')) {
    return <WhiteboardApp theme={theme} onToggleTheme={onToggleTheme} />;
  }
  return (
    <RequireAuth>
      <Dashboard theme={theme} onToggleTheme={onToggleTheme} />
    </RequireAuth>
  );
}

function App() {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('gfg_theme') || 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('gfg_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<RootRoute theme={theme} onToggleTheme={toggleTheme} />} />
          <Route path="/login" element={<AuthPage theme={theme} onToggleTheme={toggleTheme} />} />
          <Route path="/canvas" element={<WhiteboardApp theme={theme} onToggleTheme={toggleTheme} />} />
          <Route path="/canvas/:roomId" element={<WhiteboardApp theme={theme} onToggleTheme={toggleTheme} />} />
          <Route path="/infinite" element={<WhiteboardApp theme={theme} onToggleTheme={toggleTheme} />} />
          <Route
            path="/board/new"
            element={
              <RequireAuth>
                <NewLectureBoard />
              </RequireAuth>
            }
          />
          <Route
            path="/board/:id"
            element={
              <RequireAuth>
                <LectureBoard theme={theme} onToggleTheme={toggleTheme} />
              </RequireAuth>
            }
          />
          <Route path="/view/:id" element={<LectureBoard theme={theme} onToggleTheme={toggleTheme} readOnly />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
