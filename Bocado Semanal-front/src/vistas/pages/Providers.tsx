import CatalogImage from "../components/CatalogImage";
import type { CatalogProvider } from "../data/catalog";

type Props = { providers: CatalogProvider[]; go: (page: string) => void; goProvider: (id: string) => void };
export default function Providers({ providers, go, goProvider }: Props) {
  return (
    <main className="page-wrap providers-page">
      <header className="providers-intro">
        <h1>Nuestros proveedores</h1>
        <p>
          Conoce a quienes preparan cada menú semanal y encuentra el sabor que mejor se adapta a ti.
        </p>
      </header>

      <section className="providers-showcase">
        {providers.map((provider) => (
          <article className="provider-card" key={provider.id}>
            <div className="provider-card-image">{provider.hasLogo && <CatalogImage kind="providers" id={provider.id} version={provider.logoVersion} alt={`Logotipo de ${provider.name}`} />}</div>
            <div className="provider-card-copy">
              <p className="provider-card-kicker">MENÚ SEMANAL</p>
              <h2>{provider.name}</h2>
              <p>{provider.ratingCount ? `★ ${provider.rating} de 5 · ${provider.ratingCount} calificaciones` : "Sin calificaciones todavía"}</p>
              <p className="provider-card-description">{provider.description}</p>
              <p className="provider-card-meta">
                {[provider.city, provider.state].filter(Boolean).join(", ")}
              </p>
              <button className="btn primary" onClick={() => goProvider(provider.id)}>Ver perfil y menú</button>
            </div>
          </article>
        ))}
        {providers.length === 0 && <div className="panel">No hay proveedores con menús vigentes por ahora.</div>}
      </section>

      <section className="provider-join" aria-labelledby="provider-join-title">
        <div>
          <p className="provider-card-kicker">CRECE CON NOSOTROS</p>
          <h2 id="provider-join-title">¿Te interesa unirte a nuestro equipo?</h2>
          <p>
            Comparte tus menús semanales, conecta con nuevos clientes y forma parte de Bocado Semanal.
          </p>
        </div>
        <button className="btn primary" onClick={() => go("acceso")}>Regístrate como proveedor</button>
      </section>
    </main>
  );
}
