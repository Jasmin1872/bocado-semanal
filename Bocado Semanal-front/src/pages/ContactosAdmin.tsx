import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, setAuth } from "../api";
import logo from "../assets/logo.png";
import NotificationBell from "../NotificationBell";
import SolicitudesProveedores from "./SolicitudesProveedores";

type Contacto = { _id: string; name: string; email: string; message: string; reply?: string; user?: string | null; status?: string; createdAt: string };

export default function ContactosAdmin() {
  const nav = useNavigate();
  const [items, setItems] = useState<Contacto[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [pending, setPending] = useState(0);
  const [applications, setApplications] = useState(false);
  const [directory, setDirectory] = useState(false);
  const [tab, setTab] = useState<"pendiente" | "resuelto">("pendiente");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    async function load() {
      try {
        const { data } = await api.get("/contact", { params: { page, status: tab } });
        if (!active) return;
        setItems(data.items); setPages(data.pages); setPending(data.pending);
        if (data.page !== page) setPage(data.page);
        setReplies((current) => {
          const next = { ...current };
          data.items.forEach((item: Contacto) => { if (next[item._id] === undefined) next[item._id] = item.reply || ""; });
          return next;
        });
        setError("");
      } catch (err: any) { if (active) setError(err?.response?.data?.message || "No fue posible consultar los mensajes."); }
      finally { if (active) setLoading(false); }
    }
    void load();
    const timer = window.setInterval(load, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [page, tab, refresh]);

  async function reply(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    if (saving || !replies[id]?.trim()) return;
    setSaving(id); setError(""); setMessage("");
    try { await api.put(`/contact/${id}/reply`, { reply: replies[id].trim() }); setMessage("Respuesta guardada."); setRefresh((current) => current + 1); }
    catch (err: any) { setError(err?.response?.data?.message || "No fue posible guardar la respuesta."); }
    finally { setSaving(""); }
  }
  async function resolve(id: string) {
    if (saving) return;
    setSaving(id); setError(""); setMessage("");
    try { await api.put(`/contact/${id}/resolve`); setMessage("Mensaje marcado como resuelto."); setRefresh((current) => current + 1); }
    catch (err: any) { setError(err?.response?.data?.message || "No fue posible actualizar el mensaje."); }
    finally { setSaving(""); }
  }
  function logout() { sessionStorage.removeItem("token"); setAuth(null); nav("/login"); }

  return <div className="provider-page">
    <header className="provider-header"><div className="provider-header-content">
      <button className="provider-brand" type="button" onClick={() => nav("/vista-principal")}><img src={logo} alt="Bocado Semanal" /></button>
      <nav className="provider-nav" aria-label="Administración">

        <button className="provider-nav-link" type="button" onClick={() => { setApplications(false); setDirectory(false); setTab("resuelto"); setPage(1); }}>Historial de comentarios</button>
        <button className="provider-nav-link" type="button" onClick={() => { setDirectory(false); setApplications(true); }}>Solicitudes de proveedores</button>
        <button className="provider-nav-link" type="button" onClick={() => { setApplications(false); setDirectory(true); }}>Lista de proveedores</button>
      </nav>

          <div className="provider-header-actions">
            <button className="provider-nav-link" type="button" aria-label={`Notificaciones (${pending})`} onClick={() => { setApplications(false); setDirectory(false); setTab("pendiente"); setPage(1); }}><NotificationBell count={pending} /></button>
            <button className="provider-link" type="button" onClick={logout}>Cerrar sesión</button>
          </div>
    </div></header>
    <main className="provider-content"><section className="provider-details">
      {applications || directory ? <SolicitudesProveedores key={directory ? "directory" : "applications"} directory={directory} /> : <>
      <h1>{tab === "pendiente" ? "Dudas y comentarios pendientes" : "Historial de comentarios"}</h1>
      {loading && <p>Cargando mensajes...</p>}
      {error && <p className="provider-error" role="alert">{error}</p>}
      {message && <p className="provider-message" role="status">{message}</p>}
      {!loading && !error && items.length === 0 && <p>No hay mensajes en este apartado.</p>}
      {items.map((item) => <article className="provider-item" key={item._id}>
        <div><strong>{item.name}</strong><p>{new Date(item.createdAt).toLocaleString("es-MX")}</p><p>{item.message}</p>
          <p>Estado: {item.status === "resuelto" ? "Resuelto" : "Pendiente"}</p>
          {!item.user && <p>Este mensaje fue enviado sin iniciar sesión; la respuesta queda en administración.</p>}
          {tab === "resuelto" ? <p>Respuesta: {item.reply || "Sin respuesta"}</p> : <>
            <form className="provider-form" onSubmit={(e) => reply(e, item._id)}>
              <label htmlFor={`contact-reply-${item._id}`}>Respuesta</label>
              <textarea id={`contact-reply-${item._id}`} value={replies[item._id] || ""} maxLength={2000} onChange={(e) => setReplies({ ...replies, [item._id]: e.target.value })} required />
              <button className="btn provider-button" disabled={!!saving}>{item.reply ? "Actualizar respuesta" : "Enviar respuesta"}</button>
            </form>
            <button className="btn" type="button" disabled={!!saving} onClick={() => resolve(item._id)}>Marcar como resuelto</button>
          </>}
        </div>
      </article>)}
      {pages > 1 && <div className="provider-orders-pagination"><button className="btn" type="button" disabled={page === 1 || loading} onClick={() => setPage(page - 1)}>Anterior</button><span>Página {page} de {pages}</span><button className="btn" type="button" disabled={page >= pages || loading} onClick={() => setPage(page + 1)}>Siguiente</button></div>}
      </>}
    </section></main>
  </div>;
}