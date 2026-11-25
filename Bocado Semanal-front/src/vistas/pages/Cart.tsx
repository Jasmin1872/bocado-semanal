import { useEffect, useRef, useState } from "react";
import { api } from "../../api";
import { cancelPendingMessage, queueMessage } from "../../offline/pendingMessages";
import { readSessionUser } from "../../rememberAccount";
import { useNavigate } from "react-router-dom";
import { formatPrice } from "../data/catalog";
import CatalogImage from "../components/CatalogImage";
import defaultDishImage from "../../assets/provider-next-menu-icon.png";
import { estimateCart } from "../data/cart";
import type { CartData } from "../data/cart";

type Props = { go: (page: string) => void; cart: CartData | null; updateCart: (cart: CartData | null) => void };
type Method = "demo_card" | "demo_paypal";
type Attempt = { checkoutId: string; customerId: string; method: Method; orders: unknown[] };
type Receipt = { checkoutId: string; reference: string; method: string; status: string; total: number; createdAt: string; orders: string[] };
type Quote = { total: number; groups: { provider: string; total: number }[] };

export default function Cart({ go, cart, updateCart }: Props) {
  const nav = useNavigate();
  const [authState, setAuthState] = useState<"checking" | "guest" | "cliente" | "proveedor" | "offline">("checking");
  const [showAccess, setShowAccess] = useState(false);
  const accessButtonRef = useRef<HTMLButtonElement>(null);
  const accessDialogRef = useRef<HTMLElement>(null);
  const finishButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    function expired() { if (active) { setAuthState("guest"); setError("Tu sesión terminó. Inicia sesión para continuar."); } }
    window.addEventListener("bocado-sesion-caducada", expired);
    if (!sessionStorage.getItem("token")) setAuthState("guest");
    else api.get("/auth/profile").then(({ data }) => {
      if (active) setAuthState(data.user?.role === "cliente" ? "cliente" : "proveedor");
    }).catch((err) => {
      if (!active) return;
      if (err?.response?.status === 401 || err?.response?.status === 403) { setAuthState("guest"); return; }
      const saved = readSessionUser();
      setAuthState(saved?.role === "cliente" ? "cliente" : saved?.role === "proveedor" ? "proveedor" : "offline");
    });
    return () => { active = false; window.removeEventListener("bocado-sesion-caducada", expired); };
  }, []);

  useEffect(() => {
    if (!showAccess) return;
    accessButtonRef.current?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") { setShowAccess(false); finishButtonRef.current?.focus(); }
      if (event.key === "Tab") {
        const buttons = accessDialogRef.current?.querySelectorAll<HTMLButtonElement>("button");
        if (!buttons?.length) return;
        if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons[buttons.length - 1].focus(); }
        else if (!event.shiftKey && document.activeElement === buttons[buttons.length - 1]) { event.preventDefault(); buttons[0].focus(); }
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showAccess]);
  const [attempt, setAttempt] = useState<Attempt | null>(() => { try { return JSON.parse(sessionStorage.getItem("bocado-checkout-attempt") || "null"); } catch { return null; } });
  const [receipt, setReceipt] = useState<Receipt | null>(() => { if (cart) return null; try { return JSON.parse(sessionStorage.getItem("bocado-checkout-receipt") || "null"); } catch { return null; } });
  const [method, setMethod] = useState<Method>(attempt?.method === "demo_paypal" ? "demo_paypal" : "demo_card");
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [email, setEmail] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState("");
  const processing = useRef(false);
  useEffect(() => {
    function pendingError(event: Event) { setError(`Comentario pendiente: ${(event as CustomEvent).detail || "no fue posible enviarlo"}`); }
    window.addEventListener("bocado-mensajes-pendientes-error", pendingError);
    return () => window.removeEventListener("bocado-mensajes-pendientes-error", pendingError);
  }, []);
  const latestCart = useRef(cart);
  latestCart.current = cart;

  useEffect(() => {
    const originalIds = new Set((latestCart.current?.items || []).map((item) => item.requestId).filter(Boolean));
    if (!originalIds.size || !sessionStorage.getItem("token") || attempt) return;
    let active = true;
    api.get("/requests").then(({ data }) => {
      const current = latestCart.current;
      if (!active || !current) return;
      const validIds = new Set(data.items.map((item: { _id: string }) => item._id));
      if (!current.items.some((item) => item.requestId && originalIds.has(item.requestId) && !validIds.has(item.requestId))) return;
      updateCart({ ...current, items: current.items.map((item) => item.requestId && originalIds.has(item.requestId) && !validIds.has(item.requestId) ? { ...item, requestId: undefined } : item) });
      setError("Una petición ya no está disponible. Puedes volver a enviar el comentario.");
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  function groupsFor(current: CartData) {
    return [...new Set(current.items.map((item) => item.providerId))].map((provider) => ({ provider, items: current.items.filter((item) => item.providerId === provider).map((item) => ({ dish: item.dish.id, quantity: item.quantity, expectedPrice: item.dish.price, comment: item.comment || "", requestId: item.requestId })), menuBundles: (current.menuBundles || []).filter((menu) => menu.providerId === provider).map((menu) => ({ menu: menu.menuId, quantity: menu.quantity, expectedPrice: menu.price })) }));
  }
  function clearCredentials() { setNumber(""); setExpiry(""); setCvv(""); setEmail(""); }
  function selectMethod(next: Method) { if (attempt || saving) return; clearCredentials(); setMethod(next); setError(""); }

  useEffect(() => {
    let active = true;
    async function loadQuote() {
      if (!cart || authState !== "cliente") { setQuote(null); return; }
      if (!navigator.onLine) { setQuote(null); setQuoteError("Necesitas conexión para consultar el total."); return; }
      setQuoting(true); setQuoteError("");
      try { const { data } = await api.post("/checkout/quote", { orders: groupsFor(cart) }); if (active) setQuote(data); }
      catch (err: any) { if (active) { setQuote(null); setQuoteError(err?.response?.data?.message || "No fue posible consultar el total."); } }
      finally { if (active) setQuoting(false); }
    }
    void loadQuote();
    window.addEventListener("online", loadQuote); window.addEventListener("offline", loadQuote);
    return () => { active = false; window.removeEventListener("online", loadQuote); window.removeEventListener("offline", loadQuote); };
  }, [cart, authState]);

  async function removeItems(ids: string[]) {
    if (!cart || attempt || saving || sending) return;
    let remaining = cart.items;
    setSaving(true); setError("");
    try {
      for (const id of ids) {
        const item = remaining.find((entry) => entry.dish.id === id);
        if (!item) continue;
        if (item.pendingMessageId) cancelPendingMessage(item.pendingMessageId);
        if (item.requestId) await api.delete(`/requests/${item.requestId}`);
        remaining = remaining.filter((entry) => entry.dish.id !== id);
        updateCart(remaining.length ? { ...cart, items: remaining } : null);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || "No fue posible quitar el platillo y su comentario. Inténtalo de nuevo.");
    } finally { setSaving(false); }
  }

  function changeQuantity(id: string, quantity: number) {
    if (!cart || attempt || saving) return;
    const items = cart.items.map((item) => item.dish.id === id ? { ...item, quantity } : item).filter((item) => item.quantity > 0);
    updateCart(items.length ? { ...cart, items } : null);
  }
  function changeComment(id: string, comment: string) {
    if (!cart || attempt || saving) return;
    updateCart({ ...cart, items: cart.items.map((item) => item.dish.id === id ? { ...item, comment } : item) });
  }
  async function sendComment(id: string) {
    if (!cart || sending || attempt || saving) return;
    if (!sessionStorage.getItem("token")) { setError("Inicia sesión para enviar tu comentario."); return; }
    const item = cart.items.find((entry) => entry.dish.id === id);
    if (!item?.comment?.trim()) { setError("Escribe un comentario antes de enviarlo."); return; }
    if (!navigator.onLine) {
      try {
        const pendingMessageId = queueMessage({ kind: "request", dishId: id, message: item.comment.trim() });
        updateCart({ ...cart, items: cart.items.map((entry) => entry.dish.id === id ? { ...entry, comment: item.comment!.trim(), pendingMessageId } : entry) });
        setError("Comentario guardado; se enviará cuando vuelva la conexión.");
      } catch { setError("No fue posible guardar el comentario en este dispositivo."); }
      return;
    }
    setSending(id); setError("");
    const clientId = `mensaje-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    try { const { data } = await api.post("/requests", { dishId: id, message: item.comment.trim(), clientId }); updateCart({ ...cart, items: cart.items.map((entry) => entry.dish.id === id ? { ...entry, comment: item.comment!.trim(), requestId: data.item._id } : entry) }); }
    catch (err: any) {
      if (!err?.response) {
        try {
          const pendingMessageId = queueMessage({ kind: "request", dishId: id, message: item.comment.trim() }, clientId);
          updateCart({ ...cart, items: cart.items.map((entry) => entry.dish.id === id ? { ...entry, comment: item.comment!.trim(), pendingMessageId } : entry) });
          setError("Comentario guardado; se enviará cuando vuelva la conexión.");
        } catch { setError("No fue posible guardar el comentario en este dispositivo."); }
      } else setError(err?.response?.data?.message || "No fue posible enviar el comentario.");
    }
    finally { setSending(""); }
  }

  function acceptResult(data: Receipt, current: Attempt) {
    if (data.checkoutId !== current.checkoutId || !["approved", "rejected", "pending"].includes(data.status) || !data.reference || !Number.isFinite(data.total) || !data.createdAt || (data.status === "approved" && (!Array.isArray(data.orders) || data.orders.length !== current.orders.length))) throw new Error("Resultado inválido");
    setReceipt(data); sessionStorage.setItem("bocado-checkout-receipt", JSON.stringify(data));
    sessionStorage.removeItem("bocado-checkout-attempt"); setAttempt(null);
    if (data.status === "approved") {
      if (cart && JSON.stringify(groupsFor(cart)) === JSON.stringify(current.orders)) updateCart(null);
      else if (cart) setError("El pedido fue confirmado, pero el carrito cambió. Revisa su contenido.");
    }
  }

  async function checkout(e: React.FormEvent) {
    e.preventDefault();
    if (processing.current || saving || sending) return;
    if (!navigator.onLine) { setError("Necesitas conexión para continuar."); return; }
    if (authState !== "cliente") { setError("Inicia sesión con una cuenta de cliente para continuar."); return; }
    if (!attempt && (!cart || !cart.items.length)) { setError("Tu carrito está vacío."); return; }
    if (!attempt && cart?.items.some((item) => item.pendingMessageId)) { setError("Espera a que se envíen los comentarios pendientes antes de continuar."); return; }
    if (!attempt && cart?.items.some((item) => item.comment?.trim() && !item.requestId)) { setError("Envía tus comentarios al proveedor antes de continuar."); return; }
    processing.current = true; setSaving(true); setError("");
    try {
      const profile = await api.get("/auth/profile");
      const customerId = profile.data.user?.id || profile.data.user?._id;
      if (!customerId) throw new Error("No fue posible verificar tu cuenta.");
      if (profile.data.user?.role !== "cliente") { setAuthState("proveedor"); setError("Para finalizar la compra inicia sesión con una cuenta de cliente."); return; }
      if (attempt && attempt.customerId !== customerId) { setError("Inicia sesión con la cuenta que inició este pedido para recuperar el resultado."); return; }
      if (attempt) {
        try { const { data } = await api.get(`/checkout/result/${attempt.checkoutId}`); acceptResult(data, attempt); return; }
        catch (err: any) { if (err?.response?.status !== 404) throw err; }
      }
      if (!attempt && cart?.items.some((item) => item.requestId)) {
        const { data } = await api.get("/requests");
        const validIds = new Set(data.items.map((item: { _id: string }) => item._id));
        if (cart.items.some((item) => item.requestId && !validIds.has(item.requestId))) {
          updateCart({ ...cart, items: cart.items.map((item) => item.requestId && !validIds.has(item.requestId) ? { ...item, requestId: undefined } : item) });
          setError("Una petición ya no está disponible. Puedes volver a enviar el comentario antes de continuar.");
          return;
        }
      }
      const selectedMethod = attempt?.method || method;
      if (selectedMethod === "demo_card" && (!number || !expiry || !cvv)) { setError("Ingresa únicamente los datos ficticios de prueba para continuar."); return; }
      if (selectedMethod === "demo_paypal" && !email.trim()) { setError("Ingresa un correo ficticio de prueba para continuar."); return; }
      if (!attempt && (!quote || quoting)) { setError("Espera a que se compruebe el total del carrito."); return; }
      const checkoutId = typeof crypto.randomUUID === "function" ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (value) => value.toString(16).padStart(2, "0")).join("");
      const current = attempt || { checkoutId, customerId, method: selectedMethod, orders: groupsFor(cart!) };
      if (!attempt) { sessionStorage.setItem("bocado-checkout-attempt", JSON.stringify(current)); setAttempt(current); sessionStorage.removeItem("bocado-checkout-receipt"); setReceipt(null); }
      const credentials = selectedMethod === "demo_card" ? { number: number.replace(/\s/g, ""), expiry, cvv } : { email: email.trim() };
      const { data } = await api.post("/checkout/simulate", { checkoutId: current.checkoutId, method: current.method, orders: current.orders, credentials });
      acceptResult(data, current);
    } catch (err: any) {
      if (err?.response && [400, 409].includes(err.response.status)) { sessionStorage.removeItem("bocado-checkout-attempt"); setAttempt(null); }
      setError(err?.response?.data?.message || "No se pudo confirmar el resultado. Recupera este intento antes de continuar.");
    } finally { clearCredentials(); processing.current = false; setSaving(false); }
  }

  return <main className="page-wrap menu-page cart-page"><section className="panel cart-panel"><div className="cart-heading"><div><p>TU PEDIDO</p><h1>Mi carrito</h1></div>{cart && <span>{cart.items.length} {cart.items.length === 1 ? "platillo" : "platillos"}</span>}</div>
    
    {authState === "cliente" && receipt && <section className="panel checkout-receipt" role="status"><h2>{receipt.status === "approved" ? "Pago aprobado" : receipt.status === "rejected" ? "Pago rechazado" : "Pago pendiente"}</h2><p>Referencia: {receipt.reference}</p><p>Fecha: {new Date(receipt.createdAt).toLocaleString("es-MX")}</p><p>Método: {receipt.method === "demo_card" ? "Pago con tarjeta" : receipt.method === "demo_paypal" ? "Pago con PayPal" : "Transferencia"}</p><p>Total: {formatPrice(receipt.total)}</p>{receipt.status === "approved" ? <button className="btn primary" type="button" onClick={() => go("pedidos")}>Mis pedidos</button> : <p>No se creó un pedido. Tu carrito se conserva para que puedas intentarlo de nuevo.</p>}</section>}
    {!cart && <p>Tu carrito está vacío.</p>}
    {(cart || attempt) && <section className="checkout-card"><header><strong>Bocado Semanal</strong><span>FINALIZAR COMPRA</span></header><div className="checkout-body"><h2>Resumen de tu pedido</h2>{cart && cart.items.map((item) => <article className="checkout-dish" key={item.dish.id}>
        <div className="checkout-dish-product">
          {item.dish.hasPhoto ? <CatalogImage kind="dishes" id={item.dish.id} version={item.dish.photoVersion} alt={item.dish.name} /> : <img className="default-dish-image" src={defaultDishImage} alt="Sin foto del platillo" />}
          <div><strong>{item.providerName}</strong><h3>{item.dish.name}</h3><p>{item.dish.description}</p><b>{formatPrice(item.dish.price)}</b></div>
        </div>
        <div className="checkout-quantity"><span>Cantidad</span><div className="checkout-quantity-buttons"><button type="button" aria-label={`Reducir cantidad de ${item.dish.name}`} disabled={!!attempt || saving || !!sending || item.quantity <= 1} onClick={() => changeQuantity(item.dish.id, item.quantity - 1)}>−</button><span>{item.quantity}</span><button type="button" aria-label={`Aumentar cantidad de ${item.dish.name}`} disabled={!!attempt || saving || !!sending || item.quantity >= 99} onClick={() => changeQuantity(item.dish.id, item.quantity + 1)}>+</button></div></div>
        <div className="checkout-comment-area"><label className="checkout-comment">Indicaciones para el proveedor (opcional)<textarea value={item.comment || ""} maxLength={1000} placeholder="Por ejemplo: sin cebolla" disabled={!!item.requestId || !!item.pendingMessageId || !!attempt || saving} onChange={(e) => changeComment(item.dish.id, e.target.value)} /></label>
          {item.comment?.trim() && !item.requestId && !item.pendingMessageId && <p>Envía el comentario antes de confirmar el pedido.</p>}
          {item.pendingMessageId ? <div><p>Comentario pendiente de envío al recuperar la conexión.</p><button className="btn" type="button" onClick={() => { cancelPendingMessage(item.pendingMessageId!); updateCart({ ...cart, items: cart.items.map((entry) => entry.dish.id === item.dish.id ? { ...entry, pendingMessageId: undefined } : entry) }); }}>Cancelar envío pendiente</button></div> : item.requestId ? <p>Comentario enviado. Puedes pagar sin esperar la respuesta.</p> : <button className="btn" type="button" disabled={!!sending || !!attempt || saving || !item.comment?.trim()} onClick={() => sendComment(item.dish.id)}>{sending === item.dish.id ? "Enviando..." : "Enviar comentario"}</button>}
        </div>
        <div className="checkout-subtotal"><span>Subtotal</span><strong>{formatPrice(item.dish.price * item.quantity)}</strong><button className="btn" type="button" disabled={!!attempt || saving || !!sending} onClick={() => void removeItems([item.dish.id])}>Quitar</button></div>
      </article>)}{cart?.menuBundles?.map((menu) => <p key={menu.menuId}>Menú completo: {menu.week} × {menu.quantity} · {formatPrice(menu.price * menu.quantity)}. Si quitas uno de sus platillos, se aplicarán los precios individuales.</p>)}{quote?.groups.map((group) => <div className="checkout-line" key={group.provider}><span>{cart?.items.find((item) => item.providerId === group.provider)?.providerName}</span><span>{formatPrice(group.total)}</span></div>)}<div className="checkout-total"><strong>{authState === "cliente" ? "Total confirmado por el servidor" : "Total estimado"}</strong><strong>{quote ? formatPrice(quote.total) : cart ? formatPrice(estimateCart(cart)) : "—"}</strong></div>{quoting && <p>Consultando el total...</p>}{quoteError && <p role="alert">{quoteError}</p>}
      {authState === "cliente" && <form onSubmit={checkout} autoComplete="off"><h2>Selecciona tu método de pago</h2><div className="checkout-methods"><button type="button" className={method === "demo_card" ? "selected" : ""} aria-pressed={method === "demo_card"} disabled={!!attempt || saving} onClick={() => selectMethod("demo_card")}>Pago con tarjeta</button><button type="button" className={method === "demo_paypal" ? "selected" : ""} aria-pressed={method === "demo_paypal"} disabled={!!attempt || saving} onClick={() => selectMethod("demo_paypal")}>Pago con PayPal</button></div><p>Usa únicamente datos ficticios; no se realizan cobros reales.</p><div className="checkout-fields">{method === "demo_card" ? <><label>Número de tarjeta<input type="text" inputMode="numeric" maxLength={19} value={number} placeholder="0000 0000 0000 0000" autoComplete="off" onChange={(e) => setNumber(e.target.value.replace(/[^\d\s]/g, "").slice(0, 19))} /></label><div className="checkout-card-fields"><label>Vencimiento<input type="text" inputMode="numeric" maxLength={5} value={expiry} placeholder="MM/AA" autoComplete="off" onChange={(e) => { const digits = e.target.value.replace(/\D/g, "").slice(0, 4); setExpiry(digits.length >= 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits); }} onKeyDown={(e) => { if (e.key === "Backspace" && expiry.endsWith("/") && e.currentTarget.selectionStart === expiry.length && e.currentTarget.selectionEnd === expiry.length) { e.preventDefault(); setExpiry(expiry.slice(0, 1)); } }} /></label><label>CVV<input type="text" inputMode="numeric" maxLength={3} value={cvv} placeholder="123" autoComplete="off" onChange={(e) => setCvv(e.target.value.replace(/\D/g, ""))} /></label></div></> : <label>Correo ficticio de prueba<input type="email" value={email} placeholder="correo de prueba" autoComplete="off" onChange={(e) => setEmail(e.target.value)} /></label>}</div>{attempt && <p>Hay un intento sin confirmar. Se consultará el resultado; si aún no existe, ingresa de nuevo los datos ficticios.</p>}{error && <p role="alert">{error}</p>}<button className="checkout-submit" disabled={saving || !!sending || (!attempt && (!quote || quoting))}>{saving ? "Procesando..." : attempt ? "Recuperar resultado" : quote ? `Confirmar pedido ${formatPrice(quote.total)}` : "Confirmar pedido"}</button></form>}
      {authState === "checking" && <p>Comprobando sesión...</p>}
      {authState === "offline" && <p role="alert">No fue posible comprobar tu sesión. Revisa tu conexión y vuelve a intentarlo. <button className="btn" type="button" onClick={() => window.location.reload()}>Reintentar</button></p>}
      {authState === "guest" && <button ref={finishButtonRef} className="checkout-submit" type="button" onClick={() => setShowAccess(true)}>Finalizar compra</button>}
      {authState === "proveedor" && <p role="alert">Para finalizar la compra inicia sesión con una cuenta de cliente. <button className="btn" type="button" onClick={() => nav("/login", { state: { role: "cliente", returnTo: "/vista-principal/carrito" } })}>Iniciar sesión</button></p>}
      {authState !== "cliente" && error && <p role="alert">{error}</p>}
      </div></section>}
    {showAccess && <div className="checkout-access-overlay" onClick={() => setShowAccess(false)}>
      <section ref={accessDialogRef} className="checkout-access" role="dialog" aria-modal="true" aria-labelledby="checkout-access-title" aria-describedby="checkout-access-description" onClick={(event) => event.stopPropagation()}>
        <div className="checkout-access-icon" aria-hidden="true"><svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M5 8h14l1 12H4L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg></div>
        <h2 id="checkout-access-title">¡Tu pedido está casi listo!</h2>
        <p id="checkout-access-description">Para continuar con tu compra, inicia sesión o crea una cuenta. Conservaremos los platillos que elegiste.</p>
        <p className="checkout-access-count">{cart?.items.reduce((total, item) => total + item.quantity, 0) || 0} platillos en tu carrito</p>
        <button ref={accessButtonRef} className="checkout-submit" type="button" onClick={() => nav("/login", { state: { role: "cliente", returnTo: "/vista-principal/carrito" } })}>Iniciar sesión</button>
        <button className="checkout-access-secondary" type="button" onClick={() => nav("/register", { state: { role: "cliente", returnTo: "/vista-principal/carrito" } })}>Crear cuenta</button>
        <button className="checkout-access-exit" type="button" onClick={() => { setShowAccess(false); go("menu"); }}>Seguir explorando</button>
      </section>
    </div>}
    {error && !cart && !attempt && <p role="alert">{error}</p>}
    <div className="cart-actions">{cart && <button className="btn cart-clear-button" disabled={!!attempt || saving || !!sending} onClick={() => void removeItems(cart.items.map((item) => item.dish.id))}>Vaciar carrito</button>}<button className="btn cart-explore-button" disabled={!!attempt || saving} onClick={() => go("menu")}>Seguir explorando</button></div>
  </section></main>;
}