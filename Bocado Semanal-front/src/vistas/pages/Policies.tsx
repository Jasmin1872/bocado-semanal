export default function Policies({ go }: { go: (page: string) => void }) {
  return <main className="page-wrap menu-page"><section className="panel">
    <h1>Políticas de Privacidad y Uso</h1>
    <p><strong>Bocado Semanal</strong></p>
    <h2>1. Privacidad de los datos</h2>
    <p>Bocado Semanal recopila información necesaria para el registro, inicio de sesión y funcionamiento de la plataforma, como nombre, correo electrónico, teléfono y datos relacionados con pedidos.</p>
    <p>En el caso de los proveedores, también se solicitan datos del negocio y documentos para revisar y validar sus cuentas.</p>
    <h2>2. Uso de la información</h2>
    <p>La información proporcionada se utiliza únicamente para administrar cuentas, mostrar menús, gestionar pedidos y permitir la comunicación entre clientes, proveedores y administradores.</p>
    <p>No se comercializan los datos personales de los usuarios.</p>
    <h2>3. Seguridad y pagos</h2>
    <p>Implementamos medidas de seguridad para proteger la información registrada. Sin embargo, ningún sistema digital está completamente libre de riesgos.</p>
    <p>Los pagos realizados dentro de Bocado Semanal son simulaciones con fines académicos. No se realizan cobros reales y no deben utilizarse datos bancarios auténticos.</p>
    <h2>4. Condiciones de uso</h2>
    <p>Los usuarios se comprometen a proporcionar información adecuada, utilizar la plataforma de manera responsable y respetar a los demás participantes.</p>
    <p>Los proveedores son responsables de mantener actualizada la información de sus negocios, platillos, precios y menús. Sus cuentas estarán sujetas a revisión administrativa.</p>
    <h2>5. Disponibilidad</h2>
    <p>Bocado Semanal es un proyecto académico en desarrollo. Algunas funciones pueden presentar cambios, interrupciones o limitaciones durante las pruebas.</p>
  </section><section className="policies-help"><div><p>¿TIENES DUDAS?</p><h2>Estamos para ayudarte</h2><p>Contáctanos si quieres conocer, corregir o solicitar la eliminación de tus datos.</p></div><button className="btn" type="button" onClick={() => go("ayuda")}>Ir a Contacto</button></section></main>;
}
