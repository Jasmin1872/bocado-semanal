import { useState } from "react";
import type { FormEvent } from "react";
import { api } from "../../api";
import { faq } from "../data/demo";

export default function Help() {
  const [name, setName] = useState("");

  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");

  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending) return;
    setSending(true); setResult(""); setError("");
    try {
      await api.post("/contact", { name, message });
      setName(""); setMessage("");
      setResult("Tu mensaje se guardó correctamente.");
    } catch (err: any) { setError(err?.response?.data?.message || "No fue posible guardar tu mensaje. Inténtalo de nuevo."); }
    finally { setSending(false); }
  }
  return (
    <main className="page-wrap contact-page">
      <section className="contact-shell">
      <div className="contact-hero">
        <div className="contact-intro">
          <p className="section-kicker">ESTAMOS PARA AYUDARTE</p>
          <h1>Hablemos.</h1>
          <p>
            ¿Tienes dudas sobre un menú, un proveedor o cómo funciona Bocado Semanal?
            Déjanos tu mensaje y te orientaremos.
          </p>

        </div>
        <div className="contact-form-wrap">
          <h2>Envíanos tu mensaje</h2>
          {!sessionStorage.getItem("token") && <p>Si deseas recibir la respuesta en tu buzón, inicia sesión antes de enviar el mensaje.</p>}
          <form className="view-form" onSubmit={send}>
            <label htmlFor="contact-name">Nombre</label>
            <input id="contact-name" placeholder="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required />
            <label htmlFor="contact-message">Mensaje</label>
            <textarea id="contact-message" placeholder="¿En qué podemos ayudarte?" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} required />
            <button className="btn" type="submit" disabled={sending}>{sending ? "Enviando..." : "Enviar mensaje"}</button>
            {result && <p role="status">{result}</p>}
            {error && <p role="alert">{error}</p>}
          </form>
        </div>
      </div>

      <div className="contact-faq">
        <header>
          <p className="section-kicker">RESUELVE TUS DUDAS</p>
          <h2>Preguntas frecuentes</h2>
        </header>
        {faq.map((item, index) => (
          <details key={item.question} open={index === 0}>
            <summary>{item.question}</summary>
            <p>{item.answer}</p>
          </details>
        ))}
      </div>
      </section>
    </main>
  );
}
