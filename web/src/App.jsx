import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NuevasMesasProvider } from './context/NuevasMesasContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import IngresoVotos from './pages/IngresoVotos';
import Usuarios from './pages/Usuarios';
import Candidatos from './pages/Candidatos';
import Waiting from './pages/Waiting';

// Componente para proteger rutas privadas
function PrivateRoute({ children }) {
  const { currentUser, isAuthorized } = useAuth();

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (!isAuthorized) {
    return <Navigate to="/waiting" replace />;
  }

  return children;
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <NuevasMesasProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/dashboard"
              element={
                <PrivateRoute>
                  <Dashboard />
                </PrivateRoute>
              }
            />
            <Route
              path="/ingreso-votos"
              element={
                <PrivateRoute>
                  <IngresoVotos />
                </PrivateRoute>
              }
            />
            <Route
              path="/usuarios"
              element={
                <PrivateRoute>
                  <Usuarios />
                </PrivateRoute>
              }
            />
            <Route
              path="/candidatos"
              element={
                <PrivateRoute>
                  <Candidatos />
                </PrivateRoute>
              }
            />
            <Route path="/waiting" element={<Waiting />} />
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </NuevasMesasProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
