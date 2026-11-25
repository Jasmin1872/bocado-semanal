# Checkout académico de Bocado Semanal

La pasarela es una simulación; no realiza cobros ni conecta con PayPal o bancos. Acepta únicamente los identificadores ficticios de la especificación y no guarda números de tarjeta, CVV, vencimientos ni correos de prueba en los registros de pago. En producción la ruta se deshabilita salvo que `DEMO_PAYMENTS_ENABLED` se configure expresamente en `true`.

## Contrato

- `POST /api/checkout/quote`: con sesión autenticada, verifica los menús y precios vigentes y calcula el total por proveedor y general.
- `POST /api/checkout/simulate`: recibe `checkoutId`, método (`demo_card` o `demo_paypal`), datos ficticios y grupos de platillos. El servidor determina si se aprueba o rechaza; el cliente no envía el resultado. Recalcula el total y conserva una referencia generada en el servidor.
- `GET /api/checkout/result/:id`: permite al mismo usuario recuperar el resultado de un intento si se perdió la respuesta.

Una misma clave por usuario y contenido devuelve el mismo resultado. Solo los intentos aprobados crean pedidos `recibido` en la transacción de MongoDB. Los rechazos conservan el carrito. Se mantienen los campos y resultados antiguos para compatibilidad con registros previos. El intento sin respuesta conserva en la sesión únicamente su identificador y datos del carrito; al reintentar se consulta primero el resultado y, si no existe, se solicitan nuevamente los datos ficticios. No se almacenan en el navegador los números de tarjeta, CVV, vencimientos o correos ficticios.

## Pruebas ejecutadas

- Sintaxis de Node y `npm run build`: correctos.
- Atlas de pruebas: las tres tarjetas ficticias y los tres correos de la especificación aprobados.
- Tarjeta ajena, CVV incorrecto y correo ajeno: rechazados, sin crear pedidos.
- Cálculo desde el servidor con dos proveedores y verificación de precios modificados.
- Dos solicitudes simultáneas del mismo intento: una referencia y dos pedidos únicos, uno por proveedor.
- Recuperación del resultado y rechazo de acceso desde otra cuenta.
- Inspección de intentos almacenados: no contienen números ficticios, CVV, correos de prueba ni el objeto de credenciales.
- Los menús ficticios utilizados se dejaron en borrador. Se generaron pagos y pedidos simulados en la base de pruebas.

Quedan pendientes las pruebas visuales y de interacción en navegador y móvil, incluyendo desconexión durante el pago. El importe actual se calcula sumando precios individuales de platillos; la decisión sobre el precio de un menú completo sigue pendiente.