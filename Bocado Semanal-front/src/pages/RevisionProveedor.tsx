import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { api, setAuth } from "../api";
import { readSessionUser } from "../rememberAccount";
import logo from "../assets/logo.png";
import icon from "../assets/provider-next-menu-icon.png";

type Application = { nombreNegocio: string; razonSocial: string; descripcionNegocio: string; rfc: string; apellidos: string; telefono: string; domicilio: Record<string, string>; user: { name: string; email: string } };
const labels: Record<string, string> = { name: "Nombre", email: "Correo electrónico", apellidos: "Apellidos", telefono: "Teléfono", nombreNegocio: "Nombre del negocio", razonSocial: "Razón social", descripcionNegocio: "Descripción del negocio", rfc: "RFC", calle: "Calle", numeroExterior: "Número exterior", numeroInterior: "Número interior (opcional)", colonia: "Colonia", codigoPostal: "Código postal", ciudad: "Ciudad", estado: "Estado" };
export default function RevisionProveedor({ children }: { children: ReactNode }) {
  const nav = useNavigate();
  const [status, setStatus] = useState(""); const [notice, setNotice] = useState(false); const [reason, setReason] = useState(""); const [error, setError] = useState(""); const [editing, setEditing] = useState(false); const [form, setForm] = useState<Record<string, string>>({}); const [files, setFiles] = useState<Record<string, File>>({}); const [saving, setSaving] = useState(false);
  const [adminMessages, setAdminMessages] = useState<{ _id: string; message: string }[]>([]);
  async function loadMessages() { try { const { data } = await api.get("/provider/admin-messages"); setAdminMessages(data.items); } catch { /* El estado de revisión se consulta por separado. */ } }
  async function readMessage(id: string) { try { await api.put(`/provider/admin-messages/${id}/read`); setAdminMessages(items => items.filter(item => item._id !== id)); } catch { setError("No fue posible actualizar el mensaje."); } }
  useEffect(() => { void loadMessages(); const timer = window.setInterval(() => void loadMessages(), 15000); return () => window.clearInterval(timer); }, []);
  async function load() {
    const user = readSessionUser();
    const key = user?.id ? `bocado-proveedor-aprobado-${user.id}` : "";
    if (!navigator.onLine) {
      if (key && sessionStorage.getItem(key) === "si") { setStatus("aprobado"); setNotice(false); setError(""); }
      else setError("Necesitas conexión para comprobar el estado de tu cuenta.");
      return;
    }
    try {
      const { data } = await api.get("/provider/review-status", { timeout: 6000 });
      if (key) { if (data.status === "aprobado") sessionStorage.setItem(key, "si"); else sessionStorage.removeItem(key); }
      setStatus(data.status); setReason(data.reason || ""); setNotice(Boolean(data.notice)); setError("");
    } catch (err: any) {
      if (!err?.response && key && sessionStorage.getItem(key) === "si") { setStatus("aprobado"); setNotice(false); }
      else { if (key) sessionStorage.removeItem(key); setStatus(""); setError(err?.response?.data?.message || "Necesitas conexión para comprobar el estado de tu cuenta."); }
    }
  }
  useEffect(() => { void load(); const timer = window.setInterval(() => void load(), 15000); const update = () => void load(); window.addEventListener("online", update); window.addEventListener("offline", update); return () => { window.clearInterval(timer); window.removeEventListener("online", update); window.removeEventListener("offline", update); }; }, []);
  async function edit() { try { const { data } = await api.get("/provider/application"); const item: Application = data.item; setForm({ name: item.user?.name || "", email: item.user?.email || "", apellidos: item.apellidos, telefono: item.telefono, nombreNegocio: item.nombreNegocio, razonSocial: item.razonSocial, descripcionNegocio: item.descripcionNegocio, rfc: item.rfc, ...item.domicilio }); setEditing(true); setError(""); } catch { setError("No fue posible consultar tus datos."); } }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (Object.values(files).reduce((total, file) => total + file.size, 0) > 4 * 1024 * 1024) { setError("Los documentos no pueden superar 4 MB en conjunto."); return; }
    setSaving(true); setError("");
    try { const addressKeys = ["calle", "numeroExterior", "numeroInterior", "colonia", "codigoPostal", "ciudad", "estado"]; const data = { ...form, domicilio: Object.fromEntries(addressKeys.map(key => [key, form[key] || ""])) }; const body = new FormData(); body.append("data", JSON.stringify(data)); Object.entries(files).forEach(([key, file]) => body.append(key, file)); await api.patch("/provider/application", body); setEditing(false); setFiles({}); await load(); } catch (err: any) { setError(err?.response?.data?.message || "No fue posible reenviar tu solicitud."); } finally { setSaving(false); }
  }
  if (status === "aprobado" && !notice) return <>{children}</>;
  return <div className="provider-page"><header className="provider-header"><div className="provider-header-content"><button className="provider-brand" onClick={() => nav("/vista-principal")}><img src={logo} alt="Bocado Semanal" /></button><button className="provider-link" onClick={() => { sessionStorage.removeItem("token"); setAuth(null); nav("/login"); }}>Cerrar sesión</button></div></header><main className="provider-content"><section className="provider-details review-wait">
    <img src={icon} alt="" /><div><h1>{status === "aprobado" ? "Tu cuenta fue validada" : status === "rechazado" ? "Tu solicitud necesita correcciones" : "Estamos validando tu cuenta"}</h1>
    {error && <p className="provider-error" role="alert">{error} <button className="btn" onClick={() => void load()}>Reintentar</button></p>}
    {!status && !error && <p>Comprobando el estado de tu cuenta...</p>}

{status === "aprobado" && (
  <>
    <p>Ya puedes acceder a tu espacio de proveedor.</p>

    <div className="review-actions">
      <button
        type="button"
        className="btn provider-button"
        onClick={async () => {
          try {
            await api.put("/provider/review-status/read");
            setNotice(false);
          } catch {
            setError("No fue posible actualizar el aviso.");
          }
        }}
      >
        Continuar
      </button>

      <button
        type="button"
        className="btn review-back"
        onClick={() => nav("/vista-principal")}
      >
        Volver al inicio
      </button>
    </div>
  </>
)}

    {status === "pendiente" && <><p>Una vez aprobada tu solicitud, aquí podrás organizar los platillos de cada semana.</p><div className="review-status"><strong>Perfil en revisión</strong><p>Tu solicitud está siendo revisada. Te avisaremos cuando haya una resolución. Puedes volver al inicio mientras tanto.</p></div></>}
    {status === "rechazado" && <><p>Revisamos tu registro y necesitamos que corrijas lo siguiente:</p><div className="review-status">{reason}</div>{!editing && <button className="btn provider-button" onClick={() => void edit()}>Corregir información y reenviar</button>}</>}
    {adminMessages.length > 0 && <section><h2>Mensajes de administración</h2>{adminMessages.map(item => <div className="review-status" key={item._id}><p>{item.message}</p><button className="btn" type="button" onClick={() => void readMessage(item._id)}>Marcar como leído</button></div>)}</section>}
    {editing && <form className="provider-form" onSubmit={submit}>{Object.entries(labels).map(([key,label]) => <label key={key}>{label}<input value={form[key] || ""} onChange={e => setForm({ ...form, [key]: e.target.value })} required={key !== "numeroInterior"} /></label>)}{Object.entries({ identificacion: "Identificación oficial", constanciaFiscal: "Constancia de situación fiscal", comprobanteDomicilio: "Comprobante de domicilio" }).map(([key,label]) => <label key={key}>{label} (opcional si no necesitas reemplazarlo)<input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => { const file = e.target.files?.[0]; if (file) setFiles({ ...files, [key]: file }); }} /></label>)}<button className="btn provider-button" disabled={saving}>{saving ? "Enviando..." : "Reenviar solicitud"}</button></form>}
        {status !== "aprobado" && (
      <button
        type="button"
        className="btn"
        onClick={() => nav("/vista-principal")}
      >
        Volver al inicio
      </button>
    )}
  </div>
</section>
</main>
</div>;
}
