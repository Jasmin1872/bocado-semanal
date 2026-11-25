import { api } from "../api";
import { readSessionUser } from "../rememberAccount";

type PendingMessage = { id: string; owner: string; kind: "request" | "request-reply" | "order-reply"; dishId?: string; targetId?: string; itemId?: string; message: string; cancelled?: boolean };
const key = "bocado-mensajes-pendientes";
let syncing = false;
function read(): PendingMessage[] { try { const items = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(items) ? items : []; } catch { return []; } }
function save(items: PendingMessage[]) { localStorage.setItem(key, JSON.stringify(items)); }
export function queueMessage(item: Omit<PendingMessage, "id" | "owner">, existingId?: string) {
  const user = readSessionUser();
  if (!user) throw new Error("No se pudo identificar la sesión para guardar el mensaje.");
  const id = existingId || `mensaje-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  save([...read(), { ...item, id, owner: user.id }]);
  return id;
}
export function cancelPendingMessage(id: string) {
  const user = readSessionUser();
  if (!user) throw new Error("No se pudo identificar la sesión.");
  const items = read();
  if (items.some((item) => item.id === id && item.owner === user.id)) save(items.map((item) => item.id === id && item.owner === user.id ? { ...item, cancelled: true } : item));
  else save([...items, { id, owner: user.id, kind: "request", message: "", cancelled: true }]);
  void syncPendingMessages();
}
export async function syncPendingMessages() {
  const user = readSessionUser();
  if (syncing || !user || !sessionStorage.getItem("token") || !navigator.onLine || !read().some((item) => item.owner === user.id)) return;
  syncing = true;
  try {
    const profile = await api.get("/auth/profile");
    if ((profile.data.user?.id || profile.data.user?._id) !== user.id) return;
    for (const original of read().filter((item) => item.owner === user.id)) {
      if (readSessionUser()?.id !== user.id || !sessionStorage.getItem("token")) break;
      const current = read().find((item) => item.id === original.id && item.owner === user.id);
      if (!current) continue;
      try {
      let requestId = "";
      if (current.kind === "request" && current.cancelled) {
        await api.delete(`/requests/client/${current.id}`);
      } else if (current.kind === "request") {
        const { data } = await api.post("/requests", { dishId: current.dishId, message: current.message, clientId: current.id });
        requestId = data.item._id;
        if (read().find((item) => item.id === current.id)?.cancelled) await api.delete(`/requests/client/${current.id}`);
        else window.dispatchEvent(new CustomEvent("bocado-mensaje-enviado", { detail: { id: current.id, requestId, dishId: current.dishId, owner: user.id } }));
      } else if (current.kind === "request-reply") {
        await api.put(`/provider/requests/${current.targetId}/reply`, { reply: current.message });
      } else {
        await api.put(`/provider/orders/${current.targetId}/items/${current.itemId}/reply`, { reply: current.message });
      }
      save(read().filter((item) => item.id !== current.id || item.owner !== user.id));
      } catch (error: any) {
        const status = error?.response?.status;
        if (!status || status === 401 || status >= 500) throw error;
        window.dispatchEvent(new CustomEvent("bocado-mensajes-pendientes-error", { detail: error?.response?.data?.message || "No fue posible enviar un mensaje pendiente." }));
      }
    }
    window.dispatchEvent(new Event("bocado-mensajes-actualizados"));
  } catch (error: any) {
    window.dispatchEvent(new CustomEvent("bocado-mensajes-pendientes-error", { detail: error?.response?.data?.message || "No se pudo conectar para enviar el mensaje pendiente." }));
  } finally { syncing = false; }
}
export function setupMessageSync() {
  const onOnline = () => { void syncPendingMessages(); };
  window.addEventListener("online", onOnline);
  const timer = window.setInterval(onOnline, 30000);
  void syncPendingMessages();
  return () => { window.removeEventListener("online", onOnline); window.clearInterval(timer); };
}