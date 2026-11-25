
import { useState } from "react";
import type { FormEvent } from "react";
import {
  Link,
  useLocation,
  useNavigate
} from "react-router-dom";

import { api, setAuth } from "../api";
import { rememberAccount } from "../rememberAccount";
import { saveBrowserCredential } from "../browserCredentials";
import logo from "../assets/logo.png";

type Role = "cliente" | "proveedor";

const pasos = [
  "Crear acceso",
  "Información del negocio",
  "Domicilio",
  "Documentos y logotipo",
  "Revisar información"
];

export default function Register() {
  const nav = useNavigate();
  const location = useLocation();

  const role: Role =
    location.state?.role === "proveedor"
      ? "proveedor"
      : "cliente";

  // DATOS DE ACCESO
  const [name, setName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ETAPAS DEL REGISTRO
  const [step, setStep] = useState(1);
  const totalSteps = pasos.length;

  // DATOS DEL PROVEEDOR
  const [providerData, setProviderData] = useState({
    nombreNegocio: "",
    razonSocial: "",
    descripcionNegocio: "",
    rfc: "",

    domicilio: {
      calle: "",
      numeroExterior: "",
      numeroInterior: "",
      colonia: "",
      codigoPostal: "",
      ciudad: "",
      estado: ""
    },

    documentosFiscales: {
      constanciaSituacionFiscal: "",
      comprobanteDomicilio: ""
    },

    logo: ""
  });

  // ARCHIVOS DEL PROVEEDOR
  const [constanciaFiscal, setConstanciaFiscal] =
    useState<File | null>(null);

  const [comprobanteDomicilio, setComprobanteDomicilio] =
    useState<File | null>(null);

  const [logoNegocio, setLogoNegocio] =
    useState<File | null>(null);

  const [identificacion, setIdentificacion] = useState<File | null>(null);

  // PASO 1: VALIDAR ACCESO
  function validateAccess(): boolean {
    if (!name.trim() || !email.trim() || !password) {
      setError("Completa todos los campos obligatorios.");
      return false;
    }

    if (role === "proveedor" && (!lastName.trim() || !phone.trim())) {
      setError("Ingresa tus apellidos y teléfono.");
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email.trim())) {
      setError("Ingresa un correo electrónico válido.");
      return false;
    }

    if (password.length < 6) {
      setError(
        "La contraseña debe tener al menos 6 caracteres."
      );
      return false;
    }

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return false;
    }

    return true;
  }

  // PASO 2: VALIDAR NEGOCIO
  function validateBusiness(): boolean {
    const {
      nombreNegocio,
      razonSocial,
      descripcionNegocio,
      rfc
    } = providerData;

    if (
      !nombreNegocio.trim() ||
      !razonSocial.trim() ||
      !descripcionNegocio.trim() ||
      !rfc.trim()
    ) {
      setError("Completa todos los datos del negocio.");
      return false;
    }

    const rfcRegex =
      /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;

    if (!rfcRegex.test(rfc.trim().toUpperCase())) {
      setError("Ingresa un RFC con formato válido.");
      return false;
    }

    return true;
  }

  // PASO 3: VALIDAR DOMICILIO
  function validateAddress(): boolean {
    const {
      calle,
      numeroExterior,
      colonia,
      codigoPostal,
      ciudad,
      estado
    } = providerData.domicilio;

    if (
      !calle.trim() ||
      !numeroExterior.trim() ||
      !colonia.trim() ||
      !codigoPostal.trim() ||
      !ciudad.trim() ||
      !estado.trim()
    ) {
      setError(
        "Completa todos los campos obligatorios del domicilio."
      );
      return false;
    }

    if (!/^\d{5}$/.test(codigoPostal.trim())) {
      setError(
        "El código postal debe contener 5 dígitos."
      );
      return false;
    }

    return true;
  }

  // PASO 4: VALIDAR DOCUMENTOS
  function validateDocuments(): boolean {
    if (
      !constanciaFiscal ||
      !comprobanteDomicilio ||
      !identificacion
    ) {
      setError(
        "Debes adjuntar la constancia fiscal, " +
        "el comprobante de domicilio y la identificación oficial."
      );
      return false;
    }

    const allowedDocuments = [
      "application/pdf",
      "image/jpeg",
      "image/png"
    ];

    const allowedImages = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (
      !allowedDocuments.includes(constanciaFiscal.type) ||
      !allowedDocuments.includes(comprobanteDomicilio.type) ||
      !allowedDocuments.includes(identificacion.type)
    ) {
      setError(
        "Los documentos deben ser PDF, JPG o PNG."
      );
      return false;
    }

    if (logoNegocio && !allowedImages.includes(logoNegocio.type)) {
      setError(
        "El logotipo debe ser JPG, PNG o WEBP."
      );
      return false;
    }

    const maxSize = 4 * 1024 * 1024;

    if (
      constanciaFiscal.size > maxSize ||
      comprobanteDomicilio.size > maxSize ||
      identificacion.size > maxSize ||
      (logoNegocio && logoNegocio.size > maxSize)
    ) {
      setError(
        "Cada archivo debe pesar como máximo 4 MB."
      );
      return false;
    }

    if (constanciaFiscal.size + comprobanteDomicilio.size + identificacion.size + (logoNegocio?.size || 0) > maxSize) {
      setError("Los documentos y el logotipo no pueden superar 4 MB en conjunto.");
      return false;
    }

    if (
      constanciaFiscal.size === 0 ||
      comprobanteDomicilio.size === 0 ||
      identificacion.size === 0 ||
      (logoNegocio && logoNegocio.size === 0)
    ) {
      setError("Los archivos no pueden estar vacíos.");
      return false;
    }

    return true;
  }

  // AVANZAR ENTRE ETAPAS
  function nextStep() {
    setError("");

    if (step === 1 && !validateAccess()) {
      return;
    }

    if (step === 2 && !validateBusiness()) {
      return;
    }

    if (step === 3 && !validateAddress()) {
      return;
    }

    if (step === 4 && !validateDocuments()) {
      return;
    }

    setStep((current) =>
      Math.min(current + 1, totalSteps)
    );
  }

  // REGRESAR A ETAPA ANTERIOR
  function previousStep() {
    setError("");

    setStep((current) =>
      Math.max(current - 1, 1)
    );
  }

  // REGISTRO DE CLIENTES
  async function onSubmit(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    setError("");

    if (role === "proveedor") {
      if (!validateAccess()) { setStep(1); return; }
      if (!validateBusiness()) { setStep(2); return; }
      if (!validateAddress()) { setStep(3); return; }
      if (!validateDocuments()) { setStep(4); return; }

      const form = new FormData();
      form.append("data", JSON.stringify({ name, lastName, phone, email, password, providerData }));
      form.append("identificacion", identificacion!);
      form.append("constanciaFiscal", constanciaFiscal!);
      form.append("comprobanteDomicilio", comprobanteDomicilio!);
      if (logoNegocio) form.append("logo", logoNegocio);
      setLoading(true);
      try {
        const { data } = await api.post("/auth/register-provider", form);
        sessionStorage.setItem("token", data.token);
        setAuth(data.token);
      rememberAccount(data.user);
      void saveBrowserCredential(email.trim(), password, data.user?.name || email.trim());
        nav("/proveedor");
      } catch (err: any) {
        setError(err?.response?.data?.message || "Error al registrar la cuenta");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!validateAccess()) {
      return;
    }

    setLoading(true);

    try {
      const { data } = await api.post(
        "/auth/register",
        {
          name: name.trim(),
          email: email.trim(),
          password,
          role: "cliente"
        }
      );

      sessionStorage.setItem("token", data.token);
      setAuth(data.token);
      rememberAccount(data.user);
      void saveBrowserCredential(email.trim(), password, data.user?.name || email.trim());

      nav(location.state?.returnTo === "/vista-principal/carrito" ? "/vista-principal/carrito" : "/vista-principal");
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
        "Error al registrar la cuenta"
      );
    } finally {
      setLoading(false);
    }
  }

  // INTERFAZ
  return (
    <div className="auth-wrap">
      <div className="card">

        {/* ENCABEZADO */}
        <div className="brand">
          <img
            src={logo}
            alt="Bocado Semanal"
            className="logo-img"
          />

          <h2>
            {role === "proveedor"
              ? "Crear cuenta de proveedor"
              : "Crear cuenta de cliente"}
          </h2>

          <p className="muted">
            {role === "proveedor"
              ? "Comienza a vender tus platillos en Bocado Semanal"
              : "Regístrate y descubre comida cerca de ti"}
          </p>
        </div>

        {/* PROGRESO DEL PROVEEDOR */}
        {role === "proveedor" && (
          <div className="register-progress">
            <p className="muted">
              Paso {step} de {totalSteps}
            </p>

            <progress
              value={step}
              max={totalSteps}
              style={{ width: "100%" }}
            />

            <h3>{pasos[step - 1]}</h3>
          </div>
        )}

        {/* FORMULARIO */}
        <form
          className="form"
          onSubmit={onSubmit}
          noValidate
        >

          {/* PASO 1: CREAR ACCESO */}
          {(role === "cliente" || step === 1) && (
            <>
              <label htmlFor="register-name">
                Nombre
              </label>
              <input
                id="register-name"
                type="text"
                value={name}
                onChange={(e) =>
                  setName(e.target.value)
                }
                placeholder="Tu nombre"
                autoComplete="name"
                required
              />

              {role === "proveedor" && (
                <>
                  <label htmlFor="register-lastname">Apellidos</label>
                  <input id="register-lastname" value={lastName} onChange={(e) => setLastName(e.target.value)} autoComplete="family-name" required />
                  <label htmlFor="register-phone">Teléfono</label>
                  <input id="register-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required />
                </>
              )}

              <label htmlFor="register-email">
                Correo electrónico
              </label>
              <input
                id="register-email"
                type="email"
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
                placeholder="tucorreo@dominio.com"
                autoComplete="email"
                required
              />

              <label htmlFor="register-password">
                Contraseña
              </label>
              <input
                id="register-password"
                type="password"
                value={password}
                onChange={(e) =>
                  setPassword(e.target.value)
                }
                placeholder="Mínimo 6 caracteres"
                autoComplete="new-password"
                required
              />

              <label htmlFor="register-confirm">
                Confirmar contraseña
              </label>
              <input
                id="register-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(e.target.value)
                }
                placeholder="Repite tu contraseña"
                autoComplete="new-password"
                required
              />
            </>
          )}

          {/* PASO 2: INFORMACIÓN DEL NEGOCIO */}
          {role === "proveedor" && step === 2 && (
            <>
              <label htmlFor="nombreNegocio">
                Nombre del negocio
              </label>
              <input
                id="nombreNegocio"
                type="text"
                placeholder="Ej. Cocina de Ana"
                value={providerData.nombreNegocio}
                onChange={(e) =>
                  setProviderData((prev) => ({
                    ...prev,
                    nombreNegocio: e.target.value
                  }))
                }
                required
              />

              <label htmlFor="razonSocial">
                Razón social
              </label>
              <input
                id="razonSocial"
                type="text"
                placeholder="Nombre o razón social"
                value={providerData.razonSocial}
                onChange={(e) =>
                  setProviderData((prev) => ({
                    ...prev,
                    razonSocial: e.target.value
                  }))
                }
                required
              />

              <label htmlFor="descripcionNegocio">
                Descripción del negocio
              </label>
              <textarea
                id="descripcionNegocio"
                placeholder="Cuéntanos qué tipo de comida preparas"
                value={providerData.descripcionNegocio}
                onChange={(e) =>
                  setProviderData((prev) => ({
                    ...prev,
                    descripcionNegocio: e.target.value
                  }))
                }
                rows={3}
                required
              />

              <label htmlFor="rfc">RFC</label>
              <input
                id="rfc"
                type="text"
                placeholder="Ingresa tu RFC"
                value={providerData.rfc}
                onChange={(e) =>
                  setProviderData((prev) => ({
                    ...prev,
                    rfc: e.target.value.toUpperCase()
                  }))
                }
                maxLength={13}
                required
              />
            </>
          )}

          {/* PASO 3: DOMICILIO */}
          {role === "proveedor" && step === 3 && (
            <>
              {([
                ["calle", "Calle", "Nombre de la calle"],
                ["numeroExterior", "Número exterior", "Ej. 123"],
                ["numeroInterior", "Número interior (opcional)", "Ej. 2B"],
                ["colonia", "Colonia", "Nombre de la colonia"],
                ["codigoPostal", "Código postal", "Ej. 45000"],
                ["ciudad", "Ciudad", "Nombre de la ciudad"],
                ["estado", "Estado", "Ej. Jalisco"]
              ] as const).map(
                ([campo, etiqueta, ejemplo]) => (
                  <div key={campo}>
                    <label htmlFor={campo}>
                      {etiqueta}
                    </label>

                    <input
                      id={campo}
                      type="text"
                      placeholder={ejemplo}
                      value={
                        providerData.domicilio[campo]
                      }
                      onChange={(e) =>
                        setProviderData((prev) => ({
                          ...prev,
                          domicilio: {
                            ...prev.domicilio,
                            [campo]: e.target.value
                          }
                        }))
                      }
                    />
                  </div>
                )
              )}
            </>
          )}

          {/* PASO 4: DOCUMENTOS Y LOGOTIPO */}
          {role === "proveedor" && step === 4 && (
            <>
              <p className="muted">
                Adjunta los documentos del negocio.
                Asegúrate de que sean legibles y estén
                actualizados.
              </p>

              <label htmlFor="identificacion">Identificación oficial vigente</label>
              <input id="identificacion" type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setIdentificacion(e.target.files?.[0] ?? null)} />
              {identificacion && <p className="muted">Archivo: {identificacion.name}</p>}

              <label htmlFor="constanciaFiscal">
                Constancia de situación fiscal
              </label>

              <input
                id="constanciaFiscal"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) =>
                  setConstanciaFiscal(
                    e.target.files?.[0] ?? null
                  )
                }
              />

              {constanciaFiscal && (
                <p className="muted">
                  Archivo: {constanciaFiscal.name}
                </p>
              )}

              <label htmlFor="comprobanteDomicilio">
                Comprobante de domicilio
              </label>

              <input
                id="comprobanteDomicilio"
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) =>
                  setComprobanteDomicilio(
                    e.target.files?.[0] ?? null
                  )
                }
              />

              {comprobanteDomicilio && (
                <p className="muted">
                  Archivo: {comprobanteDomicilio.name}
                </p>
              )}

              <label htmlFor="logoNegocio">
                Logotipo del negocio (opcional)
              </label>

              <input
                id="logoNegocio"
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                onChange={(e) =>
                  setLogoNegocio(
                    e.target.files?.[0] ?? null
                  )
                }
              />

              {logoNegocio && (
                <p className="muted">
                  Imagen: {logoNegocio.name}
                </p>
              )}
            </>
          )}

          {/* PASO 5: REVISIÓN FINAL */}
          {role === "proveedor" && step === 5 && (
            <div className="register-review">
              <p className="muted">Revisa tus datos antes de crear tu cuenta.</p>

              <div className="review-section">
                <h4>Datos de acceso</h4>
                <p><strong>Nombre:</strong> {name}</p>
                <p><strong>Apellidos:</strong> {lastName}</p>
                <p><strong>Teléfono:</strong> {phone}</p>
                <p><strong>Correo:</strong> {email}</p>
                <button type="button" className="change-role" onClick={() => setStep(1)}>Editar acceso</button>
              </div>

              <div className="review-section">
                <h4>Información del negocio</h4>
                <p><strong>Negocio:</strong> {providerData.nombreNegocio}</p>
                <p><strong>Razón social:</strong> {providerData.razonSocial}</p>
                <p><strong>Descripción:</strong> {providerData.descripcionNegocio}</p>
                <p><strong>RFC:</strong> {providerData.rfc}</p>
                <button type="button" className="change-role" onClick={() => setStep(2)}>Editar negocio</button>
              </div>

              <div className="review-section">
                <h4>Domicilio</h4>
                <p>{providerData.domicilio.calle} {providerData.domicilio.numeroExterior} {providerData.domicilio.numeroInterior}</p>
                <p>{providerData.domicilio.colonia}, C.P. {providerData.domicilio.codigoPostal}</p>
                <p>{providerData.domicilio.ciudad}, {providerData.domicilio.estado}</p>
                <button type="button" className="change-role" onClick={() => setStep(3)}>Editar domicilio</button>
              </div>

              <div className="review-section">
                <h4>Documentos y logotipo</h4>
                <p><strong>Identificación oficial:</strong> {identificacion?.name}</p>
                <p><strong>Constancia fiscal:</strong> {constanciaFiscal?.name}</p>
                <p><strong>Comprobante de domicilio:</strong> {comprobanteDomicilio?.name}</p>
                <p><strong>Logotipo:</strong> {logoNegocio?.name || "No adjuntado"}</p>
                <button type="button" className="change-role" onClick={() => setStep(4)}>Editar archivos</button>
              </div>
            </div>
          )}

          {/* MENSAJES DE ERROR */}
          {error && (
            <div className="alert" role="alert">
              {error}
            </div>
          )}

          {/* BOTONES DEL FORMULARIO */}
          {role === "proveedor" ? (
            <>
              {step > 1 && (
                <button
                  type="button"
                  className="btn"
                  onClick={previousStep}
                >
                  Anterior
                </button>
              )}

              {step === totalSteps ? (
                <button type="submit" className="btn primary" disabled={loading}>
                  {loading ? "Creando cuenta..." : "Crear cuenta"}
                </button>
              ) : (
                <button type="button" className="btn primary" onClick={nextStep}>Continuar</button>
              )}
            </>
          ) : (
            <button
              type="submit"
              className="btn primary"
              disabled={loading}
            >
              {loading
                ? "Creando cuenta..."
                : "Crear cuenta"}
            </button>
          )}
        </form>

        {/* ENLACE DE INICIO DE SESIÓN */}
        <div className="footer-links">
          <span className="muted">
            ¿Ya tienes cuenta?
          </span>

          <Link to="/login" state={{ role, returnTo: location.state?.returnTo === "/vista-principal/carrito" ? "/vista-principal/carrito" : undefined }} className="link">
            Iniciar sesión
          </Link>
        </div>

      </div>
    </div>
  );
}
