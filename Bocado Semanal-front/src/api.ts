import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
});

export function setAuth(token: string | null) {
  if (token) {
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common["Authorization"];
    sessionStorage.removeItem("bocado-sesion-usuario");
    for (const key of Object.keys(sessionStorage)) if (key.startsWith("bocado-proveedor-aprobado-")) sessionStorage.removeItem(key);
  }
}

// Set inicial
// Conserva la sesión que ya estaba abierta al actualizar y elimina el token persistente anterior.
const previousToken = localStorage.getItem("token");
if (previousToken && !sessionStorage.getItem("token")) sessionStorage.setItem("token", previousToken);
localStorage.removeItem("token");
setAuth(sessionStorage.getItem("token"));

// Si el token expira, se elimina del localStorage y de los headers
api.interceptors.response.use(
  (r) => r,
  (err) => {
    const isLogin = err.config?.url === "/auth/login";
    if (err.response?.status === 401 && !isLogin) {
      sessionStorage.removeItem("token");
      setAuth(null);
      window.dispatchEvent(new Event("bocado-sesion-caducada"));
    }

    return Promise.reject(err);
  }
);
