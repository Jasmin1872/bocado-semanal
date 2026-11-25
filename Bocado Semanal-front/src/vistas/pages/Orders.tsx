import { useEffect, useState } from "react";
import { api } from "../../api";
import { formatPrice } from "../data/catalog";

type Order = { menuBundles?: { _id: string; week: string; price: number; quantity: number }[]; _id: string; paymentStatus?: string; paymentReference?: string; provider: { _id: string; nombreNegocio: string } | null; status: string; total?: number; items: { _id: string; name?: string; quantity: number; price?: number; comment?: string; reply?: string }[] };
export default function Orders({ go }: { go: (page: string) => void }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [ratingMessage, setRatingMessage] = useState("");
  useEffect(() => {
    if (!sessionStorage.getItem("token")) { setError("Inicia sesión como cliente para consultar tus pedidos."); setLoading(false); return; }
    let active = true;
    function loadOrders() {
      if (!sessionStorage.getItem("token")) return;
      api.get("/orders").then(({ data }) => { if (active) { setOrders(data.items); setError(""); } }).catch((err) => { if (active) setError(err?.response?.data?.message || "No fue posible consultar tus pedidos."); }).finally(() => { if (active) setLoading(false); });
    }
    loadOrders();
    const timer = window.setInterval(() => { if (navigator.onLine) loadOrders(); }, 15000);
    window.addEventListener("online", loadOrders);
    api.get("/ratings/mine").then(({ data }) => setRatings(Object.fromEntries(data.items.map((item: { provider: string; stars: number }) => [item.provider, item.stars])))).catch(() => setError("No fue posible consultar tus calificaciones."));
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("online", loadOrders); };
  }, []);
  async function rate(providerId: string, stars: number) {
    setRatingMessage("");
    try { await api.put(`/ratings/${providerId}`, { stars }); setRatings((current) => ({ ...current, [providerId]: stars })); setRatingMessage("Tu calificación se guardó correctamente."); }
    catch (err: any) { setError(err?.response?.data?.message || "No fue posible guardar la calificación."); }
  }
  return <main className="page-wrap menu-page orders-page"><section className="panel"><h1>Mis pedidos</h1>
    
    {loading && <p>Cargando pedidos...</p>}{error && <p role="alert">{error}</p>}
    {!loading && !error && orders.length === 0 && <p>No tienes pedidos registrados.</p>}
    {orders.slice((page - 1) * 5, page * 5).map((order) => <article className="panel" key={order._id}>
      <h2>Pedido {order._id}</h2><p>Proveedor: {order.provider?.nombreNegocio || "No disponible"}</p><p>Estado: {order.status}</p>{order.paymentStatus === "approved" && <p>Referencia: {order.paymentReference}</p>}
      {order.items.map((item) => <div key={item._id}><p>{item.name || "Platillo"} · Cantidad: {item.quantity}{item.price !== undefined && ` · ${formatPrice(item.price)}`}</p>{item.comment && <p>Tu comentario: {item.comment}</p>}{item.comment && <p>{item.reply ? `Respuesta del proveedor: ${item.reply}` : "Pendiente de respuesta del proveedor."}</p>}</div>)}
      {order.menuBundles?.map((menu) => <p key={menu._id}>Menú completo: {menu.week} × {menu.quantity} · {formatPrice(menu.price * menu.quantity)}</p>)}
      {order.total !== undefined && <p>Total: {formatPrice(order.total)}</p>}
      {order.provider && <div className="customer-rating"><p>Califica a {order.provider.nombreNegocio}</p><div className="customer-rating-stars">{[1, 2, 3, 4, 5].map((stars) => <button key={stars} type="button" className={stars <= (ratings[order.provider!._id] || 0) ? "selected" : ""} aria-label={`${stars} estrella${stars === 1 ? "" : "s"}`} onClick={() => rate(order.provider!._id, stars)}>★</button>)}</div>{ratings[order.provider._id] && <p>Tu calificación: {ratings[order.provider._id]} de 5</p>}</div>}
    </article>)}
    {orders.length > 5 && <div><button className="btn" type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button> <span>Página {page} de {Math.ceil(orders.length / 5)}</span> <button className="btn" type="button" disabled={page >= Math.ceil(orders.length / 5)} onClick={() => setPage(page + 1)}>Siguiente</button></div>}{ratingMessage && <p role="status">{ratingMessage}</p>}
    <button className="btn primary" onClick={() => go("menu")}>Ver menú</button>
  </section></main>;
}
