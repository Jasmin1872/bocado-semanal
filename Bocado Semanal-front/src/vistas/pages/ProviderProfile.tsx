import { useState } from "react";
import { formatPrice } from "../data/catalog";
import CatalogImage from "../components/CatalogImage";
import defaultDishImage from "../../assets/provider-next-menu-icon.png";
import type { CatalogProvider, CatalogMenu } from "../data/catalog";

type Props = { providerAccount: boolean; provider: CatalogProvider; providers: CatalogProvider[]; go: (page: string) => void; goDetail: (id: string) => void; addMenuToCart: (menu: CatalogMenu, provider: CatalogProvider) => string };
export default function ProviderProfile({ provider, providers, go, goDetail, addMenuToCart, providerAccount }: Props) {
  const [error, setError] = useState("");
  const [added, setAdded] = useState("");
  const recommendations = providers.filter((item) => item.id !== provider.id);
  return <main className="page-wrap provider-profile-page">
    <section className="provider-profile-layout">
      <div className="provider-profile-copy">
        <button className="btn provider-back" onClick={() => go("proveedores")}>← Volver a proveedores</button>
        <p className="section-kicker">PERFIL DE PROVEEDOR</p><h1>{provider.name}</h1>
        <p>{provider.ratingCount ? `★ ${provider.rating} de 5 · ${provider.ratingCount} calificaciones` : "Sin calificaciones todavía"}</p>
        <p className="provider-profile-bio">{provider.description}</p>
        {(provider.city || provider.state) && <div className="provider-profile-info"><p><strong>Ubicación</strong><span>{[provider.city, provider.state].filter(Boolean).join(", ")}</span></p></div>}
      </div>
      <div className="provider-profile-image">{provider.hasLogo ? <CatalogImage kind="providers" id={provider.id} version={provider.logoVersion} alt={`Logotipo de ${provider.name}`} /> : <span>Sin logotipo</span>}</div>
    </section>
    <section className="provider-profile-menu">
      <header><p className="section-kicker">PLATILLOS DISPONIBLES</p><h2>Menú semanal</h2></header>
      {provider.menus.map((menu) => <div className="provider-profile-menu-item" key={menu.id}>
        <div className="provider-profile-menu-heading"><h3>{menu.week}</h3>
        {menu.complete !== false && menu.dishes.length > 0 && <button className="btn provider-order-menu" type="button" disabled={providerAccount} onClick={() => { const issue = addMenuToCart(menu, provider); setError(issue); setAdded(issue ? "" : menu.id); }}>Ordenar menú</button>}</div>
        {typeof menu.price === "number" && <p>Precio del menú completo: {formatPrice(menu.price)}</p>}
        {error && <p role="alert">{error}</p>}
        {added === menu.id && !error && <p role="status">Menú agregado al carrito.</p>}
        {menu.dishes.length === 0 && <p>No hay platillos disponibles en este menú.</p>}
        <div className="meal-list">{menu.dishes.map((meal) => <article className="meal-card" key={meal.id}>
          {meal.hasPhoto ? <CatalogImage kind="dishes" id={meal.id} version={meal.photoVersion} alt={meal.name} /> : <img className="default-dish-image" src={defaultDishImage} alt="Sin foto del platillo" />}
          <div className="meal-content"><strong>{meal.name}</strong><p>{formatPrice(meal.price)}</p><button className="btn primary" onClick={() => goDetail(meal.id)}>Ver platillo</button></div>
        </article>)}</div>
      </div>)}
    </section>
    {recommendations.length > 0 && <section className="provider-recommendations">
      <header><p className="section-kicker">SIGUE EXPLORANDO</p><h2>Otros proveedores</h2></header>
      <div className="provider-recommendation-grid">{recommendations.map((item) => <article className="provider-recommendation-card" key={item.id}>
        {item.hasLogo && <CatalogImage kind="providers" id={item.id} version={item.logoVersion} alt={`Logotipo de ${item.name}`} />}
        <div><h3>{item.name}</h3><button className="btn" onClick={() => go(`perfil-proveedor/${item.id}`)}>Ver proveedor</button></div>
      </article>)}</div>
    </section>}
  </main>;
}
