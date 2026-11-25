import NotificationBell from "../NotificationBell";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, setAuth } from "../api";
import { useProviderNotifications } from "../NotificationControl";
import logo from "../assets/logo.png";

type ProviderProfile = {
  nombreNegocio: string; descripcionNegocio: string; curp: string;
  domicilio: { calle: string; numeroExterior: string; numeroInterior: string; colonia: string; codigoPostal: string; ciudad: string; estado: string };
};

export default function PerfilProveedor() {
  const nav = useNavigate();
  const { notices } = useProviderNotifications(true);
  const [profile, setProfile] = useState<ProviderProfile | null>(null);
  const savedProfile = useRef("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [rating, setRating] = useState({ average: 0, count: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let currentLogoUrl = "";
    Promise.all([
      api.get("/provider/profile"),
      api.get("/provider/profile/logo", { responseType: "blob" }).catch((err) => err?.response?.status === 404 ? null : Promise.reject(err))
    ]).then(([profileResponse, logoResponse]) => {
      savedProfile.current = JSON.stringify(profileResponse.data.profile);
      setProfile(profileResponse.data.profile);
      if (logoResponse) {
        currentLogoUrl = URL.createObjectURL(logoResponse.data);
        setLogoUrl(currentLogoUrl);
      }
    }).catch((err) => setError(err?.response?.data?.message || "No fue posible cargar tu perfil."))
      .finally(() => setLoading(false));
    function loadRating() { api.get("/provider/ratings").then(({ data }) => setRating(data)).catch(() => {}); }
    loadRating();
    const timer = window.setInterval(loadRating, 15000);
    return () => { window.clearInterval(timer); if (currentLogoUrl) URL.revokeObjectURL(currentLogoUrl); };
  }, []);

  useEffect(() => {
    if (!profile || loading || saving || error || !navigator.onLine || !savedProfile.current || JSON.stringify(profile) === savedProfile.current) return;
    const address = profile.domicilio;
    if (!profile.nombreNegocio.trim() || !profile.descripcionNegocio.trim() || !address.calle?.trim() || !address.numeroExterior?.trim() || !address.colonia?.trim() || !/^\d{5}$/.test(address.codigoPostal || "") || !address.ciudad?.trim() || !address.estado?.trim()) return;
    const timer = window.setTimeout(() => { void saveProfile(); }, 1200);
    return () => window.clearTimeout(timer);
  }, [profile, loading, saving, error]);

  async function saveProfile(e?: FormEvent<HTMLFormElement>) {
    e?.preventDefault();
    if (!profile || saving) return;
    setSaving(true); setError(""); setMessage("");
    try {
      const sent = JSON.stringify(profile);
      const { data } = await api.put("/provider/profile", profile);
      savedProfile.current = JSON.stringify(data.profile);
      setProfile((current) => current && JSON.stringify(current) === sent ? data.profile : current);
      setMessage("Perfil actualizado correctamente.");
    } catch (err: any) { setError(err?.response?.data?.message || "No fue posible guardar el perfil."); }
    finally { setSaving(false); }
  }

  async function saveLogo(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!logoFile || saving) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(logoFile.type) || logoFile.size > 4 * 1024 * 1024) {
      setError("El logotipo debe ser JPG, PNG o WEBP y pesar hasta 4 MB."); return;
    }
    const form = new FormData(); form.append("logo", logoFile);
    setSaving(true); setError(""); setMessage("");
    try {
      await api.post("/provider/profile/logo", form);
      if (logoUrl.startsWith("blob:")) URL.revokeObjectURL(logoUrl);
      setLogoUrl(URL.createObjectURL(logoFile));
      setLogoFile(null);
      (e.target as HTMLFormElement).reset();
      setMessage("Logotipo actualizado correctamente.");
    } catch (err: any) { setError(err?.response?.data?.message || "No fue posible guardar el logotipo."); }
    finally { setSaving(false); }
  }

  function logout() { sessionStorage.removeItem("token"); setAuth(null); nav("/"); }

  return <div className="provider-page">
    <header className="provider-header"><div className="provider-header-content">
      <button className="provider-brand" type="button" onClick={() => nav("/proveedor")}><img src={logo} alt="Bocado Semanal" /></button>
      <nav className="provider-nav" aria-label="Menú del proveedor">
        <button className="provider-nav-link" type="button" onClick={() => nav("/proveedor")}>Inicio</button>

        <button className="provider-nav-link active" type="button">Perfil</button>
      </nav>

          <div className="provider-header-actions">
            <button className="provider-nav-link" type="button" aria-label={`Notificaciones (${notices.length})`} onClick={() => nav("/proveedor?seccion=notificaciones")}><NotificationBell count={notices.length} /></button>
            <button className="provider-link provider-mode" type="button" onClick={() => nav("/vista-principal")}>Modo cliente</button>
          </div>
      <button className="provider-link" type="button" onClick={logout}>Cerrar sesión</button>
    </div></header>
    <main className="provider-content provider-profile-page">
      <section className="provider-details provider-profile-view">
        <p className="provider-label">MI PERFIL</p><h1>Perfil del negocio</h1>
        {!loading && <div className="provider-rating-summary"><span aria-hidden="true">★</span><strong>{rating.count ? rating.average.toFixed(1) : "Sin calificaciones"}</strong><small>{rating.count ? `${rating.count} ${rating.count === 1 ? "cliente calificó" : "clientes calificaron"}` : "Aún no tienes calificaciones"}</small></div>}
        {loading && <p>Cargando tu perfil...</p>}
        {error && <p className="provider-error" role="alert">{error}</p>}
        {message && <p className="provider-message" role="status">{message}</p>}
        {!loading && profile && <div className="provider-profile-editor">
          <aside className="provider-profile-photo-card">
            <div className="provider-profile-photo">{logoUrl ? <img src={logoUrl} alt={`Logotipo de ${profile.nombreNegocio}`} /> : <span>Sin logotipo</span>}</div>
            <p>Foto de perfil del negocio</p>
            <form className="provider-logo-form" onSubmit={saveLogo}>
              <label htmlFor="provider-logo">Subir o cambiar logotipo</label>
              <input id="provider-logo" type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)} required />
              <button className="btn provider-button" disabled={saving}>{saving ? "Guardando..." : "Guardar logotipo"}</button>
            </form>
          </aside>
          <form className="provider-form provider-profile-form" onSubmit={saveProfile} onChange={() => setError("")}>
            <p className="provider-label">DATOS DEL NEGOCIO</p>
            <label htmlFor="provider-name">Nombre del negocio</label>
            <input id="provider-name" value={profile.nombreNegocio} onChange={(e) => setProfile({ ...profile, nombreNegocio: e.target.value })} required />
            <label htmlFor="provider-description">Descripción del negocio</label>
            <textarea id="provider-description" value={profile.descripcionNegocio} onChange={(e) => setProfile({ ...profile, descripcionNegocio: e.target.value })} required />
            <div className="provider-profile-address">{([ ["calle", "Calle"], ["numeroExterior", "Número exterior"], ["numeroInterior", "Número interior (opcional)"], ["colonia", "Colonia"], ["codigoPostal", "Código postal"], ["ciudad", "Ciudad"], ["estado", "Estado"] ] as const).map(([field, label]) => <div key={field}><label htmlFor={`provider-${field}`}>{label}</label><input id={`provider-${field}`} value={profile.domicilio[field] || ""} onChange={(e) => setProfile({ ...profile, domicilio: { ...profile.domicilio, [field]: e.target.value } })} required={field !== "numeroInterior"} /></div>)}</div>
            <label htmlFor="provider-curp">CURP (opcional)</label>
            <input id="provider-curp" value={profile.curp || ""} onChange={(e) => setProfile({ ...profile, curp: e.target.value })} />
            <div className="provider-profile-actions"><button className="btn provider-button" disabled={saving}>{saving ? "Guardando..." : "Guardar cambios"}</button><button className="btn provider-profile-logout" type="button" onClick={logout}>Cerrar sesión</button></div>
          </form>
        </div>}
      </section>
    </main>
  </div>;
}
