# Preparación para GitHub y Vercel

## Situación

Este directorio contiene el backend, el frontend en Bocado Semanal-front y la función de Vercel. Se propone un repositorio privado propio y un solo proyecto de Vercel con raíz en este directorio. No usar ni modificar el remoto anterior de la aplicación de tareas. El repositorio y el despliegue aún no se han creado.

La copia .backups contiene código sin dependencias ni archivos .env; no es una copia de la base de datos ni de sus credenciales. No se incluye en Git. Comprobar un respaldo independiente de MongoDB y conservar la clave de cifrado antes de cambiar configuraciones.

## Antes de subir

- Revisar los archivos que se agregarán y el historial antes de crear un repositorio privado. No subir .env, archivos de claves, copias de seguridad, node_modules, dist, dev-dist ni caché de npm.
- La contraseña de Atlas y la de administración compartidas durante las pruebas deben cambiarse por las personas autorizadas. Configurar un JWT_SECRET nuevo, aleatorio y de al menos 32 caracteres; no reutilizar el valor de ejemplo. No escribir secretos en el repositorio ni en el chat.
- No cambiar DOCUMENT_ENCRYPTION_KEY sin respaldo y migración: la clave actual es necesaria para descifrar documentos existentes.
- Confirmar con la persona responsable de Atlas una base de pruebas y el acceso de red necesario desde Vercel. Evitar datos personales reales en la vista previa.

## Vercel: entorno Preview

Crear un proyecto de Vercel desde el repositorio privado. Usar este directorio como raíz; vercel.json contiene la compilación, la salida del frontend y los rewrites. El frontend usa /api en el mismo origen salvo que se configure VITE_API_URL explícitamente.

Configurar en Vercel para Preview, sin poner valores en Git:

- MONGODB_URI: conexión de la base de pruebas.
- MONGODB_DB_NAME: nombre de la base de pruebas. Si se usa la base con documentos actuales, confirmar el nombre existente y la clave correcta.
- JWT_SECRET: clave aleatoria fuerte distinta del valor local anterior.
- DOCUMENT_ENCRYPTION_KEY: clave correspondiente a los documentos existentes, conservada como secreto.
- DEMO_PAYMENTS_ENABLED=true: habilita la pasarela exclusivamente simulada para la demostración.
- NODEJS_HELPERS=0: permite que Express y Multer reciban los cuerpos y archivos directamente.

Activar protección de acceso para Preview antes de compartir el enlace y confirmar desde un navegador privado que no es público. En el plan Hobby, la protección estándar no protege el dominio de producción. No promover a producción hasta finalizar las pruebas.

El límite de carga implementado es de 4 MB por solicitud; en el registro y la corrección de proveedor el total de archivos debe caber dentro de ese límite. Vercel limita el tamaño total de la solicitud y sus respuestas.

## Comprobaciones pendientes en el despliegue real

1. Abrir rutas directamente y recargar; comprobar manifiesto, instalación y service worker por HTTPS.
2. Verificar la conexión de Atlas, registro con tres documentos ficticios, aprobación y datos bancarios ficticios.
3. Probar menú, fotos, permisos, pago simulado, comentarios y notificaciones.
4. Probar en móvil y computadora la caché de imágenes, los borradores offline y la sincronización.
5. Confirmar límites de acceso, prevención de abuso y política de uso antes de admitir información real.

Las pruebas locales y la compilación no sustituyen una prueba del despliegue real en Vercel.
