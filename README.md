# NubeDoc — Terminal Graneles del Norte (TGN)

Repositorio de la aplicación web **NubeDoc**, conectada a Google Drive y Google Sheets mediante Google Apps Script.

## Archivos incluidos
- `index.html`: Aplicación completa (interfaz, filtros en cascada, modo diurno/nocturno, registro de usuario TGN, generación de códigos correlativos y conexión a Google Drive).
- `styles.css`: Hoja de estilos estática precompilada para producción (sin dependencias de Tailwind CDN).
- `Logo TGN_Color.png`: Logo oficial de TGN (debes agregarlo en la misma carpeta raíz).
- `vercel.json`: Configuración ligera para servir el sitio estático en Vercel.
- `Code.gs`: Script de Google Apps Script para conectar con Google Drive y Google Sheets.
- `bitacora_modificaciones.md`: Registro de requerimientos y estado del proyecto.

## Pasos para subir a GitHub y desplegar en Vercel
1. **Crear repositorio en GitHub:** Entra a GitHub y haz clic en *New repository* (p. ej. `nubedoc-tgn`). Elige *Public* o *Private* y créalo.
2. **Subir los archivos:** Haz clic en *Add file → Upload files*. Arrastra `index.html`, `styles.css`, `Logo TGN_Color.png`, `vercel.json` y este `README.md`. Haz clic en *Commit changes*.
3. **Desplegar en Vercel:** Entra a Vercel e inicia sesión con tu cuenta de GitHub. Haz clic en *Add New… → Project*. Selecciona tu repositorio `nubedoc-tgn` y haz clic en *Deploy* (no necesitas cambiar ningún comando de build).

En pocos segundos tendrás tu enlace público (por ejemplo `https://nubedoc-tgn.vercel.app`) con HTTPS activo para compartir con el equipo de TGN y probar la conexión con Google Drive sin bloqueos de `file:///`.
