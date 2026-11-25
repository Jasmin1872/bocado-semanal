import { useState } from "react";
import { useEffect, useRef } from "react";
import logo from "../../assets/logo.png";
import NotificationBell from "../../NotificationBell";

export function DemoNote() {
  return null;
}

export function Header({ page, go, cartCount, loggedIn, providerAccount, notificationCount }: any) {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const lastScrollY = useRef(0);
  const links = (providerAccount ? [
    ["proveedores", "Proveedores"],
    ["ayuda", "Contacto"]
  ] : [
    ["menu", "Menú"],
    ["proveedores", "Proveedores"],
    ["nosotros", "Nosotros"],
    ["ayuda", "Contacto"]
  ]);

  function navigate(id: string) {
    setOpen(false);
    go(id);
  }

  useEffect(() => {
    function handleScroll() {
      const currentScrollY = window.scrollY;
      if (currentScrollY < 20 || currentScrollY < lastScrollY.current) setHidden(false);
      else if (currentScrollY > lastScrollY.current) setHidden(true);
      lastScrollY.current = currentScrollY;
    }
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header className={hidden && !open ? "site-header header-hidden" : "site-header"}>
      <div className="site-header-inner">
        <button className="site-brand" onClick={() => navigate("inicio")}>
          <img src={logo} alt="Bocado Semanal" />
        </button>
        <button className="btn menu-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>Menú</button>
        <nav className={open ? "site-nav open" : "site-nav"}>
          {links.map(([id, label]) => (
            <button key={id} className={page === id ? "nav-link active" : "nav-link"} onClick={() => navigate(id)}>{label}</button>
          ))}
          {!providerAccount && <button className="nav-link" onClick={() => navigate("carrito")}>Carrito ({cartCount})</button>}
          {loggedIn && !providerAccount && <button className="nav-link" aria-label={`Notificaciones (${notificationCount})`} onClick={() => navigate("notificaciones")}><NotificationBell count={notificationCount} /></button>}
          <button className="nav-link nav-auth" onClick={() => navigate(loggedIn ? "cuenta" : "acceso")}>{loggedIn ? "Perfil" : "Ingresar / Registrarse"}</button>
          {providerAccount && <button className="nav-link nav-mode" onClick={() => navigate("modo-proveedor")}>Modo proveedor</button>}
        </nav>
      </div>
    </header>
  );
}

export function Footer({ go, providerAccount }: any) {
  if (providerAccount) return <footer className="site-footer"><div className="page-wrap footer-grid"><div className="footer-column"><h3>Bocado Semanal</h3><button onClick={() => go("proveedores")}>Proveedores</button><button onClick={() => go("ayuda")}>Contacto</button><button onClick={() => go("cuenta")}>Perfil</button><button onClick={() => go("modo-proveedor")}>Modo proveedor</button></div></div></footer>;
  return (
    <footer className="site-footer">
      <div className="page-wrap footer-grid">
        <button className="footer-brand" onClick={() => go("inicio")}>
          <img src={logo} alt="Bocado Semanal" />

        </button>

        <div className="footer-column">
          <h3>Bocado Semanal</h3>
          <button onClick={() => go("nosotros")}>Nosotros</button>
          <button onClick={() => go("menu")}>Menú</button>
          <button onClick={() => go("proveedores")}>Proveedores</button>
          <button onClick={() => go("ayuda")}>Contacto</button>
        </div>

        <div className="footer-column">
          <h3>Mantente al tanto</h3>
          <button onClick={() => go("ayuda")}>Contacto</button>
          <button onClick={() => go("pedidos")}>Mis pedidos</button>
          <button onClick={() => go("politicas")}>Políticas</button>
          <p className="footer-social-note">Instagram y TikTok próximamente.</p>
        </div>
      </div>

      
    </footer>
  );
}
