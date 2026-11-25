import { useEffect, useState } from "react";
import { api, setAuth } from "../../api";
import { rememberAccount } from "../../rememberAccount";

type Props = { go: (page: string) => void };
type UserProfile = { name: string; email: string; role: string };

export default function Account({ go }: Props) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!sessionStorage.getItem("token")) {
      go("acceso");
      return;
    }
    api.get("/auth/profile")
      .then(({ data }) => {
        setProfile(data.user);
        setName(data.user.name || "");
        setEmail(data.user.email || "");
      })
      .catch((err) => setError(err?.response?.data?.message || "No fue posible consultar tus datos."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!profile || saving || error || !navigator.onLine || !name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return;
    if (profile.name === name.trim() && profile.email === email.trim().toLowerCase()) return;
    const timer = window.setTimeout(() => { void saveProfile(); }, 1200);
    return () => window.clearTimeout(timer);
  }, [profile, name, email, saving, error]);

  async function saveProfile(e?: React.FormEvent) {
    e?.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { data } = await api.put("/auth/profile", { name, email });
      setProfile(data.user);
      rememberAccount(data.user);
      setMessage(data.message || "Tus datos se actualizaron correctamente.");
    } catch (err: any) {
      setError(err?.response?.data?.message || "No fue posible actualizar tus datos.");
    } finally {
      setSaving(false);
    }
  }

  function logout() {
    sessionStorage.removeItem("token");
    setAuth(null);
    go("acceso");
  }

  return <main className="page-wrap menu-page account-page">
    <section className="account-card panel">
      <p className="section-kicker">MI CUENTA</p>
      <h1>Perfil</h1>
      <p className="account-intro">Consulta y actualiza la información de tu cuenta.</p>
      {loading && <p>Cargando tus datos...</p>}
      {!loading && error && <p className="account-error" role="alert">{error}</p>}
      {!loading && profile && <form className="view-form account-form" onSubmit={saveProfile}>
        <label>Nombre<input value={name} onChange={(e) => { setName(e.target.value); setError(""); }} required /></label>
        <label>Correo electrónico<input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(""); }} required /></label>
        <p className="account-role">Tipo de cuenta: <strong>{profile.role === "cliente" ? "Cliente" : "Proveedor"}</strong></p>
        {message && <p className="account-message" role="status">{message}</p>}
        <div className="account-actions">
          <button className="btn primary" disabled={saving}>{saving ? "Guardando..." : "Guardar cambios"}</button>
          <button className="btn account-orders" type="button" onClick={() => go("pedidos")}>Mis pedidos y calificaciones</button>
          <button className="btn account-logout" type="button" onClick={logout}>Cerrar sesión</button>
        </div>
      </form>}
    </section>
  </main>;
}
