import type { CatalogProvider } from "../data/catalog";
import ProviderMenuStrip from "../components/ProviderMenuStrip";
import calendarIcon from "../../assets/calendar-icon.png";
import dishIcon from "../../assets/dish-icon.png";
import deliveryIcon from "../../assets/delivery-icon.png";

type Props = { providers: CatalogProvider[]; go: (page: string) => void; goDetail: (id: string) => void; goProvider: (id: string) => void };
export default function Home({ providers, go, goDetail, goProvider }: Props) {
  return (
    <main>
      <section className="home-hero">
        <img
          className="home-hero-image"
          src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1800&q=88"
          alt="Comidas preparadas en recipientes"
        />

        <div className="home-hero-overlay">
          <h1>
            <span>Bocado</span>
            <span>semanal</span>
          </h1>

          <p>
            La solución para esos días donde no tienes tiempo para cocinar.
          </p>

          <button
            className="btn primary hero-cta"
            onClick={() => go("menu")}
          >
            Ver menús
          </button>
        </div>
      </section>

      <div className="page-wrap home-content">
        <section className="panel home-showcase">
          <div className="how-it-works">
            <div className="section-heading">
              <h2>Cómo funciona</h2>
            </div>

            <div className="steps">
              <article className="step-item">
                <span className="step-icon"><img src={calendarIcon} alt="" /></span>
                <div>
                  <strong>1. Consulta el menú</strong>
                  <p>Descubre los platillos de cada semana.</p>
                </div>
              </article>

              <article className="step-item">
                <span className="step-icon"><img src={dishIcon} alt="" /></span>
                <div>
                  <strong>2. Elige tus platillos</strong>
                  <p>Revisa las opciones y su disponibilidad.</p>
                </div>
              </article>

              <article className="step-item">
                <span className="step-icon"><img src={deliveryIcon} alt="" /></span>
                <div>
                  <strong>3. Planea tu entrega</strong>
                  <p>Considera al menos 2 días hábiles de anticipación.</p>
                </div>
              </article>
            </div>
          </div>

          <div className="weekly-provider-list">
            <h2>Menús de esta semana</h2>

            <p className="weekly-introduction">
              En Bocado Semanal buscamos que tus comidas sean una experiencia única,
              por eso te presentamos diferentes menús, con diferentes platillos y sazones.
              <strong>Encuentra tu menú ideal.</strong>
            </p>

            {providers.map((provider) => (
              <ProviderMenuStrip
                key={provider.id}
                provider={provider}
                goProvider={goProvider}
                goDetail={goDetail}
              />
            ))}
            {providers.length === 0 && <p>No hay menús disponibles por ahora.</p>}

            <button
              className="btn"
              onClick={() => go("proveedores")}
            >
              Ver todos los proveedores
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
