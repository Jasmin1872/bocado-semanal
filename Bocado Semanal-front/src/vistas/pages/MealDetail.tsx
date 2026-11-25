import { useState } from "react";
import { formatPrice } from "../data/catalog";
import CatalogImage from "../components/CatalogImage";
import type { CatalogDish, CatalogProvider } from "../data/catalog";
import ingredientsIcon from "../../assets/ingredients-icon.png";
import defaultDishImage from "../../assets/provider-next-menu-icon.png";

type Props = { providerAccount: boolean; meal: CatalogDish; provider: CatalogProvider; go: (page: string) => void; goProvider: (id: string) => void; addToCart: (meal: CatalogDish, provider: CatalogProvider, quantity: number, comment: string) => string };
export default function MealDetail({ meal, provider, go, goProvider, addToCart, providerAccount }: Props) {
  const [quantity, setQuantity] = useState(1);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [added, setAdded] = useState(false);
  const otherMeals = provider.menus.flatMap((menu) => menu.dishes).filter((item, index, all) => item.id !== meal.id && all.findIndex((other) => other.id === item.id) === index);
  function order() {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) { setError("Indica entre 1 y 99 porciones."); return; }
    const issue = addToCart(meal, provider, quantity, comment.trim());
    if (issue) { setError(issue); return; }
    setError(""); setAdded(true);
  }
  return <main className="page-wrap meal-detail-page">
    <button className="btn meal-detail-back" onClick={() => go("menu")}>← Volver al menú</button>
    <section className="meal-detail-hero">
      <div className="meal-detail-intro"><p className="section-kicker">DESCRIPCIÓN DEL PLATILLO</p><h1>{meal.name}</h1><div className="meal-detail-divider" /><p>{meal.description}</p><p className="meal-detail-advance-note"><strong>Nota:</strong> Pedido sujeto a un mínimo de 2 días hábiles de anticipación.</p></div>
      <div className="meal-detail-image">{meal.hasPhoto ? <CatalogImage kind="dishes" id={meal.id} version={meal.photoVersion} alt={meal.name} /> : <img className="default-dish-image" src={defaultDishImage} alt="Sin foto del platillo" />}</div>
    </section>
    <section className="meal-detail-data">
      <article><span>PRECIO</span><strong>{formatPrice(meal.price)}</strong></article>
      <article><span>DISPONIBILIDAD</span><strong>Disponible</strong></article>
      <article><span>PROVEEDOR</span><button className="text-button" onClick={() => goProvider(provider.id)}>{provider.name}</button></article>
    </section>
    <section className="meal-detail-ingredients">
      <div><p className="section-kicker">INFORMACIÓN DEL PLATILLO</p><h2>Ingredientes</h2><p>{meal.ingredients?.trim() || "El proveedor aún no ha indicado los ingredientes."}</p></div>
      <div className="meal-detail-order-panel">
        <label htmlFor="meal-comment">Comentarios para el proveedor</label>
        <textarea id="meal-comment" value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} placeholder="Ej. sin cebolla, poca salsa..." />
        <div className="meal-detail-order-actions"><label htmlFor="meal-quantity">Porciones:</label><input id="meal-quantity" type="number" min="1" max="99" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} /></div>
        <img src={ingredientsIcon} alt="" aria-hidden="true" />
        {error && <p role="alert">{error}</p>}{added && !error && <p role="status">Platillo agregado al carrito.</p>}
        <button className="btn" disabled={providerAccount} onClick={order}>Pedir platillo</button>
      </div>
    </section>
    {otherMeals.length > 0 && <section className="meal-detail-menu">
      <header><p className="section-kicker">{provider.name.toUpperCase()}</p><h2>Conoce el menú</h2><p>Explora los otros platillos disponibles de este proveedor.</p></header>
      <div className="meal-detail-menu-grid">{otherMeals.map((item) => <article key={item.id}>
        {item.hasPhoto ? <CatalogImage kind="dishes" id={item.id} version={item.photoVersion} alt={item.name} /> : <img className="default-dish-image" src={defaultDishImage} alt="Sin foto del platillo" />}
        <div><h3>{item.name}</h3><p>{formatPrice(item.price)}</p><button className="btn" onClick={() => go(`detalle/${item.id}`)}>Ver platillo</button></div>
      </article>)}</div>
    </section>}
  </main>;
}
