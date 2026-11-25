# Pruebas PWA de Bocado Semanal

Fecha: 21 de noviembre de 2026. Rama: pwa-bocado-20261121.

| ID | Comprobación | Resultado |
|---|---|---|
| PWA-01 | Manifiesto, nombre, iconos y service worker | Compilación correcta; la página, el manifiesto generado y /sw.js responden 200. Falta inspección en navegador. |
| PWA-02 | Instalación y apertura desde icono | Pendiente de probar en el navegador. |
| PWA-03 | Abrir sin red después de visitar la aplicación | Implementado; pendiente de comprobar desconectando el navegador. |
| PWA-04 | Último catálogo público sin red con fecha | Implementado con IndexedDB; pendiente de prueba visual y reconexión. |
| PWA-05 | No confirmar pedidos sin red | Comprobación implementada; pendiente de prueba visual. |
| PWA-06 | Sincronización de operaciones | La cola /tasks solo se utiliza en /hola, no en el comercio. No se agregó escritura offline. La cola heredada requiere revisión si vuelve a utilizarse. |
| PWA-07 | Avisos de escritorio | El usuario confirmó que el aviso de prueba se mostró en Windows en los perfiles de cliente y proveedor. Pendiente comprobar avisos generados por pedidos y respuestas reales de prueba. No son push remoto. |
| API-01 | Sesión y roles | Validación de sesión y rol añadida en las rutas protegidas; pendientes pruebas de expiración y permisos. |
| API-02 | Menús de 3 a 5 platillos | Probados anteriormente con datos ficticios; repetir recorrido completo en la versión actual. |
| API-03 | Pedido simulado | Probado anteriormente con datos ficticios; repetir recorrido completo en la versión actual. |
| QA-01 | Compilación | npm run build completado; no sustituye pruebas de instalación o desconexión. |

Los archivos heredados public/manifest.json, public/index.html y public/service-worker.js se conservan. La página compilada referencia manifest.webmanifest y registra /sw.js; el worker manual no se registra desde la entrada actual y se excluye de la precaché. No se borró código heredado.

El catálogo guardado puede estar desactualizado y sus imágenes solo se guardan si se han cargado previamente. No se guardan documentos privados, datos bancarios ni pedidos para sincronización offline. Los pedidos necesitan una respuesta del servidor. Los avisos locales solo se consultan mientras una pestaña de la aplicación está abierta; no hay avisos con la aplicación cerrada.