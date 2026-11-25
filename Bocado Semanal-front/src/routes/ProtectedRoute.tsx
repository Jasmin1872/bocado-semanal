import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { api } from "../api";
import RevisionProveedor from "../pages/RevisionProveedor";
import { readSessionUser, rememberAccount } from "../rememberAccount";

interface ProtectedRouteProps {
  children: ReactNode;
  role?: "proveedor" | "admin";
}

export default function ProtectedRoute({ children, role }: ProtectedRouteProps) {
  const [state, setState] = useState<"loading" | "allowed" | "denied" | "offline">("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!sessionStorage.getItem("token")) { setState("denied"); return; }
    const saved = readSessionUser();
    if (!navigator.onLine && saved && (!role || saved.role === role)) { setState("allowed"); return; }
    setState("loading");
    api.get("/auth/profile", { timeout: 6000 }).then(({ data }) => {
      if (data.user) rememberAccount(data.user);
      setState(data.user && (!role || data.user.role === role) ? "allowed" : "denied");
    }).catch((error) => {
      if (error?.response?.status === 401 || error?.response?.status === 403) { setState("denied"); return; }
      const saved = readSessionUser();
      setState(saved && (!role || saved.role === role) ? "allowed" : "offline");
    });
  }, [role, attempt]);
  if (state === "loading") return <p>Comprobando sesión...</p>;
  if (state === "offline") return <main><p>No fue posible comprobar tu sesión. Revisa tu conexión.</p><button type="button" onClick={() => setAttempt(attempt + 1)}>Reintentar</button></main>;
  if (state === "denied") return <Navigate to="/login" replace />;
  return role === "proveedor" ? <RevisionProveedor>{children}</RevisionProveedor> : children;
}