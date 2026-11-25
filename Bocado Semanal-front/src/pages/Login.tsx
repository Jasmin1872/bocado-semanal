
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api, setAuth } from "../api";
import { rememberAccount, readRememberedAccount } from "../rememberAccount";
import { getBrowserCredential, saveBrowserCredential } from "../browserCredentials";
import logo from "../assets/logo.png";

type Role = "cliente" | "proveedor" | "admin";

export default function Login() {
  const nav = useNavigate();
  const location = useLocation();
  const returnTo = location.state?.returnTo === "/vista-principal/carrito" ? "/vista-principal/carrito" : null;

  const [role, setRole] = useState<Role | null>(location.state?.role === "cliente" ? "cliente" : location.state?.role === "proveedor" ? "proveedor" : null);
  const [suggested] = useState(readRememberedAccount);
  const [adminName, setAdminName] = useState("");
  useEffect(() => { if (!sessionStorage.getItem("token")) return; let active = true; api.get("/auth/profile").then(({ data }) => { if (active && data.user?.role === "admin") setAdminName(data.user.name); }).catch(() => {}); return () => { active = false; }; }, []);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!role) return;
    await login(role, email, password);
  }

  async function signInSuggestedAccount() {
    if (!suggested) return;
    setRole(suggested.role); setEmail(suggested.email); setError("");
    const savedPassword = await getBrowserCredential(suggested.email);
    if (savedPassword) await login(suggested.role, suggested.email, savedPassword);
  }

  async function login(selectedRole: Role, selectedEmail: string, selectedPassword: string) {

    setError("");
    setLoading(true);

    try {
      const { data } = await api.post("/auth/login", {
        email: selectedEmail,
        password: selectedPassword
      });

      if (data.user?.role !== selectedRole) {
        setError(
          "Esta cuenta no corresponde al tipo de usuario seleccionado."
        );
        return;
      }

      if (returnTo && data.user?.role !== "cliente") { setError("Para finalizar la compra inicia sesión con una cuenta de cliente."); return; }
      sessionStorage.setItem("token", data.token);
      setAuth(data.token);
      rememberAccount(data.user);
      void saveBrowserCredential(selectedEmail, selectedPassword, data.user?.name || selectedEmail);

      nav(selectedRole === "cliente" ? (returnTo || "/vista-principal") : selectedRole === "admin" ? "/admin/contactos" : "/proveedor");
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
        "Error al iniciar sesión"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrap login-wrap">
      <div className="card">
        <div className="brand">
          <img
            src={logo}
            alt="Bocado Semanal"
            className="logo-img"
          />

          

          {!role ? (
            <p className="muted">
              ¿Qué quieres hacer?
            </p>
          ) : (
            <p className="muted">
              {role === "cliente"
                ? "Inicia sesión para pedir comida"
                : role === "admin" ? "Inicia sesión como administrador" : "Inicia sesión como proveedor"}
            </p>
          )}
        </div>

        {!role ? (
          <div className="role-selection">
            {adminName && <button type="button" className="role-card role-welcome" onClick={() => nav("/admin/contactos")}><strong>Bienvenido administrador</strong><span>¿Quieres entrar con tu cuenta {adminName}?</span></button>}
            {suggested && suggested.role !== "admin" && <button type="button" className="role-card role-welcome" onClick={() => void signInSuggestedAccount()}><strong>{suggested.role === "proveedor" ? "Bienvenido proveedor" : "Bienvenido"}</strong><span>¿Quieres entrar con tu cuenta {suggested.name}?</span></button>}
            <button type="button" className="role-card" onClick={() => setRole("cliente")}><span className="role-icon">🥗</span><strong>Quiero pedir comida</strong><span>Ingresar como cliente</span></button>
            <button type="button" className="role-card" onClick={() => setRole("proveedor")}><span className="role-icon">🍳</span><strong>Quiero vender mis platillos</strong><span>Ingresar como proveedor</span></button>
            <div className="role-admin"><button type="button" className="change-role" onClick={() => adminName ? nav("/admin/contactos") : setRole("admin")}>Entrar como administrador</button><span>Solo se admiten cuentas de administradores autorizadas</span></div>
          </div>        ) : (
          <>
            <form className="form" onSubmit={onSubmit}>
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                placeholder="tucorreo@dominio.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <label htmlFor="login-password">
                Contraseña
              </label>

              <div className="pass">
                <input
                  id="login-password"
                  autoComplete="current-password"
                type={show ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) =>
                    setPassword(e.target.value)
                  }
                  required
                />

                <button
                  type="button"
                  className="ghost"
                  onClick={() => setShow(!show)}
                >
                  {show ? "Ocultar" : "Ver"}
                </button>
              </div>

              {error && (
                <div className="alert" role="alert">
                  {error}
                </div>
              )}

              <button
                className="btn primary"
                type="submit"
                disabled={loading}
              >
                {loading ? "Entrando..." : "Entrar"}
              </button>
            </form>

            {role !== "admin" && <div className="footer-links">
              <span className="muted">
                ¿No tienes cuenta?
              </span>

              <Link
                to="/register"
                state={{ role, returnTo }}
                className="link"
              >
                Crear una cuenta
              </Link>
            </div>}

            <button
              type="button"
              className="change-role"
              onClick={() => {
                setRole(null);
                setPassword("");
                setError("");
              }}
            >
              ← Cambiar tipo de usuario
            </button>
          </>
        )}
      </div>
    </div>
  );
}
