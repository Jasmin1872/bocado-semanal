import { useState } from "react";

export default function Auth() {
  const [role, setRole] = useState("cliente");
  const [mode, setMode] = useState("entrar");

  return (
    <main className="page-wrap">
      <h1>¿Qué quieres hacer?</h1>
      <p className="view-muted">Elige el tipo de cuenta para visualizar su acceso.</p>
      <div className="view-actions">
        <button className="btn" onClick={() => setRole("cliente")} aria-pressed={role === "cliente"}>Quiero pedir comida</button>
        <button className="btn" onClick={() => setRole("proveedor")} aria-pressed={role === "proveedor"}>Quiero vender mis platillos</button>
      </div>
      <section className="panel">
        <div className="view-actions">
          <button className="btn" onClick={() => setMode("entrar")}>Iniciar sesión</button>
          <button className="btn" onClick={() => setMode("registrar")}>Crear cuenta</button>
        </div>
        <h2>{mode === "entrar" ? "Iniciar sesión" : "Crear cuenta"}</h2>
        <p>Vista de {role}. El formulario todavía no realiza registros.</p>
        <div className="view-form">
          {mode === "registrar" && <><label htmlFor="auth-name">Nombre</label><input id="auth-name" placeholder="Nombre completo" readOnly /></>}
          <label htmlFor="auth-email">Correo electrónico</label><input id="auth-email" placeholder="correo@ejemplo.com" readOnly />
          <label htmlFor="auth-password">Contraseña</label><input id="auth-password" type="password" placeholder="••••••••" readOnly />
          {role === "proveedor" && mode === "registrar" && <p>El registro de proveedores requerirá datos y documentos del negocio en una etapa posterior.</p>}
          <button className="btn" disabled>{mode === "entrar" ? "Entrar (demo)" : "Crear cuenta (demo)"}</button>
        </div>
      </section>
    </main>
  );
}
