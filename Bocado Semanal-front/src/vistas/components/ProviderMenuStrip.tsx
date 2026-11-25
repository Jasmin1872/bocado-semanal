import { useRef } from "react";
import { formatPrice } from "../data/catalog";
import CatalogImage from "./CatalogImage";
import defaultDishImage from "../../assets/provider-next-menu-icon.png";
import type { CatalogMenu, CatalogProvider } from "../data/catalog";

type Props = { provider: CatalogProvider; goProvider: (id: string) => void; goDetail: (id: string) => void };
function MenuCarousel({ menu, goDetail }: { menu: CatalogMenu; goDetail: (id: string) => void }) {
  const carouselRef = useRef<HTMLDivElement>(null);
  function scrollCarousel(direction: number) { carouselRef.current?.scrollBy({ left: direction * 340, behavior: "smooth" }); }
  return <>
    <div className="meal-carousel-toolbar"><p>{menu.week}</p></div>
    {menu.dishes.length === 0 ? <p>No hay platillos disponibles en este menú.</p> : <div className="meal-carousel-shell">
      <button className="carousel-control carousel-control-prev" type="button" onClick={() => scrollCarousel(-1)} aria-label="Ver platillos anteriores">←</button>
      <div className="meal-list meal-carousel" ref={carouselRef}>
        {menu.dishes.map((meal) => <article className="meal-card" key={meal.id}>
          {meal.hasPhoto ? <CatalogImage kind="dishes" id={meal.id} version={meal.photoVersion} alt={meal.name} /> : <img className="default-dish-image" src={defaultDishImage} alt="Sin foto del platillo" />}
          <div className="meal-content"><strong>{meal.name}</strong><p className="view-muted">{meal.description}</p><p>{formatPrice(meal.price)}</p><button className="btn primary" onClick={() => goDetail(meal.id)}>Ver platillo</button></div>
        </article>)}
      </div>
      <button className="carousel-control carousel-control-next" type="button" onClick={() => scrollCarousel(1)} aria-label="Ver más platillos">→</button>
    </div>}
  </>;
}

export default function ProviderMenuStrip({ provider, goProvider, goDetail }: Props) {
  return <section className="panel">
    <h3>{provider.name}</h3><p className="view-muted">{provider.description}</p>
    <button className="btn primary" onClick={() => goProvider(provider.id)}>Ver perfil</button>
    {provider.menus.slice(0, 1).map((menu) => <MenuCarousel key={menu.id} menu={menu} goDetail={goDetail} />)}
  </section>;
}
