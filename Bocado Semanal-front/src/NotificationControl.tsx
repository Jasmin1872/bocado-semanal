import { useEffect, useRef, useState } from "react";
import { api } from "./api";

export function notifyDevice(title: string, body: string, tag?: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try { new Notification(title, { body, icon: "/icons/Icon-192x192.png", tag }); } catch { /* Los avisos internos siguen disponibles. */ }
}

type ProviderNotice = {
  id: string; kind: "order" | "request" | "rating" | "contact" | "admin"; customer: string; message: string; reply?: string;
};

export function useProviderNotifications(enabled: boolean) {
  const known = useRef<Set<string> | null>(null);
  const [notices, setNotices] = useState<ProviderNotice[]>([]);
  const [noticeError, setNoticeError] = useState("");
  useEffect(() => {
    if (!enabled) { known.current = null; setNotices([]); return; }
    let active = true;
    function checkUpdates() {
      Promise.all([api.get("/provider/orders"), api.get("/provider/requests"), api.get("/provider/ratings"), api.get("/contact/mine"), api.get("/provider/admin-messages")]).then(([ordersResponse, requestsResponse, ratingsResponse, contactResponse, adminResponse]) => {
        if (!active) return;
        const orders = ordersResponse.data.items;
        const requests = requestsResponse.data.items;
        const ratings = ratingsResponse.data.items;
        const contacts = contactResponse.data.items;
        const adminMessages = adminResponse.data.items;
        const ids = new Set<string>([
          ...adminMessages.map((item: { _id: string }) => `admin:${item._id}`),
          ...orders.map((item: { _id: string }) => `order:${item._id}`),
          ...requests.map((item: { _id: string }) => `request:${item._id}`),
          ...ratings.map((item: { _id: string; updatedAt: string }) => `rating:${item._id}:${item.updatedAt}`),
          ...contacts.filter((item: { replyRead: boolean }) => !item.replyRead).map((item: { _id: string; updatedAt: string }) => `contact:${item._id}:${item.updatedAt}`)
        ]);
        if (known.current) for (const id of ids) if (!known.current.has(id)) notifyDevice("Bocado Semanal", id.startsWith("admin:") ? "Recibiste un mensaje de administración." : id.startsWith("order:") ? "Recibiste un pedido nuevo." : id.startsWith("rating:") ? "Recibiste una calificación." : id.startsWith("contact:") ? "Administración respondió tu mensaje." : "Recibiste una petición de un cliente.", id);
        known.current = ids;
        setNotices([
          ...adminMessages.map((item: any) => ({ id: item._id, kind: "admin" as const, customer: "Administración", message: item.message })),
          ...orders.filter((item: any) => !item.providerRead).map((item: any) => ({ id: item._id, kind: "order" as const, customer: item.customer?.name || "Cliente", message: "Recibiste un pedido." })),
          ...requests.filter((item: any) => !item.providerRead).map((item: any) => ({ id: item._id, kind: "request" as const, customer: item.customer?.name || "Cliente", message: item.message })),
          ...ratings.filter((item: any) => !item.providerRead).map((item: any) => ({ id: item._id, kind: "rating" as const, customer: item.customer?.name || "Cliente", message: `Te calificó con ${item.stars} de 5 estrellas.` })),
          ...contacts.filter((item: any) => !item.replyRead).map((item: any) => ({ id: item._id, kind: "contact" as const, customer: "Administración", message: item.reply, reply: item.reply }))
        ]);
        setNoticeError("");
      }).catch(() => { if (active) setNoticeError("No fue posible consultar las notificaciones."); });
    }
    checkUpdates();
    const timer = window.setInterval(checkUpdates, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [enabled]);

  async function markNoticeRead(notice: ProviderNotice) {
    try {
      if (notice.kind === "admin") await api.put(`/provider/admin-messages/${notice.id}/read`); else if (notice.kind === "contact") await api.put(`/contact/${notice.id}/read`, { reply: notice.reply }); else await api.put(`/provider/notifications/${notice.kind}/${notice.id}/read`);
      setNotices((current) => current.filter((item) => item.kind !== notice.kind || item.id !== notice.id));
      setNoticeError("");
    } catch { setNoticeError("No fue posible marcar la notificación como leída."); }
  }
  return { notices, noticeError, markNoticeRead };
}
export default function NotificationControl() {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("Notification" in window ? Notification.permission : "unsupported");
  async function activate() {
    if (!("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") notifyDevice("Bocado Semanal", "Las notificaciones de esta computadora están activadas.");
  }
  if (permission === "unsupported") return <p>Este navegador no admite notificaciones de escritorio.</p>;
  if (permission === "denied") return <p>Las notificaciones están bloqueadas en la configuración del navegador.</p>;
  if (permission === "granted") return <div><p>Notificaciones de escritorio activadas mientras la aplicación está abierta.</p><button className="btn" type="button" onClick={() => notifyDevice("Bocado Semanal", "Esta es una notificación de prueba.")}>Probar notificación</button></div>;
  return <button className="btn" type="button" onClick={activate}>Activar notificaciones de escritorio</button>;
}