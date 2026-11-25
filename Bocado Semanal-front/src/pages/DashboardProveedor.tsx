import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, setAuth } from "../api";
import NotificationControl, { useProviderNotifications } from "../NotificationControl";
import NotificationBell from "../NotificationBell";
import { readSessionUser } from "../rememberAccount";
import { queueMessage, setupMessageSync } from "../offline/pendingMessages";
import { localId, readDrafts, removeDraft, saveDraft } from "../offline/providerDrafts";
import logo from "../assets/logo.png";
import providerDishesIcon from "../assets/provider-dishes-icon.png";
import providerNextMenuIcon from "../assets/provider-next-menu-icon.png";

type DashboardProveedorProps = { preview?: boolean };
type Dish = { _id: string; name: string; description: string; ingredients?: string; price: number; available: boolean; photo?: string; usedInMenu?: boolean };
type Menu = { _id: string; week: string; startDate?: string; endDate?: string; price?: number; status?: "borrador" | "publicado"; dishes: Dish[]; updatedAt?: string; offline?: boolean; clientId?: string; sourceId?: string; baseUpdatedAt?: string };
type Order = { menuBundles?: { _id: string; week: string; price: number; quantity: number }[]; _id: string; paymentStatus?: string; status: string; customer: { name: string } | null; items: { _id: string; dish: { name: string } | null; name?: string; quantity: number; comment?: string; reply?: string }[] };
type CustomerRequest = { _id: string; customer: { name: string } | null; dish: { name: string } | null; message: string; reply?: string; order?: string | null };
type Profile = {
  nombreNegocio: string; descripcionNegocio: string; curp: string;
  domicilio: { calle: string; numeroExterior: string; numeroInterior: string; colonia: string; codigoPostal: string; ciudad: string; estado: string };
};

function DishPhoto({ dish }: { dish: Dish }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setError(false);
    if (!dish.photo) { setUrl(""); return; }
    let active = true;
    let objectUrl = "";
    api.get(`/provider/dishes/${dish._id}/photo`, { responseType: "blob" }).then(({ data }) => {
      if (active) { objectUrl = URL.createObjectURL(data); setUrl(objectUrl); }
    }).catch(() => { if (active) { setUrl(""); setError(true); } });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [dish._id, dish.photo, attempt]);
  if (error) return <span className="provider-dish-no-photo">No se pudo cargar la imagen. <button className="btn" type="button" onClick={() => setAttempt(attempt + 1)}>Reintentar</button></span>;
  return url ? <img className="provider-dish-photo" src={url} alt={dish.name} /> : <span className="provider-dish-no-photo">{dish.photo ? "Cargando imagen..." : "Sin imagen"}</span>;
}

function ProviderFeatureIcon({ type }: { type: "orders" | "dishes" }) {
  return type === "orders" ? (
    <svg className="provider-feature-icon" viewBox="0 0 180 180" aria-hidden="true">
      <circle cx="90" cy="90" r="78" fill="#e7f0e8" />
      <rect x="48" y="34" width="84" height="116" rx="10" fill="#f8f8ef" stroke="#163832" strokeWidth="7" />
      <rect x="68" y="23" width="44" height="23" rx="11" fill="#f8f8ef" stroke="#163832" strokeWidth="7" />
      {[67, 94, 121].map((y) => <g key={y}><circle cx="66" cy={y} r="10" fill="#57c59f" /><path d={`M61 ${y}l4 4 7-9`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /><path d={`M86 ${y}h29`} stroke="#163832" strokeWidth="7" strokeLinecap="round" /></g>)}
    </svg>
  ) : <img className="provider-feature-icon" src={providerDishesIcon} alt="" />;
}

export default function DashboardProveedor({ preview = false }: DashboardProveedorProps) {
  const nav = useNavigate();
  const [online, setOnline] = useState(navigator.onLine);
  const location = useLocation();
  const [section, setSection] = useState<"menu" | "my-menus" | "orders" | "bank" | "profile" | "notifications" | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [menus, setMenus] = useState<Menu[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderPage, setOrderPage] = useState(1);
  const [orderGroup, setOrderGroup] = useState<"active" | "history">("active");
  const [orderRefresh, setOrderRefresh] = useState(0);
  const [orderPages, setOrderPages] = useState(1);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [requests, setRequests] = useState<CustomerRequest[]>([]);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [ingredients, setIngredients] = useState("");
  const [dishPhoto, setDishPhoto] = useState<File | null>(null);
  const dishPhotoRef = useRef<HTMLInputElement>(null);
  const [price, setPrice] = useState("");
  const [available, setAvailable] = useState(true);
  const [dishId, setDishId] = useState("");
  const [week, setWeek] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [menuPrice, setMenuPrice] = useState("");
  const [menuId, setMenuId] = useState("");
  const [menuStep, setMenuStep] = useState(1);
  const [publishedMenu, setPublishedMenu] = useState<Menu | null>(null);
  const [bankComplete, setBankComplete] = useState(false);
  const [editingMenu, setEditingMenu] = useState<Menu | null>(null);
  const [editingMenuPrice, setEditingMenuPrice] = useState("");
  const [myDish, setMyDish] = useState<Dish | null>(null);
  const [myDishPrice, setMyDishPrice] = useState("");
  const [myDishPhoto, setMyDishPhoto] = useState<File | null>(null);
  const myDishPhotoRef = useRef<HTMLInputElement>(null);
  const [reuseSource, setReuseSource] = useState<Menu | null>(null);
  const [reuseWeek, setReuseWeek] = useState("");
  const [reuseStart, setReuseStart] = useState("");
  const [reuseEnd, setReuseEnd] = useState("");
  const [reusePrice, setReusePrice] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankHolder, setBankHolder] = useState("");
  const [bankAccount, setBankAccount] = useState("");
  const [bankClabe, setBankClabe] = useState("");
  const [bankCurp, setBankCurp] = useState("");
  const [bankStatement, setBankStatement] = useState<File | null>(null);
  const [profileLogo, setProfileLogo] = useState<File | null>(null);
  const [logoUrl, setLogoUrl] = useState("");
  function cacheKey() { const user = readSessionUser(); return user ? `bocado-proveedor-cache-${user.id}` : ""; }
  function saveProviderCache(dishItems: Dish[], menuItems: Menu[], complete: boolean) {
    const key = cacheKey();
    if (key) sessionStorage.setItem(key, JSON.stringify({ dishes: dishItems, menus: menuItems.filter((item) => !item.offline), bankComplete: complete }));
  }
  function mergeLocalDrafts(menuItems: Menu[]) {
    const drafts = readDrafts();
    return [...drafts, ...menuItems.filter((menu) => !drafts.some((draft) => draft.sourceId === menu._id))];
  }

  const detailsRef = useRef<HTMLElement>(null);
  const myMenuFormRef = useRef<HTMLFormElement>(null);
  const reuseFormRef = useRef<HTMLFormElement>(null);
  const savedDishIds = new Set(menus.flatMap((menu) => menu.dishes.filter(Boolean).map((dish) => dish._id)));
  const workingDishes = dishes.filter((dish) => !dish.usedInMenu && !savedDishIds.has(dish._id));
  const currentMenuDishes = menuId ? menus.find((menu) => menu._id === menuId)?.dishes.filter(Boolean) || [] : workingDishes;

  function logout() {
    sessionStorage.removeItem("token");
    setAuth(null);
    nav("/");
  }

  useEffect(() => {
    return () => { if (logoUrl) URL.revokeObjectURL(logoUrl); };
  }, [logoUrl]);

  useEffect(() => {
    if (section && !loading) detailsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [section, loading]);

  useEffect(() => {
    if (section === "my-menus" && editingMenu) myMenuFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [section, editingMenu?._id]);

  useEffect(() => {
    if (section === "my-menus" && reuseSource) reuseFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [section, reuseSource?._id]);

  useEffect(() => {
    if (preview) return;
    const cleanup = setupMessageSync();
    function connectionChanged() { setOnline(navigator.onLine); }
    function messagesUpdated() { setOrderRefresh((value) => value + 1); }
    function pendingError(event: Event) { setError(`Respuesta pendiente: ${(event as CustomEvent).detail || "no fue posible enviarla"}`); }
    window.addEventListener("online", connectionChanged);
    window.addEventListener("offline", connectionChanged);
    window.addEventListener("bocado-mensajes-actualizados", messagesUpdated);
    window.addEventListener("bocado-mensajes-pendientes-error", pendingError);
    return () => { cleanup(); window.removeEventListener("online", connectionChanged); window.removeEventListener("offline", connectionChanged); window.removeEventListener("bocado-mensajes-actualizados", messagesUpdated); window.removeEventListener("bocado-mensajes-pendientes-error", pendingError); };
  }, [preview]);

  useEffect(() => {
    if (preview || !online) return;
    Promise.all([api.get("/provider/bank-status"), api.get("/provider/dishes"), api.get("/provider/menus")])
      .then(([bank, dishesResponse, menusResponse]) => saveProviderCache(dishesResponse.data.items, menusResponse.data.items, bank.data.complete))
      .catch(() => {});
  }, [preview, online]);

  useEffect(() => {
    if (preview || !online || !loaded || (section !== "menu" && section !== "my-menus") || menus.some((menu) => menu.offline)) return;
    saveProviderCache(dishes.filter((dish) => !dish._id.startsWith("local-")), menus, bankComplete);
  }, [preview, online, loaded, section, dishes, menus, bankComplete]);

  useEffect(() => {
    if (section !== "orders" || preview) return;
    let active = true;
    setOrdersLoading(true);
    async function loadOrders() {
      try {
        const [ordersResponse, requestsResponse] = await Promise.all([
          api.get("/provider/orders", { params: { page: orderPage, group: orderGroup } }),
          api.get("/provider/requests")
        ]);
        if (!active) return;
        setOrders(ordersResponse.data.items);
        setOrderPages(ordersResponse.data.pages);
        if (ordersResponse.data.page !== orderPage) setOrderPage(ordersResponse.data.page);
        setRequests(requestsResponse.data.items);
        const owner = readSessionUser()?.id; if (owner) sessionStorage.setItem(`bocado-pedidos-${owner}-${orderGroup}-${orderPage}`, JSON.stringify({ orders: ordersResponse.data.items, pages: ordersResponse.data.pages, requests: requestsResponse.data.items }));
        setReplies((current) => {
          const next = { ...current };
          ordersResponse.data.items.forEach((order: Order) => order.items.forEach((item) => { if (next[item._id] === undefined) next[item._id] = item.reply || ""; }));
          requestsResponse.data.items.forEach((item: CustomerRequest) => { if (next[item._id] === undefined) next[item._id] = item.reply || ""; });
          return next;
        });
        setError("");
      } catch {
        if (active) {
          const owner = readSessionUser()?.id;
          try {
            const saved = owner && JSON.parse(sessionStorage.getItem(`bocado-pedidos-${owner}-${orderGroup}-${orderPage}`) || "null");
            if (saved) { setOrders(saved.orders); setOrderPages(saved.pages); setRequests(saved.requests); setMessage("Sin conexión: mostrando los últimos pedidos guardados en esta sesión."); }
            else setError("No hay pedidos guardados en esta sesión. Conéctate para consultarlos.");
          } catch { setError("No fue posible consultar los pedidos."); }
        }
      } finally {
        if (active) setOrdersLoading(false);
      }
    }
    void loadOrders();
    const timer = window.setInterval(loadOrders, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [section, preview, orderPage, orderGroup, orderRefresh]);
  const { notices, noticeError, markNoticeRead } = useProviderNotifications(!preview);

  useEffect(() => {
    if (!preview && new URLSearchParams(location.search).get("seccion") === "notificaciones") {
      setSection("notifications");
      nav("/proveedor", { replace: true });
    }
  }, [location.search, nav, preview]);

  function errorMessage(err: any) {
    return err?.response?.data?.message || err?.message || "No fue posible conectar con el servidor.";
  }

  async function openSection(next: "menu" | "my-menus" | "orders" | "bank" | "profile") {
    if (section === "my-menus" && next !== section && !confirmDishChanges()) return;
    if (section === "my-menus" && next !== section) { setEditingMenu(null); setMyDish(null); setMyDishPhoto(null); setReuseSource(null); }
    setSection(next);
    if (next === "menu") {
      setMenuStep(1);
      setPublishedMenu(null);
    }
    setError("");
    setMessage("");
    setLoading(true);
    setLoaded(false);
    try {
      if (!navigator.onLine && (next === "menu" || next === "my-menus")) {
        const key = cacheKey();
        const cached = key && JSON.parse(sessionStorage.getItem(key) || "null");
        if (!cached) throw new Error("Primero consulta tus menús con conexión para poder trabajar sin internet.");
        setBankComplete(cached.bankComplete); setDishes(cached.dishes); setMenus(mergeLocalDrafts(cached.menus));
        setMessage("Sin conexión: puedes preparar borradores guardados en este dispositivo.");
      } else if (next === "bank") {
        setLoaded(true);
      } else if (next === "profile") {
        const { data } = await api.get("/provider/profile");
        setProfile(data.profile);
        try {
          const logoResponse = await api.get("/provider/profile/logo", { responseType: "blob" });
          setLogoUrl(URL.createObjectURL(logoResponse.data));
        } catch (err: any) {
          if (err?.response?.status !== 404) throw err;
          setLogoUrl("");
        }
      } else if (next === "orders") {
        setOrderGroup("active");
        setOrderPage(1);
      } else {
        const status = await api.get("/provider/bank-status");
        setBankComplete(status.data.complete);
        const [dishResponse, menuResponse] = await Promise.all([
          api.get("/provider/dishes"), api.get("/provider/menus")
        ]);
        setDishes(dishResponse.data.items);
        setMenus(mergeLocalDrafts(menuResponse.data.items));
        saveProviderCache(dishResponse.data.items, menuResponse.data.items, status.data.complete);
      }
      setLoaded(true);
    } catch (err: any) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { data } = await api.put("/provider/profile", profile);
      setProfile(data.profile);
      setMessage("Perfil actualizado.");
    } catch (err: any) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function saveBankData(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!bankName.trim() || !bankHolder.trim() || !/^\d+$/.test(bankAccount) || !/^\d{18}$/.test(bankClabe) || !bankStatement) {
      setError("Completa los datos bancarios y adjunta tu estado de cuenta.");
      return;
    }
    if (!["application/pdf", "image/jpeg", "image/png"].includes(bankStatement.type) || bankStatement.size === 0 || bankStatement.size > 4 * 1024 * 1024) {
      setError("El estado de cuenta debe ser PDF, JPG o PNG y pesar hasta 4 MB.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    const form = new FormData();
    form.append("banco", bankName.trim());
    form.append("titular", bankHolder.trim());
    form.append("numeroCuenta", bankAccount);
    form.append("clabe", bankClabe);
    form.append("curp", bankCurp.trim());
    form.append("estadoCuenta", bankStatement);
    try {
      await api.post("/provider/bank-data", form);
      setBankComplete(true);
      setBankName(""); setBankHolder(""); setBankAccount(""); setBankClabe(""); setBankCurp(""); setBankStatement(null);
      (e.target as HTMLFormElement).reset();
      setMessage("Datos bancarios guardados.");
    } catch (err: any) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function saveLogo(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!profileLogo || !["image/jpeg", "image/png", "image/webp"].includes(profileLogo.type) || profileLogo.size === 0 || profileLogo.size > 4 * 1024 * 1024) {
      setError("El logotipo debe ser JPG, PNG o WEBP y pesar hasta 4 MB.");
      return;
    }
    const form = new FormData();
    form.append("logo", profileLogo);
    setSaving(true); setError(""); setMessage("");
    try {
      await api.post("/provider/profile/logo", form);
      setLogoUrl(URL.createObjectURL(profileLogo));
      setProfileLogo(null);
      (e.target as HTMLFormElement).reset();
      setMessage("Logotipo actualizado.");
    } catch (err: any) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function changeOrderStatus(id: string, status: string) {
    setError("");
    try {
      const { data } = await api.put(`/provider/orders/${id}/status`, { status });
      setOrders((current) => current.map((order) => order._id === id ? { ...order, status: data.status } : order).filter((order) => orderGroup === "history" ? ["listo", "entregado"].includes(order.status) : !["listo", "entregado"].includes(order.status)));
      setOrderRefresh((current) => current + 1);
      setMessage("Estado del pedido actualizado.");
    } catch (err: any) { setError(errorMessage(err)); }
  }

  async function sendReply(e: FormEvent<HTMLFormElement>, orderId: string, itemId: string) {
    e.preventDefault();
    const reply = replies[itemId]?.trim();
    if (!reply) { setError("Escribe una respuesta antes de enviarla."); return; }
    if (!navigator.onLine) {
      try { queueMessage({ kind: "order-reply", targetId: orderId, itemId, message: reply }); setMessage("Respuesta guardada; se enviará al recuperar la conexión."); }
      catch { setError("No fue posible guardar la respuesta en este dispositivo."); }
      return;
    }
    setSaving(true); setError(""); setMessage("");
    try {
      const { data } = await api.put(`/provider/orders/${orderId}/items/${itemId}/reply`, { reply });
      setOrders((current) => current.map((order) => order._id === orderId ? { ...order, items: order.items.map((item) => item._id === itemId ? { ...item, reply: data.reply } : item) } : order));
      setMessage("Respuesta guardada.");
    } catch (err: any) { if (!err?.response) { try { queueMessage({ kind: "order-reply", targetId: orderId, itemId, message: reply }); setMessage("Respuesta guardada; se enviará al recuperar la conexión."); } catch { setError("No fue posible guardar la respuesta en este dispositivo."); } } else setError(errorMessage(err)); }
    finally { setSaving(false); }
  }

  async function sendRequestReply(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const reply = replies[id]?.trim();
    if (!reply) { setError("Escribe una respuesta antes de enviarla."); return; }
    if (!navigator.onLine) {
      try { queueMessage({ kind: "request-reply", targetId: id, message: reply }); setMessage("Respuesta guardada; se enviará al recuperar la conexión."); }
      catch { setError("No fue posible guardar la respuesta en este dispositivo."); }
      return;
    }
    setSaving(true); setError(""); setMessage("");
    try {
      const { data } = await api.put(`/provider/requests/${id}/reply`, { reply });
      setRequests((current) => current.map((item) => item._id === id ? { ...item, reply: data.reply } : item));
      setMessage("Respuesta enviada al cliente.");
    } catch (err: any) { if (!err?.response) { try { queueMessage({ kind: "request-reply", targetId: id, message: reply }); setMessage("Respuesta guardada; se enviará al recuperar la conexión."); } catch { setError("No fue posible guardar la respuesta en este dispositivo."); } } else setError(errorMessage(err)); }
    finally { setSaving(false); }
  }

  function clearDish() {
    setDishId("");
    setName("");
    setDescription("");
    setIngredients("");
    setDishPhoto(null);
    if (dishPhotoRef.current) dishPhotoRef.current.value = "";
    setPrice("");
    setAvailable(true);
  }

  function editDish(dish: Dish) {
    const saved = currentMenuDishes.find((item) => item._id === dishId);
    if (saved && (name !== saved.name || description !== saved.description || ingredients !== (saved.ingredients || "") || price !== String(saved.price) || available !== saved.available || dishPhoto) && !window.confirm("Tienes cambios del platillo sin guardar. ¿Deseas descartarlos?")) return;
    setDishId(dish._id);
    setName(dish.name);
    setDescription(dish.description);
    setIngredients(dish.ingredients || "");
    setDishPhoto(null);
    if (dishPhotoRef.current) dishPhotoRef.current.value = "";
    setPrice(String(dish.price));
    setAvailable(dish.available);
    setError("");
    setMessage("");
  }

  async function saveDish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dishId && workingDishes.length >= 5) {
      setError("Ya tienes cinco platillos para el nuevo menú.");
      return;
    }
    if (!name.trim() || !ingredients.trim() || price === "" || !Number.isFinite(Number(price)) || Number(price) < 0) {
      setError("Ingresa un nombre, los ingredientes y un precio válido.");
      return;
    }
    if (dishPhoto && (!["image/jpeg", "image/png", "image/webp"].includes(dishPhoto.type) || dishPhoto.size === 0 || dishPhoto.size > 4 * 1024 * 1024)) {
      setError("La imagen debe ser JPG, PNG o WEBP y pesar hasta 4 MB.");
      return;
    }
    if (!navigator.onLine || menus.find((menu) => menu._id === menuId)?.offline) {
      if (!bankComplete) { setError("Necesitas tener los datos bancarios registrados antes de crear un menú."); return; }
      const dish: Dish = { _id: dishId || localId(), name: name.trim(), description: description.trim(), ingredients: ingredients.trim(), price: Number(price), available };
      if (menuId) setMenus((current) => current.map((menu) => menu._id === menuId ? { ...menu, dishes: dishId ? menu.dishes.map((item) => item._id === dishId ? { ...item, ...dish } : item) : [...menu.dishes, dish] } : menu));
      setDishes((current) => [dish, ...current.filter((item) => item._id !== dish._id)]);
      clearDish(); setMessage("Platillo preparado en este dispositivo. Guarda el menú como borrador."); return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      if (available) {
        const status = await api.get("/provider/bank-status");
        if (!status.data.complete) {
          setSection("bank");
          setLoaded(true);
          return;
        }
      }
      const body = { name: name.trim(), description: description.trim(), ingredients: ingredients.trim(), price: Number(price), available };
      const editingDraftDish = Boolean(menuId && dishId);
      const existing = editingDraftDish ? menus.find((menu) => menu._id === menuId)?.dishes.find((dish) => dish && dish._id === dishId) : undefined;
      const unchanged = existing && existing.name === body.name && existing.description === body.description && (existing.ingredients || "") === body.ingredients && existing.price === body.price && existing.available === body.available;
      const { data } = unchanged && dishPhoto ? { data: { dish: existing } } : dishId
        ? await api.put(editingDraftDish ? `/provider/menus/${menuId}/dishes/${dishId}` : `/provider/dishes/${dishId}`, body)
        : await api.post("/provider/dishes", body);
      setDishes((current) => editingDraftDish ? [data.dish, ...current.filter((dish) => dish._id !== data.dish._id)] : dishId
        ? current.map((dish) => dish._id === dishId ? data.dish : dish)
        : [data.dish, ...current]);
      if (dishId) setMenus((current) => current.map((menu) => ({ ...menu, dishes: menu.dishes.map((dish) => dish && dish._id === dishId && (!editingDraftDish || menu._id === menuId) ? data.dish : dish) })));
      if (dishPhoto) {
        const form = new FormData();
        form.append("photo", dishPhoto);
        try {
          const photoResult = await api.post(`/provider/dishes/${data.dish._id}/photo`, form);
          const updated = { ...data.dish, photo: photoResult.data.photo };
          setDishes((current) => current.map((dish) => dish._id === updated._id ? updated : dish));
          setMenus((current) => current.map((menu) => ({ ...menu, dishes: menu.dishes.map((dish) => dish && dish._id === updated._id ? updated : dish) })));
        } catch (err: any) {
          setDishId(data.dish._id);
          setError("El platillo se guardó, pero no se pudo guardar la imagen. Puedes intentarlo de nuevo.");
          return;
        }
      }
      clearDish();
      setMessage("Platillo guardado.");
    } catch (err: any) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  function clearMenu() {
    setMenuId("");
    setWeek("");
    setStartDate("");
    setEndDate("");
    setMenuPrice("");
  }

  async function deleteMenu(menu: Menu) {
    if (!window.confirm(`¿Eliminar el menú ${menu.week}?`)) return;
    if (menu.offline) {
      try {
        removeDraft(menu._id);
        const key = cacheKey();
        const cached = key && JSON.parse(sessionStorage.getItem(key) || "null");
        setMenus((current) => [...current.filter((item) => item._id !== menu._id), ...(menu.sourceId && cached ? cached.menus.filter((item: Menu) => item._id === menu.sourceId) : [])]);
        if (editingMenu?._id === menu._id) { setEditingMenu(null); setMyDish(null); }
        setMessage("Borrador local eliminado.");
      } catch { setError("No fue posible eliminar el borrador local."); }
      return;
    }
    setError(""); setMessage("");
    try {
      await api.delete(`/provider/menus/${menu._id}`);
      const ids = menu.dishes.filter(Boolean).map((dish) => dish._id);
      setDishes((current) => current.map((dish) => ids.includes(dish._id) ? { ...dish, usedInMenu: true } : dish));
      setMenus((current) => current.filter((item) => item._id !== menu._id));
      if (menuId === menu._id) clearMenu();
      if (editingMenu?._id === menu._id) { setEditingMenu(null); setMyDish(null); }
      setMessage("Menú eliminado.");
    } catch (err: any) { setError(errorMessage(err)); }
  }

  function hasMyDishChanges(includePhoto = true) {
    if (myDish && !myDish._id) return !!(myDish.name || myDish.description || myDish.ingredients || myDishPrice || (includePhoto && myDishPhoto));
    const saved = myDish && editingMenu?.dishes.find((dish) => dish && dish._id === myDish._id);
    return !!(myDish && saved && (myDish.name !== saved.name || myDish.description !== saved.description || (myDish.ingredients || "") !== (saved.ingredients || "") || myDishPrice !== String(saved.price) || myDish.available !== saved.available || (includePhoto && myDishPhoto)));
  }
  function confirmDishChanges() {
    return !hasMyDishChanges() || window.confirm("Tienes cambios del platillo sin guardar. ¿Deseas descartarlos?");
  }
  function editMyMenu(menu: Menu) {
    if (!confirmDishChanges()) return;
    setEditingMenu({ ...menu }); setEditingMenuPrice(menu.price === undefined ? "" : String(menu.price));
    setMyDish({ _id: "", name: "", description: "", ingredients: "", price: 0, available: true }); setMyDishPrice("");
    setMyDishPhoto(null); setReuseSource(null); setError(""); setMessage("");
  }
  function startReuse(menu: Menu) {
    if (!confirmDishChanges()) return;
    setEditingMenu(null); setMyDish(null); setReuseSource(menu);
    setReuseWeek(menu.week); setReuseStart(""); setReuseEnd("");
    setReusePrice(menu.price === undefined ? "" : String(menu.price)); setError(""); setMessage("");
  }
  async function createReusedMenu(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reuseSource) return;
    if (!reuseWeek.trim() || !reuseStart || !reuseEnd || reuseEnd < reuseStart || reusePrice === "" || !Number.isFinite(Number(reusePrice)) || Number(reusePrice) < 0) { setError("Indica la semana, las nuevas fechas y un precio válido."); return; }
    setSaving(true); setError(""); setMessage("");
    try {
      const { data } = await api.post(`/provider/menus/${reuseSource._id}/reuse-draft`, { week: reuseWeek.trim(), startDate: reuseStart, endDate: reuseEnd, price: Number(reusePrice) });
      const menu: Menu = { ...data.menu, dishes: data.dishes };
      setMenus((current) => [menu, ...current]); setDishes((current) => [...data.dishes, ...current]);
      setReuseSource(null); editMyMenu(menu); setMessage("Menú copiado como borrador. Puedes editar sus platillos antes de publicarlo.");
    } catch (err: any) { setError(errorMessage(err)); } finally { setSaving(false); }
  }
  async function syncLocalDraft(menu: Menu) {
    if (!navigator.onLine) { setError("Conéctate a internet para sincronizar el borrador."); return; }
    if (!menu.offline || !menu.clientId || !menu.startDate || !menu.endDate || menu.price === undefined) return;
    setSaving(true); setError(""); setMessage("");
    try {
      const body = { clientId: menu.clientId, sourceId: menu.sourceId, baseUpdatedAt: menu.baseUpdatedAt, week: menu.week, startDate: menu.startDate, endDate: menu.endDate, price: menu.price,
        dishes: menu.dishes.map((dish) => ({ originalId: dish._id.startsWith("local-") ? undefined : dish._id, name: dish.name, description: dish.description, ingredients: dish.ingredients || "", price: dish.price, available: dish.available })) };
      const { data } = await api.post("/provider/offline-draft", body);
      if (!data.menu?._id) throw new Error("No se recibió el menú sincronizado.");
      removeDraft(menu._id);
      if (menuId === menu._id) setMenuId(data.menu._id);
      setMenus((current) => [data.menu, ...current.filter((item) => item._id !== menu._id && item._id !== data.menu._id && item._id !== menu.sourceId)]);
      setDishes((current) => [...data.menu.dishes, ...current.filter((dish) => !data.menu.dishes.some((item: Dish) => item._id === dish._id))]);
      setMessage("Borrador sincronizado. Ya puedes revisarlo y publicarlo.");
    } catch (err: any) { setError(errorMessage(err)); }
    finally { setSaving(false); }
  }

  function confirmMissingPhotos(dishes: Dish[]) {
    return !dishes.some((dish) => dish && !dish.photo) || window.confirm("Hay platillos sin imagen. Se mostrará una imagen predeterminada. ¿Quieres continuar?");
  }
  async function publishMenu(menu: Menu) {
    if (!navigator.onLine || menu.offline) { setError("Sincroniza el borrador con internet antes de publicarlo."); return; }
    if (menu.dishes.filter(Boolean).length < 3) { setError("Un menú requiere mínimo 3 platillos para publicarse."); return; }
    if (!menu.startDate || !menu.endDate || menu.price === undefined) { setError("Edita el menú para completar sus fechas y precio antes de publicarlo."); return; }
    if (!confirmMissingPhotos(menu.dishes.filter(Boolean))) return;
    const missing = menu.dishes.filter((dish) => dish && !dish.ingredients?.trim());
    if (missing.length) { setError(`Completa los ingredientes de: ${missing.map((dish) => dish.name).join(", ")}.`); return; }
    setSaving(true); setError(""); setMessage("");
    try {
      await api.put(`/provider/menus/${menu._id}`, { week: menu.week, startDate: menu.startDate, endDate: menu.endDate, price: menu.price, dishes: menu.dishes.filter(Boolean).map((dish) => dish._id), status: "publicado" });
      setMenus((current) => current.map((item) => item._id === menu._id ? { ...item, status: "publicado" } : item)); setMessage("Menú publicado.");
    } catch (err: any) { setError(errorMessage(err)); } finally { setSaving(false); }
  }
  async function saveMyMenu(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!editingMenu) return;
    if (hasMyDishChanges()) { setError("Guarda primero los cambios del platillo antes de guardar el menú."); return; }
    if (!editingMenu.week.trim() || !editingMenu.startDate || !editingMenu.endDate || editingMenu.endDate < editingMenu.startDate || editingMenuPrice === "" || !Number.isFinite(Number(editingMenuPrice)) || Number(editingMenuPrice) < 0) { setError("Indica la semana, fechas y precio válidos."); return; }
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const status = submitter?.value === "borrador" || submitter?.value === "publicado" ? submitter.value : editingMenu.status || "publicado";
    if (status === "publicado" && editingMenu.dishes.filter(Boolean).length < 3) { setError("Un menú requiere mínimo 3 platillos para publicarse."); return; }
    if (!confirmMissingPhotos(editingMenu.dishes.filter(Boolean))) return;
    if (!navigator.onLine || editingMenu.offline) {
      if (status === "publicado") { setError("Para publicar, primero sincroniza el borrador con internet."); return; }
      try {
        const id = editingMenu.offline ? editingMenu._id : localId();
        const sourceId = editingMenu.offline ? editingMenu.sourceId : editingMenu._id;
        const baseUpdatedAt = editingMenu.offline ? editingMenu.baseUpdatedAt : editingMenu.updatedAt;
        if (sourceId && !baseUpdatedAt) { setError("Actualiza el menú con conexión antes de editarlo sin internet."); return; }
        const draft = { _id: id, clientId: editingMenu.clientId || localId(), sourceId, baseUpdatedAt, week: editingMenu.week.trim(), startDate: editingMenu.startDate!, endDate: editingMenu.endDate!, price: Number(editingMenuPrice), status: "borrador" as const, dishes: editingMenu.dishes.filter(Boolean), offline: true as const };
        saveDraft(draft); setMenus((current) => [draft, ...current.filter((item) => item._id !== editingMenu._id && item._id !== id)]);
        setEditingMenu(null); setMyDish(null); setMessage("Borrador guardado en este dispositivo. Sincronízalo al recuperar la conexión.");
      } catch { setError("No fue posible guardar el borrador en este dispositivo."); }
      return;
    }
    setSaving(true); setError(""); setMessage("");
    try {
      const { data } = await api.put(`/provider/menus/${editingMenu._id}`, { week: editingMenu.week.trim(), startDate: editingMenu.startDate, endDate: editingMenu.endDate, price: Number(editingMenuPrice), status, dishes: editingMenu.dishes.filter(Boolean).map((dish) => dish._id) });
      setMenus((current) => current.map((menu) => menu._id === editingMenu._id ? { ...data.menu, dishes: editingMenu.dishes } : menu));
      setEditingMenu(null); setMyDish(null); setMessage("Menú actualizado.");
    } catch (err: any) { setError(errorMessage(err)); } finally { setSaving(false); }
  }
  async function saveMyDish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!editingMenu || !myDish) return;
    if (!myDish._id && editingMenu.dishes.filter(Boolean).length >= 5) { setError("Tu menú está completo, solo puedes agregar 5 platillos por menú."); return; }
    if (!myDish.name.trim() || !myDish.ingredients?.trim() || myDishPrice === "" || !Number.isFinite(Number(myDishPrice)) || Number(myDishPrice) < 0) { setError("Indica nombre, ingredientes y precio válidos."); return; }
    if (myDishPhoto && (!["image/jpeg", "image/png", "image/webp"].includes(myDishPhoto.type) || myDishPhoto.size === 0 || myDishPhoto.size > 4 * 1024 * 1024)) { setError("La imagen debe ser JPG, PNG o WEBP y pesar hasta 4 MB."); return; }
    if (!navigator.onLine || editingMenu.offline) {
      const updated: Dish = { ...myDish, _id: myDish._id || localId(), name: myDish.name.trim(), description: myDish.description.trim(), ingredients: myDish.ingredients.trim(), price: Number(myDishPrice) };
      const updatedDishes = myDish._id ? editingMenu.dishes.map((item) => item._id === myDish._id ? updated : item) : [...editingMenu.dishes, updated];
      setEditingMenu({ ...editingMenu, dishes: updatedDishes });
      setMyDish({ _id: "", name: "", description: "", ingredients: "", price: 0, available: true }); setMyDishPrice(""); setMyDishPhoto(null); if (myDishPhotoRef.current) myDishPhotoRef.current.value = ""; setMessage("Platillo actualizado en el dispositivo sin subir la foto. Guarda el menú como borrador."); return;
    }
    setSaving(true); setError(""); setMessage("");
    try {
      const body = { name: myDish.name.trim(), description: myDish.description.trim(), ingredients: myDish.ingredients.trim(), price: Number(myDishPrice), available: myDish.available };
      const saved = editingMenu.dishes.find((dish) => dish && dish._id === myDish._id);
      const updatedDish = !myDish._id ? (await api.post(`/provider/menus/${editingMenu._id}/dishes`, body)).data.dish : saved && !hasMyDishChanges(false) ? saved : (await api.put(`/provider/menus/${editingMenu._id}/dishes/${myDish._id}`, body)).data.dish;
      const updatedDishes = myDish._id ? editingMenu.dishes.map((dish) => dish && dish._id === myDish._id ? updatedDish : dish) : [...editingMenu.dishes, updatedDish];
      setEditingMenu({ ...editingMenu, dishes: updatedDishes });
      setMenus((current) => current.map((menu) => menu._id === editingMenu._id ? { ...menu, dishes: updatedDishes } : menu));
      setDishes((current) => [updatedDish, ...current.filter((dish) => dish._id !== updatedDish._id)]);
      if (myDishPhoto) {
        const form = new FormData(); form.append("photo", myDishPhoto);
        try {
          const { data } = await api.post(`/provider/dishes/${updatedDish._id}/photo`, form);
          const updated = { ...updatedDish, photo: data.photo };
          setDishes((current) => current.map((dish) => dish._id === updated._id ? updated : dish));
          setEditingMenu((current) => current ? { ...current, dishes: current.dishes.map((dish) => dish && dish._id === updated._id ? updated : dish) } : current);
          setMenus((current) => current.map((menu) => menu._id === editingMenu._id ? { ...menu, dishes: menu.dishes.map((dish) => dish && dish._id === updated._id ? updated : dish) } : menu));
        } catch { setMyDish(updatedDish); setMyDishPrice(String(updatedDish.price)); setError("El platillo se guardó, pero no se pudo guardar la imagen. Puedes intentarlo de nuevo."); return; }
      }
      setMyDish({ _id: "", name: "", description: "", ingredients: "", price: 0, available: true }); setMyDishPrice(""); setMyDishPhoto(null); if (myDishPhotoRef.current) myDishPhotoRef.current.value = ""; setMessage("Platillo guardado en el menú.");
    } catch (err: any) { setError(errorMessage(err)); } finally { setSaving(false); }
  }

  async function saveMenu(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const menuStatus = submitter?.value === "publicado" ? "publicado" : "borrador";
    const menuDishes = menuId ? menus.find((menu) => menu._id === menuId)?.dishes.filter(Boolean).map((dish) => dish._id) || [] : workingDishes.map((dish) => dish._id);
    if (menuStatus === "publicado" && menuDishes.length < 3) { setError("Un menú requiere mínimo 3 platillos para publicarse."); return; }
    if (!week.trim() || !startDate || !endDate || endDate < startDate || menuPrice === "" || !Number.isFinite(Number(menuPrice)) || Number(menuPrice) < 0 || menuDishes.length > 5) {
      setError("Indica la semana, fechas y precio válidos, y agrega entre 3 y 5 platillos.");
      return;
    }
    if (!confirmMissingPhotos(currentMenuDishes)) return;
    if (!navigator.onLine || menus.find((menu) => menu._id === menuId)?.offline) {
      if (menuStatus === "publicado") { setError("Para publicar, primero sincroniza el borrador con internet."); return; }
      if (!bankComplete) { setError("Necesitas tener los datos bancarios registrados antes de crear un menú."); return; }
      try {
        const previous = menus.find((item) => item._id === menuId);
        const id = previous?.offline ? previous._id : localId();
        const sourceId = previous?.offline ? previous.sourceId : (menuId || undefined);
        const baseUpdatedAt = previous?.offline ? previous.baseUpdatedAt : previous?.updatedAt;
        if (sourceId && !baseUpdatedAt) { setError("Actualiza el menú con conexión antes de editarlo sin internet."); return; }
        const draft = { _id: id, clientId: previous?.clientId || localId(), sourceId, baseUpdatedAt, week: week.trim(), startDate, endDate, price: Number(menuPrice), status: "borrador" as const, dishes: currentMenuDishes, offline: true as const };
        saveDraft(draft); setMenus((current) => [draft, ...current.filter((item) => item._id !== menuId && item._id !== id)]);
        setMenuId(id); setMessage("Borrador guardado en este dispositivo. Sincronízalo al recuperar la conexión."); setMenuStep(4);
      } catch { setError("No fue posible guardar el borrador en este dispositivo."); }
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const body = { week: week.trim(), startDate, endDate, price: Number(menuPrice), dishes: menuDishes, status: menuStatus };
      const { data } = menuId
        ? await api.put(`/provider/menus/${menuId}`, body)
        : await api.post("/provider/menus", body);
      const savedMenu: Menu = {
        ...data.menu,
        dishes: menuDishes.map((id) => dishes.find((dish) => dish._id === id)!).filter(Boolean)
      };
      setMenus((current) => menuId
        ? current.map((menu) => menu._id === menuId ? savedMenu : menu)
        : [savedMenu, ...current]);
      if (!menuId) setDishes((current) => current.map((dish) => menuDishes.includes(dish._id) ? { ...dish, usedInMenu: true } : dish));
      clearMenu();
      if (menuStatus === "publicado") {
        setPublishedMenu(savedMenu);
      } else {
        setMessage("Menú guardado como borrador.");
        setMenuStep(4);
      }
    } catch (err: any) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const currentMenus = menus.filter((menu) => !menu.endDate || menu.endDate >= today);
  const historyMenus = menus.filter((menu) => menu.endDate && menu.endDate < today);
  function renderMenus(items: Menu[], history = false) {
    return <>
      {items.length === 0 && <p>No hay menús en esta sección.</p>}
      {items.map((menu) => <div className="provider-item" key={menu._id}>
        <div><strong>{menu.week}</strong><p>Estado: {menu.status || "publicado"}{menu.offline ? " · Guardado en este dispositivo" : ""}{menu.startDate && menu.startDate > today ? " · Próximo" : ""}</p><p>{menu.startDate && menu.endDate ? `Del ${menu.startDate} al ${menu.endDate}` : "Faltan fechas para mostrar este menú al público."}</p><p>{menu.price === undefined ? "Precio del menú sin indicar" : `Precio del menú: $${menu.price.toFixed(2)}`}</p><p>{menu.dishes.filter(Boolean).map((dish) => dish.name).join(", ")}</p></div>
        <div className="view-actions">{menu.offline ? <button className="btn provider-button" type="button" disabled={saving || !online} onClick={() => syncLocalDraft(menu)}>Sincronizar borrador</button> : !history && menu.status === "borrador" && <button className="btn provider-button" type="button" disabled={saving || !online} onClick={() => publishMenu(menu)}>Publicar</button>}<button className="btn" type="button" onClick={() => deleteMenu(menu)}>Eliminar</button><button className="btn" type="button" onClick={() => editMyMenu(menu)}>Editar menú</button>{history && !menu.offline && <button className="btn" type="button" disabled={saving} onClick={() => startReuse(menu)}>Reutilizar</button>}</div>
      </div>)}
    </>;
  }

  const dishEditor = <form className="provider-form" onSubmit={saveDish}>
      <h2>Tus platillos</h2>
      <h3>{dishId ? "Editar platillo" : "Agrega hasta máximo 5 platillos"}</h3>
      <label htmlFor="dish-name">Nombre</label>
      <input id="dish-name" value={name} onChange={(e) => setName(e.target.value)} required />
      <label htmlFor="dish-description">Descripción</label>
      <textarea id="dish-description" value={description} onChange={(e) => setDescription(e.target.value)} />
      <label htmlFor="dish-ingredients">Ingredientes</label>
      <textarea id="dish-ingredients" value={ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder="Escribe todos los ingredientes" required />
      <label htmlFor="dish-price">Precio</label>
      <input id="dish-price" type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />
      <label htmlFor="dish-photo">Sube una imagen de tu platillo</label>
      {!online && <p>Las fotos se pueden subir cuando tengas conexión.</p>}
      <input id="dish-photo" disabled={!online} ref={dishPhotoRef} type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(e) => setDishPhoto(e.target.files?.[0] || null)} />
      <label><input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} /> Disponible</label>
      <button className="btn provider-button" disabled={saving || (!dishId && workingDishes.length >= 5)}>{saving ? "Guardando..." : "Guardar platillo"}</button>
      {!dishId && workingDishes.length >= 5 && <p>Tu menú está completo, solo puedes agregar 5 platillos por menú.</p>}
      {dishId && <button className="btn" type="button" onClick={clearDish}>Cancelar edición</button>}
    </form>;

  const dishList = <div><h3>Lista de platillos</h3>
      {currentMenuDishes.length === 0 && <p>Agrega los platillos para el siguiente menú.</p>}
      {currentMenuDishes.map((dish) => <div className="provider-item provider-dish-item" key={dish._id}>
        <div className="provider-dish-info"><strong>{dish.name}</strong><p>{dish.description}</p><p>${dish.price.toFixed(2)} · {dish.available ? "Disponible" : "No disponible"}</p></div>
        <div className="provider-dish-action"><span>Foto del platillo</span>{(!menuId || menus.find((menu) => menu._id === menuId)?.status === "borrador") && <button className="btn" type="button" onClick={() => { editDish(dish); setMenuStep(3); }}>Editar</button>}</div>
        <DishPhoto dish={dish} />
      </div>)}
    </div>;

  return (
    <div className="provider-page">
      <header className="provider-header">
        <div className="provider-header-content">
          <button className="provider-brand" type="button" onClick={() => nav("/proveedor")}><img src={logo} alt="Bocado Semanal" /></button>
          <nav className="provider-nav" aria-label="Menú del proveedor">
            <button className="provider-nav-link active" type="button" onClick={() => nav("/proveedor")}>Inicio</button>

            <button className="provider-nav-link" type="button" disabled={preview} onClick={() => nav("/proveedor/perfil")}>Perfil</button>
          </nav>

          <div className="provider-header-actions">
            <button className="provider-nav-link" type="button" disabled={preview} aria-label={`Notificaciones (${notices.length})`} onClick={() => { if (!confirmDishChanges()) return; setSection("notifications"); }}><NotificationBell count={notices.length} /></button>
            <button className="provider-link provider-mode" type="button" disabled={preview} onClick={() => { if (!confirmDishChanges()) return; nav("/vista-principal"); }}>Modo cliente</button>
          </div>
          <button className="provider-link" type="button" onClick={logout}>Cerrar sesión</button>
        </div>
      </header>
      <main className="provider-content">
        {preview && <p className="provider-preview">Vista de prueba para proveedores. Inicia sesión para usar las funciones.</p>}
        <section className="provider-welcome">
          <p className="provider-label">TU ESPACIO DE PROVEEDOR</p>
          <h1>Bienvenido a tu cocina</h1>
          <p>Desde aquí podrás preparar tu menú semanal y compartir tus platillos con tus clientes.</p>
          <div className="provider-welcome-actions">
            <button className="btn provider-button" type="button" onClick={() => openSection("bank")}>Datos para recibir ganancias</button>
            <button className="btn provider-button" type="button" disabled={preview} onClick={() => nav("/proveedor/perfil")}>Ver perfil</button>
          </div>
        </section>
        <section className="provider-menu-card">
          <img className="provider-next-menu-icon" src={providerNextMenuIcon} alt="Ilustración de menú semanal" />
          <div>
            <h2>Tu próximo menú semanal</h2>
            <p>Organiza los platillos que ofrecerás la siguiente semana.</p>
            <p className="provider-hint">Cada menú debe tener entre 3 y 5 platillos.</p>
            <button className="btn provider-button" type="button" disabled={preview} onClick={() => openSection("menu")}>Agregar menú semanal</button>
          </div>
        </section>
        <div className="provider-sections">
          <section className="provider-feature-card">
            <ProviderFeatureIcon type="orders" />
            <div>
              <h2>Tus pedidos</h2>
              <p>Consulta los pedidos que recibas de tus clientes.</p>
              <button className="btn provider-feature-button" type="button" disabled={preview} onClick={() => openSection("orders")}>Consultar</button>
            </div>
          </section>
          <section className="provider-feature-card">
            <ProviderFeatureIcon type="dishes" />
            <div>
              <h2>Mis menús</h2>
              <p>Consulta tus menús vigentes y tu historial.</p>
              <button className="btn provider-feature-button" type="button" disabled={preview} onClick={() => openSection("my-menus")}>Consultar</button>
            </div>
          </section>
        </div>

        {section && <section className="provider-details" ref={detailsRef}>
          {section !== "menu" && <h2>{section === "bank" ? "Datos para recibir ganancias" : section === "profile" ? "Perfil del negocio" : section === "my-menus" ? "Mis menús" : section === "notifications" ? "Notificaciones" : "Tus pedidos"}</h2>}
          {loading && <p>Cargando...</p>}
          {error && <p className="provider-error" role="alert">{error}</p>}
          {message && <p className="provider-message" role="status">{message}</p>}
          {!loading && loaded && section === "profile" && profile && <div className="provider-profile-editor">
            <aside className="provider-profile-photo-card">
              <div className="provider-profile-photo">
                {logoUrl ? <img src={logoUrl} alt={`Logotipo de ${profile.nombreNegocio}`} /> : <span>Sin logotipo</span>}
              </div>
              <p>Foto de perfil del negocio</p>
              <form className="provider-logo-form" onSubmit={saveLogo}>
                <label htmlFor="profile-logo">Subir o cambiar logotipo</label>
                <input id="profile-logo" type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(e) => setProfileLogo(e.target.files?.[0] ?? null)} required />
                <button className="btn provider-button" disabled={saving}>{saving ? "Guardando..." : "Guardar logotipo"}</button>
              </form>
            </aside>
            <form className="provider-form provider-profile-form" onSubmit={saveProfile}>
              <p className="provider-label">DATOS DEL NEGOCIO</p>
              <label htmlFor="profile-name">Nombre del negocio</label>
              <input id="profile-name" value={profile.nombreNegocio} onChange={(e) => setProfile({ ...profile, nombreNegocio: e.target.value })} required />
              <label htmlFor="profile-description">Descripción del negocio</label>
              <textarea id="profile-description" value={profile.descripcionNegocio} onChange={(e) => setProfile({ ...profile, descripcionNegocio: e.target.value })} required />
              <div className="provider-profile-address">
              {([ ["calle", "Calle"], ["numeroExterior", "Número exterior"], ["numeroInterior", "Número interior (opcional)"], ["colonia", "Colonia"], ["codigoPostal", "Código postal"], ["ciudad", "Ciudad"], ["estado", "Estado"] ] as const).map(([field, label]) => <div key={field}>
                <label htmlFor={`profile-${field}`}>{label}</label>
                <input id={`profile-${field}`} value={profile.domicilio[field] || ""} onChange={(e) => setProfile({ ...profile, domicilio: { ...profile.domicilio, [field]: e.target.value } })} required={field !== "numeroInterior"} />
              </div>)}
              </div>
              <label htmlFor="profile-curp">CURP (opcional)</label>
              <input id="profile-curp" value={profile.curp || ""} onChange={(e) => setProfile({ ...profile, curp: e.target.value })} />
              <button className="btn provider-button" disabled={saving}>{saving ? "Guardando..." : "Guardar cambios"}</button>
            </form>
          </div>}
          {!loading && loaded && section === "menu" && menuStep === 2 && !publishedMenu && <div className="provider-menu-progress"><p>Paso 2 de 4</p><progress value={2} max={4} /><h2>Datos para recibir ganancias</h2></div>}
          {!loading && loaded && (section === "bank" || (section === "menu" && menuStep === 2 && !publishedMenu)) && <>
            <p>Necesitamos estos datos para que puedas recibir tus ganancias. Deberás completarlos antes de crear tu primer menú o publicar platillos.</p>
            {section === "menu" && bankComplete && <p>Ya completaste tus datos para recibir ganancias. Puedes continuar.</p>}
            {(section === "bank" || !bankComplete) && <form className="provider-form" onSubmit={saveBankData}>
              <label htmlFor="bank-name">Banco</label>
              <input id="bank-name" type="text" value={bankName} onChange={(e) => setBankName(e.target.value)} required />
              <label htmlFor="bank-holder">Titular de la cuenta</label>
              <input id="bank-holder" type="text" value={bankHolder} onChange={(e) => setBankHolder(e.target.value)} required />
              <label htmlFor="bank-account">Número de cuenta</label>
              <input id="bank-account" type="text" inputMode="numeric" value={bankAccount} onChange={(e) => setBankAccount(e.target.value.replace(/\D/g, ""))} required />
              <label htmlFor="bank-clabe">CLABE interbancaria</label>
              <input id="bank-clabe" type="text" inputMode="numeric" maxLength={18} value={bankClabe} onChange={(e) => setBankClabe(e.target.value.replace(/\D/g, ""))} required />
              <label htmlFor="bank-statement">Estado de cuenta</label>
              <input id="bank-statement" type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setBankStatement(e.target.files?.[0] ?? null)} required />
              <label htmlFor="provider-curp">CURP (opcional)</label>
              <input id="provider-curp" type="text" value={bankCurp} onChange={(e) => setBankCurp(e.target.value)} />
              <button className="btn provider-button" disabled={preview || saving}>{saving ? "Guardando..." : "Guardar datos"}</button>
            </form>}
          </>}
          {!loading && loaded && section === "menu" && (publishedMenu ? <section className="provider-menu-success" role="status">
            <span className="provider-menu-success-check" aria-hidden="true">✓</span>
            <p className="provider-label">MENÚ SEMANAL PUBLICADO</p>
            <h2>¡Tu menú quedó listo!</h2>
            <p>Tu menú de <strong>{publishedMenu.week}</strong> ya fue guardado y está disponible para tus clientes.</p>
            <div className="provider-menu-success-data">
              <span>{publishedMenu.dishes.length} platillos</span>
              <span>{publishedMenu.startDate} al {publishedMenu.endDate}</span>
            </div>
            <button className="btn provider-button" type="button" onClick={() => { setPublishedMenu(null); setMenuStep(1); }}>Crear otro menú</button>
          </section> : <>
            {menuStep !== 2 && <div className="provider-menu-progress">
              <p>Paso {menuStep} de 4</p>
              <progress value={menuStep} max={4} />
              <h2>{["Datos del menú", "Datos para recibir ganancias", "Registrar platillos", "Menús vigentes"][menuStep - 1]}</h2>
            </div>}
            <form id="provider-menu-form" className="provider-form" onSubmit={saveMenu}>
              <div hidden={menuStep !== 1}>
              <h3>{menuId ? "Editar menú" : "Nuevo menú"}</h3>
              <label htmlFor="menu-week">Semana</label>
              <input id="menu-week" value={week} onChange={(e) => setWeek(e.target.value)} placeholder="Ej. Semana del 9 al 15 de noviembre" />
              <label htmlFor="menu-start">Fecha de inicio</label>
              <input id="menu-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              <label htmlFor="menu-end">Fecha de fin</label>
              <input id="menu-end" type="date" min={startDate} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              <label htmlFor="menu-price">Precio total del menú</label>
              <input id="menu-price" type="number" min="0" step="0.01" value={menuPrice} onChange={(e) => setMenuPrice(e.target.value)} />
              <p>El menú publicado aparecerá durante estas fechas.</p>
              {menuId && <button className="btn" type="button" onClick={clearMenu}>Cancelar edición</button>}
              </div>
            </form>
            {menuStep === 3 && <div className="provider-dishes-layout">{dishEditor}{dishList}</div>}
            {menuStep === 3 && <div className="provider-menu-actions"><button className="btn" type="submit" form="provider-menu-form" value="borrador" disabled={saving}>Guardar como borrador</button><button className="btn provider-button" type="submit" form="provider-menu-form" value="publicado" disabled={saving || !online}>Publicar menú</button></div>}
            {menuStep === 4 && <>
              <h3>Resumen del menú</h3>
              <p>Semana: {week || "Sin indicar"}</p>
              <p>Del {startDate || "—"} al {endDate || "—"}</p>
              <p>Precio total del menú: {menuPrice === "" ? "Sin indicar" : `$${Number(menuPrice).toFixed(2)}`}</p>
              <p>Platillos: {currentMenuDishes.map((dish) => dish.name).join(", ") || "Ninguno"}</p>
              {menus.some((menu) => menu.offline) && <><h3>Borradores guardados en este dispositivo</h3>{menus.filter((menu) => menu.offline).map((menu) => <div className="provider-item" key={menu._id}><div><strong>{menu.week}</strong><p>Guardado en este dispositivo; aún no se ha publicado.</p></div><button className="btn provider-button" type="button" disabled={saving || !online} onClick={() => syncLocalDraft(menu)}>Sincronizar borrador</button></div>)}</>}
              <h3>Menús vigentes</h3>
              {currentMenus.filter((menu) => menu.startDate && menu.startDate <= today).length === 0 && <p>No hay menús vigentes.</p>}
              {currentMenus.filter((menu) => menu.startDate && menu.startDate <= today).map((menu) => <div className="provider-item" key={menu._id}><div><strong>{menu.week}</strong><p>Estado: {menu.status || "publicado"}</p><p>Del {menu.startDate} al {menu.endDate}</p><p>{menu.dishes.filter(Boolean).map((dish) => dish.name).join(", ")}</p></div></div>)}
            </>}
            <div className="provider-step-actions">
              {menuStep > 1 && <button className="btn" type="button" onClick={() => { setError(""); setMenuStep(menuStep - 1); }}>Anterior</button>}
              {menuStep < 4 && <button className="btn provider-button" type="button" onClick={() => {
                setError("");
                if (menuStep === 1 && (!week.trim() || !startDate || !endDate || endDate < startDate || menuPrice === "" || !Number.isFinite(Number(menuPrice)) || Number(menuPrice) < 0)) { setError("Indica la semana, fechas y precio válidos."); return; }
                if (menuStep === 2 && !bankComplete) { setError("Completa tus datos para recibir ganancias antes de continuar."); return; }
                if (menuStep === 3 && (currentMenuDishes.length < 3 || currentMenuDishes.length > 5)) { setError("Agrega entre 3 y 5 platillos para el menú."); return; }
                setMenuStep(menuStep + 1);
              }}>Siguiente</button>}
            </div>
          </>)}
          {!loading && loaded && section === "my-menus" && <>
            {reuseSource && <form ref={reuseFormRef} className="provider-form" onSubmit={createReusedMenu}>
              <h3>Fechas para reutilizar el menú</h3><p>Se copiarán los platillos de {reuseSource.week} a un nuevo borrador.</p>
              <label htmlFor="reuse-week">Semana</label><input id="reuse-week" value={reuseWeek} onChange={(e) => setReuseWeek(e.target.value)} required />
              <label htmlFor="reuse-start">Nueva fecha de inicio</label><input id="reuse-start" type="date" value={reuseStart} onChange={(e) => setReuseStart(e.target.value)} required />
              <label htmlFor="reuse-end">Nueva fecha de fin</label><input id="reuse-end" type="date" min={reuseStart} value={reuseEnd} onChange={(e) => setReuseEnd(e.target.value)} required />
              <label htmlFor="reuse-price">Precio total del menú</label><input id="reuse-price" type="number" min="0" step="0.01" value={reusePrice} onChange={(e) => setReusePrice(e.target.value)} required />
              <div className="provider-menu-actions"><button className="btn provider-button" disabled={saving}>{saving ? "Guardando..." : "Continuar a los platillos"}</button><button className="btn" type="button" onClick={() => setReuseSource(null)}>Cancelar</button></div>
            </form>}
            {editingMenu && <>
              <form id="my-menu-edit-form" ref={myMenuFormRef} className="provider-form" onSubmit={saveMyMenu}>
                <h3>Editar menú</h3>
                <label htmlFor="my-menu-week">Semana</label><input id="my-menu-week" value={editingMenu.week} onChange={(e) => setEditingMenu({ ...editingMenu, week: e.target.value })} required />
                <label htmlFor="my-menu-start">Fecha de inicio</label><input id="my-menu-start" type="date" value={editingMenu.startDate || ""} onChange={(e) => setEditingMenu({ ...editingMenu, startDate: e.target.value })} required />
                <label htmlFor="my-menu-end">Fecha de fin</label><input id="my-menu-end" type="date" min={editingMenu.startDate} value={editingMenu.endDate || ""} onChange={(e) => setEditingMenu({ ...editingMenu, endDate: e.target.value })} required />
                <label htmlFor="my-menu-price">Precio total del menú</label><input id="my-menu-price" type="number" min="0" step="0.01" value={editingMenuPrice} onChange={(e) => setEditingMenuPrice(e.target.value)} required />
              </form>
              <div className="provider-dishes-layout">
                {myDish ? <form className="provider-form" onSubmit={saveMyDish}>
                  <h3>{myDish._id ? "Editar platillo" : "Agregar platillo"}</h3>
                  <label htmlFor="my-dish-name">Nombre</label><input id="my-dish-name" value={myDish.name} onChange={(e) => setMyDish({ ...myDish, name: e.target.value })} required />
                  <label htmlFor="my-dish-description">Descripción</label><textarea id="my-dish-description" value={myDish.description} onChange={(e) => setMyDish({ ...myDish, description: e.target.value })} />
                  <label htmlFor="my-dish-ingredients">Ingredientes</label><textarea id="my-dish-ingredients" value={myDish.ingredients || ""} onChange={(e) => setMyDish({ ...myDish, ingredients: e.target.value })} required />
                  <label htmlFor="my-dish-price">Precio</label><input id="my-dish-price" type="number" min="0" step="0.01" value={myDishPrice} onChange={(e) => setMyDishPrice(e.target.value)} required />
                  <label htmlFor="my-dish-photo">Sube una imagen de tu platillo</label><input ref={myDishPhotoRef} id="my-dish-photo" disabled={!online || !!editingMenu?.offline} type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(e) => setMyDishPhoto(e.target.files?.[0] || null)} />
                  <label><input type="checkbox" checked={myDish.available} onChange={(e) => setMyDish({ ...myDish, available: e.target.checked })} /> Disponible</label>
                  <button className="btn provider-button" disabled={saving || (!myDish._id && editingMenu.dishes.filter(Boolean).length >= 5)}>{saving ? "Guardando..." : "Guardar platillo"}</button>
                  {!myDish._id && editingMenu.dishes.filter(Boolean).length >= 5 && <p>Tu menú está completo, solo puedes agregar 5 platillos por menú.</p>}
                  {myDish._id && <button className="btn" type="button" onClick={() => { if (!confirmDishChanges()) return; setMyDish({ _id: "", name: "", description: "", ingredients: "", price: 0, available: true }); setMyDishPrice(""); setMyDishPhoto(null); if (myDishPhotoRef.current) myDishPhotoRef.current.value = ""; }}>Agregar otro platillo</button>}
                </form> : <p>Selecciona un platillo de la lista para editarlo.</p>}
                <div><h3>Lista de platillos</h3>
                  {editingMenu.dishes.filter(Boolean).map((dish) => <div className="provider-item provider-dish-item" key={dish._id}>
                    <div className="provider-dish-info"><strong>{dish.name}</strong><p>{dish.description}</p><p>${dish.price.toFixed(2)} · {dish.available ? "Disponible" : "No disponible"}</p></div>
                    <div className="provider-dish-action"><button className="btn" type="button" onClick={() => { if (!confirmDishChanges()) return; setMyDish({ ...dish }); setMyDishPrice(String(dish.price)); setMyDishPhoto(null); if (myDishPhotoRef.current) myDishPhotoRef.current.value = ""; }}>Editar</button></div>
                    <DishPhoto dish={dish} />
                  </div>)}
                </div>
              </div>
              <div className="provider-menu-actions">
                <button className="btn" type="submit" form="my-menu-edit-form" value="borrador" disabled={saving}>Guardar como borrador</button>
                <button className="btn provider-button" type="submit" form="my-menu-edit-form" value="publicado" disabled={saving || !online || !!editingMenu?.offline}>Actualizar menú y publicar</button>
                <button className="btn" type="button" onClick={() => { if (!confirmDishChanges()) return; setEditingMenu(null); setMyDish(null); setMyDishPhoto(null); }}>Cerrar</button>
              </div>
            </>}
            <h3>Menús vigentes y próximos</h3>{renderMenus(currentMenus)}
            <h3>Historial de menús</h3>{renderMenus(historyMenus, true)}
          </>}
          {section === "notifications" && <>
            <NotificationControl />
            {noticeError && <p className="provider-error" role="alert">{noticeError}</p>}
            {!noticeError && notices.length === 0 && <p>No tienes notificaciones sin leer.</p>}
            {notices.map((notice) => <div className="provider-item" key={notice.kind + notice.id}>
              <div><strong>{notice.kind === "order" ? "Nuevo pedido" : notice.kind === "rating" ? "Nueva calificación" : notice.kind === "contact" ? "Respuesta de administración" : notice.kind === "admin" ? "Mensaje de administración" : "Comentario de un cliente"}</strong><p>{notice.kind === "admin" || notice.kind === "contact" ? "De" : "Cliente"}: {notice.customer}</p><p>{notice.message}</p></div>
              <button className="btn" type="button" onClick={() => void markNoticeRead(notice)}>Marcar como leída</button>
            </div>)}
            <button className="btn provider-button" type="button" onClick={() => openSection("orders")}>Ver pedidos y comentarios</button>
          </>}
          {!loading && loaded && section === "orders" && <>
            <NotificationControl />
            <div className="provider-orders-pagination" aria-label="Apartados de pedidos">
              <button className="btn" type="button" aria-pressed={orderGroup === "active"} onClick={() => { setOrderPage(1); setOrderGroup("active"); }}>Tus pedidos</button>
              <button className="btn" type="button" aria-pressed={orderGroup === "history"} onClick={() => { setOrderPage(1); setOrderGroup("history"); }}>Historial de pedidos</button>
            </div>
            <h3>{orderGroup === "active" ? "Pedidos activos" : "Historial de pedidos"}</h3>
            {orderGroup === "active" && requests.filter((item) => !item.order).map((item) => <div className="provider-item" key={item._id}>
              <div><strong>Petición antes de la compra</strong><p>Cliente: {item.customer?.name || "No disponible"}</p><p>Platillo: {item.dish?.name || "No disponible"}</p><p>Estado: {item.reply ? "Respondido · aún no está pagado" : "En espera de respuesta · aún no está pagado"}</p><p>Comentario: {item.message}</p>
                <form className="provider-form" onSubmit={(e) => sendRequestReply(e, item._id)}><label htmlFor={`request-${item._id}`}>Respuesta para el cliente</label><textarea id={`request-${item._id}`} value={replies[item._id] || ""} onChange={(e) => setReplies({ ...replies, [item._id]: e.target.value })} maxLength={1000} required /><button className="btn provider-button" disabled={saving}>{item.reply ? "Actualizar respuesta" : "Responder"}</button></form>
              </div>
            </div>)}

            {ordersLoading && <p>Cargando pedidos...</p>}{!ordersLoading && !error && orders.length === 0 && <p>{orderGroup === "history" ? "No hay pedidos en el historial." : "No hay pedidos activos."}</p>}
            {!ordersLoading && orders.map((order) => <div className="provider-item" key={order._id}>
              <div><strong>Pedido {order._id}</strong><p>Cliente: {order.customer?.name || "No disponible"}</p><p>Estado: {order.status}</p>{order.paymentStatus === "approved" && <p>Pedido confirmado.</p>}
                {order.items.map((item) => <div key={item._id}><p>{item.name || item.dish?.name || "Platillo no disponible"} · Cantidad: {item.quantity}</p>
                  {item.comment && <><p>Comentario del cliente: {item.comment}</p><form className="provider-form" onSubmit={(e) => sendReply(e, order._id, item._id)}>
                    <label htmlFor={`reply-${item._id}`}>Respuesta para el cliente</label>
                    <textarea id={`reply-${item._id}`} value={replies[item._id] || ""} onChange={(e) => setReplies({ ...replies, [item._id]: e.target.value })} maxLength={1000} required />
                    <button className="btn provider-button" disabled={saving}>{saving ? "Guardando..." : item.reply ? "Actualizar respuesta" : "Responder"}</button>
                  </form></>}
                </div>)}
                {order.menuBundles?.map((menu) => <p key={menu._id}>Menú completo: {menu.week} × {menu.quantity} · ${ (menu.price * menu.quantity).toFixed(2) }</p>)}
                <label>Actualizar estado <select value={order.status} onChange={(e) => changeOrderStatus(order._id, e.target.value)}>
                  {["recibido", "en preparación", "listo", "entregado"].map((status) => <option key={status} value={status}>{status}</option>)}
                </select></label>
              </div>
            </div>)}
            {!ordersLoading && orderPages > 1 && <div className="provider-orders-pagination">
              <button className="btn" type="button" disabled={orderPage === 1} onClick={() => setOrderPage((page) => page - 1)}>Ver página anterior</button>
              <span>Página {orderPage} de {orderPages}</span>
              <button className="btn" type="button" disabled={orderPage >= orderPages} onClick={() => setOrderPage((page) => page + 1)}>Ver siguiente página</button>
            </div>}
          </>}
        </section>}
      </main>
    </div>
  );
}
