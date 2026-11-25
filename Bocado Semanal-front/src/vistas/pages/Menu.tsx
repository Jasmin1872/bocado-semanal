import type { CatalogProvider } from "../data/catalog";
import ProviderMenuStrip from "../components/ProviderMenuStrip";

type Props = { providers: CatalogProvider[]; goDetail: (id: string) => void; goProvider: (id: string) => void };
export default function Menu({ providers, goDetail, goProvider }: Props) {
  return (
    <main className="page-wrap menu-page">
      <header className="menu-page-intro">
        <h1>Menú semanal</h1>
        <p>
          Explora los menús vigentes de nuestros proveedores y encuentra tu menú ideal.
        </p>
      </header>

      <section className="menu-provider-list">
        {providers.map((provider) => (
          <ProviderMenuStrip
            key={provider.id}
            provider={provider}
            goProvider={goProvider}
            goDetail={goDetail}
          />
        ))}
        {providers.length === 0 && <div className="panel">No hay menús disponibles por ahora.</div>}
      </section>
    </main>
  );
}
