import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "./pages/Login";
import Register from "./pages/register";
import Hola from "./pages/Dashboard";
import "./index.css";
import ProtectedRoute from "./routes/ProtectedRoute";
import VistaPrincipal from "./vistas/VistaPrincipal";
import DashboardProveedor from "./pages/DashboardProveedor";
import PerfilProveedor from "./pages/PerfilProveedor";
import ContactosAdmin from "./pages/ContactosAdmin";

ReactDOM.createRoot(document.getElementById("root")!).render(
<React.StrictMode>
    <BrowserRouter>
      <Routes>

        {/* Rutas públicas */}
        <Route path="/" element={<Navigate to="/vista-principal" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/vista-principal/*" element={<VistaPrincipal />} />
        <Route path="/vista-proveedor" element={<DashboardProveedor preview />} />

        <Route path="/admin/contactos" element={<ProtectedRoute role="admin"><ContactosAdmin /></ProtectedRoute>} />

        {/* Ruta protegida */}
        <Route path="/proveedor" element={<ProtectedRoute role="proveedor"><DashboardProveedor /></ProtectedRoute>} />
        <Route path="/proveedor/perfil" element={<ProtectedRoute role="proveedor"><PerfilProveedor /></ProtectedRoute>} />
        <Route
          path="/hola"
          element={
            <ProtectedRoute>
              <Hola />
            </ProtectedRoute>
          }
        />

        {/* fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
