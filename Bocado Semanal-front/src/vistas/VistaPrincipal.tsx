import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { rememberSessionUser, readSessionUser } from "../rememberAccount";
import { setupMessageSync, syncPendingMessages } from "../offline/pendingMessages";
import { getCatalog, saveCatalog } from "../offline/db";
import { prepareCatalogImages } from "../offline/catalogImages";
import NotificationControl, { notifyDevice } from "../NotificationControl";
import { Header, Footer, DemoNote } from "./components/Layout";

import type { CatalogDish, CatalogProvider, CatalogMenu } from "./data/catalog";
import { normalizeCart, readCart, writeCart } from "./data/cart";
import type { CartData } from "./data/cart";
import Home from "./pages/Home";
import Menu from "./pages/Menu";
import MealDetail from "./pages/MealDetail";
import Cart from "./pages/Cart";
import Orders from "./pages/Orders";
import Providers from "./pages/Providers";
import ProviderProfile from "./pages/ProviderProfile";
import About from "./pages/About";
import Help from "./pages/Help";
import Policies from "./pages/Policies";
import Auth from "./pages/Auth";
import Account from "./components/Account";
import "./vistas.css";

type ContactNotice = { _id: string; message: string; reply: string; replyRead: boolean; replyHidden?: boolean };
type OrderNotice = { _id: string; status: string; customerStatusUnread?: boolean; provider: { nombreNegocio: string } | null };

type RequestNotice = { _id: string; dish: { name: string } | null; provider: { nombreNegocio: string } | null; message: string; reply: string; replyRead?: boolean; replyHidden?: boolean };

export default function VistaPrincipal() {
  const nav = useNavigate();
  const location = useLocation();
  const [providers, setProviders] = useState<CatalogProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cachedAt, setCachedAt] = useState("");
  const [imageCacheMessage, setImageCacheMessage] = useState("");
  useEffect(() => {
    if (!imageCacheMessage || imageCacheMessage === "Guardando fotos para verlas sin conexión...") return;
    const timer = window.setTimeout(() => setImageCacheMessage(""), 10000);
    return () => window.clearTimeout(timer);
  }, [imageCacheMessage]);
  const catalogVersion = useRef(0);
  const [cart, setCart] = useState<CartData | null>(readCart);

  const [providerAccount, setProviderAccount] = useState(() => Boolean(sessionStorage.getItem("token")) && readSessionUser()?.role === "proveedor");
  const [loggedIn, setLoggedIn] = useState(Boolean(sessionStorage.getItem("token")));
  useEffect(() => {
    function sessionExpired() { setLoggedIn(false); setProviderAccount(false); setRequests([]); setOrderNotices([]); setContactNotices([]); }
    window.addEventListener("bocado-sesion-caducada", sessionExpired);
    return () => window.removeEventListener("bocado-sesion-caducada", sessionExpired);
  }, []);

  const [requests, setRequests] = useState<RequestNotice[]>([]);
  const [orderNotices, setOrderNotices] = useState<OrderNotice[]>([]);
  const [contactNotices, setContactNotices] = useState<ContactNotice[]>([]);
  const [notificationError, setNotificationError] = useState("");
  const [deletingNotice, setDeletingNotice] = useState("");
  const requestRevision = useRef(0);
  const orderRevision = useRef(0);
  const contactRevision = useRef(0);
  const knownContactReplies = useRef<Record<string, string> | null>(null);
  const knownStatuses = useRef<Record<string, string> | null>(null);
  const knownReplies = useRef<Record<string, string> | null>(null);
  const partes = location.pathname.replace(/^\/vista-principal\/?/, "").split("/");
  const page = partes[0] || "inicio";
  const selectedProvider = providers.find((provider) => provider.id === partes[1]);
  let selectedMeal: CatalogDish | undefined;
  let mealProvider: CatalogProvider | undefined;
  for (const provider of providers) {
    for (const menu of provider.menus) {
      const meal = menu.dishes.find((dish) => dish.id === partes[1]);
      if (meal) { selectedMeal = meal; mealProvider = provider; }
    }
  }

  useEffect(() => {
    const cleanup = setupMessageSync();
    function sent(event: Event) {
      const detail = (event as CustomEvent).detail;
      if (!detail || detail.owner !== readSessionUser()?.id) return;
      setCart((current) => {
        if (!current) return current;
        const next = normalizeCart({ ...current, items: current.items.map((item) => item.pendingMessageId === detail.id ? { ...item, pendingMessageId: undefined, requestId: detail.requestId } : item) });
        writeCart(next);
        return next;
      });
    }
    window.addEventListener("bocado-mensaje-enviado", sent);
    return () => { cleanup(); window.removeEventListener("bocado-mensaje-enviado", sent); };
  }, []);

  async function loadCatalog() {
    const version = ++catalogVersion.current;
    setLoading(true);
    setError("");
    let hasSaved = false;
    try {
      const saved = await getCatalog();
      if (version !== catalogVersion.current) return;
      if (saved) { hasSaved = true; setProviders(saved.items); setCachedAt(saved.savedAt); setLoading(false); }
    } catch { /* Se intentará consultar el catálogo en línea. */ }
    if (!navigator.onLine) {
      if (version === catalogVersion.current) { setLoading(false); if (!hasSaved) setError("No hay información guardada. Conéctate para consultar los menús."); }
      return;
    }
    try {
      const { data } = await api.get("/catalog", { timeout: 6000 });
      if (version !== catalogVersion.current) return;
      setProviders(data.items);
      setCachedAt("");
      try {
        await saveCatalog(data.items);
        if (version !== catalogVersion.current) return;
        const hasImages = data.items.some((provider: CatalogProvider) => provider.hasLogo || provider.menus.some((menu) => menu.dishes.some((dish) => dish.hasPhoto)));
        setImageCacheMessage(hasImages ? "Guardando fotos para verlas sin conexión..." : "");
        if (hasImages) void prepareCatalogImages(data.items).then((result) => {
          if (version === catalogVersion.current) setImageCacheMessage(result.failed ? "Algunas fotos no se pudieron guardar para verlas sin conexión." : "");
        }).catch(() => { if (version === catalogVersion.current) setImageCacheMessage("No se pudieron guardar las fotos para verlas sin conexión."); });
      } catch { setImageCacheMessage("No se pudo guardar el catálogo para verlo sin conexión."); }
    } catch {
      if (version !== catalogVersion.current) return;
      setImageCacheMessage("");
      try {
        const saved = await getCatalog();
        if (saved) { setProviders(saved.items); setCachedAt(saved.savedAt); }
        else setError("No hay información guardada. Conéctate para consultar los menús.");
      } catch { setError("No fue posible consultar los menús. Inténtalo de nuevo."); }
    } finally {
      if (version === catalogVersion.current) setLoading(false);
    }
  }

  useEffect(() => {
    void loadCatalog();
    const update = () => { void loadCatalog(); };
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);

  useEffect(() => {
    if (!sessionStorage.getItem("token")) return;
    api.get("/auth/profile")
      .then(({ data }) => { if (data.user) { rememberSessionUser(data.user); void syncPendingMessages(); } setProviderAccount(data.user?.role === "proveedor"); })
      .catch((err) => { if (err?.response?.status === 401 || err?.response?.status === 403) setProviderAccount(false); else setProviderAccount(readSessionUser()?.role === "proveedor"); });
  }, []);

  useEffect(() => {
    if (!sessionStorage.getItem("token")) return;
    function loadRequests() {
      const revision = requestRevision.current;
      api.get("/requests").then(({ data }) => {
        if (revision !== requestRevision.current) return;
        const previous = knownReplies.current;
        const next: Record<string, string> = {};
        data.items.forEach((item: RequestNotice) => {
          next[item._id] = item.reply || "";
          if (previous && item.reply && previous[item._id] !== item.reply && !item.replyRead) notifyDevice("Bocado Semanal", "Un proveedor respondió a tu comentario.", `reply:${item._id}`);
        });
        knownReplies.current = next;
        setRequests(data.items);
      }).catch(() => {});
    }
    loadRequests();
    const timer = window.setInterval(loadRequests, 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!loggedIn || providerAccount) return;
    let active = true;
    function loadOrders() {
      const revision = orderRevision.current;
      api.get("/orders").then(({ data }) => {
        if (revision !== orderRevision.current) return;
        if (!active) return;
        const previous = knownStatuses.current;
        const next: Record<string, string> = {};
        data.items.forEach((item: OrderNotice) => {
          next[item._id] = item.status;
          if (previous && previous[item._id] && previous[item._id] !== item.status && item.customerStatusUnread) notifyDevice("Bocado Semanal", `Tu pedido está ${item.status}.`, `order-status:${item._id}`);
        });
        knownStatuses.current = next;
        setOrderNotices(data.items.filter((item: OrderNotice) => item.customerStatusUnread));
      }).catch(() => {});
    }
    loadOrders();
    const timer = window.setInterval(loadOrders, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [loggedIn, providerAccount]);

  useEffect(() => {
    if (!loggedIn || providerAccount) return;
    let active = true;
    function loadContactReplies() {
      const revision = contactRevision.current;
      api.get("/contact/mine").then(({ data }) => {
        if (revision !== contactRevision.current) return;
        if (!active) return;
        const previous = knownContactReplies.current;
        const next: Record<string, string> = {};
        data.items.forEach((item: ContactNotice) => {
          next[item._id] = item.reply;
          if (previous && previous[item._id] !== item.reply && !item.replyRead) notifyDevice("Bocado Semanal", "Administración respondió tu mensaje.", `contact:${item._id}`);
        });
        knownContactReplies.current = next;
        setContactNotices(data.items);
      }).catch(() => {});
    }
    loadContactReplies();
    const timer = window.setInterval(loadContactReplies, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [loggedIn, providerAccount]);

  async function deleteNotice(kind: "contact" | "order" | "request", item: ContactNotice | OrderNotice | RequestNotice) {
    if (deletingNotice) return;
    const key = `${kind}:${item._id}`;
    setDeletingNotice(key); setNotificationError("");
    try {
      if (kind === "contact") {
        await api.put(`/contact/${item._id}/hide-reply`, { reply: (item as ContactNotice).reply });
        contactRevision.current += 1;
        setContactNotices((current) => current.filter((entry) => entry._id !== item._id || entry.reply !== (item as ContactNotice).reply));
      } else if (kind === "request") {
        await api.put(`/requests/${item._id}/hide-reply`, { reply: (item as RequestNotice).reply });
        requestRevision.current += 1;
        setRequests((current) => current.map((entry) => entry._id === item._id && entry.reply === (item as RequestNotice).reply ? { ...entry, replyRead: true, replyHidden: true } : entry));
      } else {
        await api.put(`/orders/${item._id}/status-read`, { status: (item as OrderNotice).status });
        orderRevision.current += 1;
        setOrderNotices((current) => current.filter((entry) => entry._id !== item._id || entry.status !== (item as OrderNotice).status));
      }
    } catch (err: any) { setNotificationError(err?.response?.data?.message || "No fue posible eliminar la notificación. Inténtalo de nuevo."); }
    finally { setDeletingNotice(""); }
  }

  async function readContactNotice(item: ContactNotice) {
    try {
      await api.put(`/contact/${item._id}/read`, { reply: item.reply });
      contactRevision.current += 1;
      setContactNotices((current) => current.map((entry) => entry._id === item._id ? { ...entry, replyRead: true } : entry));
    } catch { setError("No fue posible actualizar la notificación."); }
  }

  async function readOrderNotice(item: OrderNotice) {
    try {
      await api.put(`/orders/${item._id}/status-read`, { status: item.status });
      setOrderNotices((current) => current.filter((entry) => entry._id !== item._id));
    } catch { setError("No fue posible actualizar la notificación del pedido."); }
  }

  async function readReply(id: string) {
    try {
      await api.put(`/requests/${id}/read`);
      requestRevision.current += 1;
      setRequests((current) => current.map((item) => item._id === id ? { ...item, replyRead: true } : item));
    } catch { setError("No fue posible actualizar la notificación."); }
  }

  function go(nextPage: string) {
    if (nextPage === "carrito" && providerAccount) return;
    if (nextPage === "modo-proveedor") {
      nav("/proveedor");
      return;
    }
    if (nextPage === "acceso") {
      nav("/login");
      return;
    }
    nav(nextPage === "inicio" ? "/vista-principal" : `/vista-principal/${nextPage}`);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function goDetail(id: string) {
    go(`detalle/${id}`);
  }

  function updateCart(next: CartData | null) { const clean = next ? normalizeCart(next) : null; setCart(clean); writeCart(clean); }

  function addToCart(meal: CatalogDish, provider: CatalogProvider, quantity: number, comment: string) {
    if (providerAccount) return "Las cuentas de proveedor no pueden realizar compras.";
    if (sessionStorage.getItem("bocado-checkout-attempt")) return "Recupera el resultado del pago pendiente antes de modificar el carrito.";
    const items = cart?.items || [];
    const existing = items.find((item) => item.dish.id === meal.id);
    if (existing && (existing.comment || "") !== comment) return "Este platillo ya está en el carrito con otro comentario. Puedes modificarlo desde el carrito.";
    if (existing && existing.quantity + quantity > 99) return "Máximo 99 porciones por platillo.";
    updateCart({ ...cart, items: existing ? items.map((item) => item.dish.id === meal.id ? { ...item, quantity: item.quantity + quantity } : item) : [...items, { dish: meal, quantity, comment, providerId: provider.id, providerName: provider.name }] });
    return "";
  }

  function addMenuToCart(menu: CatalogMenu, provider: CatalogProvider) {
    if (providerAccount) return "Las cuentas de proveedor no pueden realizar compras.";
    if (sessionStorage.getItem("bocado-checkout-attempt")) return "Recupera el resultado del pago pendiente antes de modificar el carrito.";
    const items = [...(cart?.items || [])];
    if (menu.dishes.some((dish) => items.find((item) => item.dish.id === dish.id)?.quantity === 99)) return "Máximo 99 porciones por platillo.";
    for (const dish of menu.dishes) {
      const index = items.findIndex((item) => item.dish.id === dish.id);
      if (index >= 0) items[index] = { ...items[index], quantity: items[index].quantity + 1 };
      else items.push({ dish, quantity: 1, providerId: provider.id, providerName: provider.name });
    }
    const menuBundles = [...(cart?.menuBundles || [])];
    if (typeof menu.price === "number") {
      const index = menuBundles.findIndex((item) => item.menuId === menu.id && item.providerId === provider.id);
      if (index >= 0 && menuBundles[index].price !== menu.price) return "El precio del menú cambió. Actualiza tu carrito antes de continuar.";
      if (index >= 0) menuBundles[index] = { ...menuBundles[index], quantity: menuBundles[index].quantity + 1 };
      else menuBundles.push({ menuId: menu.id, providerId: provider.id, week: menu.week, dishIds: menu.dishes.map((dish) => dish.id), price: menu.price, quantity: 1 });
    }
    updateCart({ items, menuBundles }); return "";
  }

  function goProvider(id: string) {
    go(`perfil-proveedor/${id}`);
  }

  const pages: Record<string, React.ReactNode> = {
    inicio: providerAccount ? <main className="provider-client-home"><section className="provider-client-hero"><div><h1>Espacio de<br />proveedor</h1><h2>¡Bienvenido, proveedor!</h2><p>Regresa a tu espacio para administrar tus menús.</p><button className="btn provider-client-return" type="button" onClick={() => go("modo-proveedor")}>Regresar a modo proveedor</button></div></section>
      <section className="provider-guide" aria-labelledby="provider-guide-title">
        <h2 id="provider-guide-title">Tu próximo menú, paso a paso</h2>
        <p>Una guía sencilla para organizar lo que ofrecerás cada semana.</p>
        <div className="provider-guide-grid">
          <article><span>01</span><h3>Planea tu semana</h3><p>Elige las fechas y organiza tu propuesta de comida.</p></article>
          <article><span>02</span><h3>Selecciona tus platillos</h3><p>Agrega de 3 a 5 opciones con ingredientes, descripción y fotografía.</p></article>
          <article><span>03</span><h3>Revisa tu menú</h3><p>Comprueba los platillos, precios y detalles antes de publicarlo.</p></article>
          <article><span>04</span><h3>Publica y prepárate</h3><p>Deja tu menú disponible y consulta los pedidos que recibas.</p></article>
        </div>
      </section>
      <section className="provider-benefits" aria-labelledby="provider-benefits-title">
        <h2 id="provider-benefits-title">Cocina, nosotros te ayudamos con el orden.</h2>
        <div className="provider-benefits-grid">
          <article><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M7 14h2m3 0h2m3 0h2M7 18h2m3 0h2"/></svg><h3>Organiza tu semana</h3><p>Planea tus menús con anticipación.</p></article>
          <article><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4.5V3h6v1.5M8 11l2 2 4-4M9 17h6"/></svg><h3>Pedidos en un lugar</h3><p>Da seguimiento sin perderte entre mensajes.</p></article>
          <article><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M15 5a3 3 0 0 1 0 6M17 13a5 5 0 0 1 4 5v2"/></svg><h3>Más cerca de tus clientes</h3><p>Muestra tus platillos a quienes buscan comida.</p></article>
        </div>
      </section>
      <section className="provider-community" aria-labelledby="provider-community-title">
        <h2 id="provider-community-title">Detrás de cada bocado, hay alguien como tú.</h2>
        <p>Bocado Semanal crece con las personas que cocinan, planean y ponen dedicación en cada platillo. Gracias por ser parte.</p>
      </section>
    </main> : <Home providers={providers} go={go} goDetail={goDetail} goProvider={goProvider} />,
    menu: <Menu providers={providers} goDetail={goDetail} goProvider={goProvider} />,
    detalle: selectedMeal && mealProvider ? <MealDetail key={selectedMeal.id} meal={selectedMeal} provider={mealProvider} go={go} goProvider={goProvider} addToCart={addToCart} providerAccount={providerAccount} /> : <main className="page-wrap menu-page"><section className="panel"><p>Platillo no encontrado o no disponible.</p><button className="btn" onClick={() => go("menu")}>Volver al menú</button></section></main>,
    carrito: providerAccount ? <main className="page-wrap menu-page"><section className="panel"><p>Las cuentas de proveedor no pueden realizar compras.</p><button className="btn" onClick={() => go("inicio")}>Volver al inicio</button></section></main> : <Cart go={go} cart={cart} updateCart={updateCart} />,
    pedidos: <Orders go={go} />,
    proveedores: <Providers providers={providers} go={go} goProvider={goProvider} />,
    "perfil-proveedor": selectedProvider ? <ProviderProfile provider={selectedProvider} providers={providers} go={go} goDetail={goDetail} addMenuToCart={addMenuToCart} providerAccount={providerAccount} /> : <main className="page-wrap menu-page"><section className="panel"><p>Proveedor no encontrado.</p><button className="btn" onClick={() => go("proveedores")}>Ver proveedores</button></section></main>,
    nosotros: <About go={go} />,
    ayuda: <Help />,
    cuenta: <Account go={go} />,
    notificaciones: <main className="page-wrap menu-page"><section className="panel"><h1>Notificaciones</h1><NotificationControl />{notificationError && <p role="alert">{notificationError}</p>}{requests.filter((item) => item.reply && !item.replyHidden).length === 0 && orderNotices.length === 0 && contactNotices.filter((item) => !item.replyHidden).length === 0 && <p>No tienes notificaciones nuevas.</p>}{contactNotices.filter((item) => !item.replyHidden).map((item) => <article className="panel" key={item._id}><strong>Respuesta de administración</strong><p>Tu mensaje: {item.message}</p><p>Respuesta: {item.reply}</p>{!item.replyRead && <button className="btn" type="button" onClick={() => readContactNotice(item)}>Marcar como leída</button>} <button className="btn" type="button" disabled={!!deletingNotice} onClick={() => deleteNotice("contact", item)}>Eliminar</button></article>)}{orderNotices.map((item) => <article className="panel" key={item._id}><strong>{item.provider?.nombreNegocio || "Proveedor"}</strong><p>Tu pedido está: {item.status}.</p><button className="btn" type="button" onClick={() => readOrderNotice(item)}>Marcar como leída</button><button className="btn" type="button" onClick={() => go("pedidos")}>Ver mis pedidos</button> <button className="btn" type="button" disabled={!!deletingNotice} onClick={() => deleteNotice("order", item)}>Eliminar</button></article>)}{requests.filter((item) => item.reply && !item.replyHidden).map((item) => <article className="panel" key={item._id}><strong>{item.provider?.nombreNegocio || "Proveedor"} · {item.dish?.name || "Platillo"}</strong><p>Tu comentario: {item.message}</p><p>Respuesta: {item.reply}</p>{!item.replyRead && <button className="btn" type="button" onClick={() => readReply(item._id)}>Marcar como leída</button>} <button className="btn" type="button" disabled={!!deletingNotice} onClick={() => deleteNotice("request", item)}>Eliminar</button></article>)}</section></main>,
    politicas: <Policies go={go} />,
    acceso: <Auth />,
  };

  return (
    <div id="vista-bocado" className={providerAccount ? "vista-cuenta-proveedor" : undefined}>
      <DemoNote />
      <Header page={page} go={go} cartCount={cart?.items.reduce((sum, item) => sum + item.quantity, 0) || 0} loggedIn={loggedIn} providerAccount={providerAccount} notificationCount={requests.filter((item) => item.reply && !item.replyRead && !item.replyHidden).length + orderNotices.length + contactNotices.filter((item) => !item.replyRead && !item.replyHidden).length} />
      {imageCacheMessage && <p className="catalog-offline" role="status">{imageCacheMessage}</p>}
      {cachedAt && <p className="catalog-offline" role="status">Mostrando la última información guardada: {new Date(cachedAt).toLocaleString("es-MX")}.</p>}

      {["inicio", "menu", "proveedores", "perfil-proveedor", "detalle"].includes(page) && !(page === "inicio" && providerAccount) && loading ? (
        <main className="page-wrap menu-page"><section className="panel"><p>Cargando menús...</p></section></main>
      ) : ["inicio", "menu", "proveedores", "perfil-proveedor", "detalle"].includes(page) && !(page === "inicio" && providerAccount) && error ? (
        <main className="page-wrap menu-page"><section className="panel"><p role="alert">{error}</p><button className="btn" onClick={loadCatalog}>Reintentar</button></section></main>
      ) : (pages[page] ?? pages.inicio)}
      <Footer go={go} providerAccount={providerAccount} />
    </div>
  );
}
