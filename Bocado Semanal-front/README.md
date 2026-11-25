# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.

## Bocado Semanal: ejecución y PWA

En el frontend, ejecutar `npm install`, `npm run dev`, `npm run build` o `npm run preview` según la etapa. La variable de configuración del frontend es `VITE_API_URL`. El backend requiere `PORT`, `MONGODB_URI`, `JWT_SECRET` y `DOCUMENT_ENCRYPTION_KEY` en su entorno; no colocar valores ni credenciales en este archivo.

El catálogo público puede mostrar la última copia guardada en IndexedDB cuando falla la conexión, con su fecha. Es información que puede estar desactualizada. La confirmación de pedidos necesita conexión y respuesta del servidor; no se envían pedidos desde la cola de tareas heredada. Las notificaciones locales requieren permiso del navegador y una pestaña abierta; no son push remoto. El detalle y estado de pruebas se encuentra en `PWA-PRUEBAS.md`.