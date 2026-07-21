# PWA en Android — verificación de instalación

La app ya tiene toda la infraestructura de PWA lista (manifest, iconos, service worker, botón de instalación vía `beforeinstallprompt`). Lo único que no se puede validar desde este entorno de desarrollo es la instalación real en un dispositivo, porque requiere HTTPS público — estos son los pasos para comprobarlo manualmente.

## 1. Desplegar en Vercel (o cualquier host con HTTPS)

```bash
npm run build
```

Sube `dist/` a Vercel (o el hosting elegido). `beforeinstallprompt` de Chrome **no dispara en `http://localhost`** salvo casos especiales — necesita el sitio real en HTTPS.

## 2. Abrir en Chrome Android

1. Abre la URL desplegada en Chrome para Android.
2. Espera unos segundos a que cargue el acuario (el manifest y el service worker se registran en el primer `load`).
3. Debería aparecer el botón de instalar (ícono de descarga) en el HUD superior — es el mismo botón que ya existe en `FloatingHud`, se activa solo cuando el navegador dispara `beforeinstallprompt`.

Si no aparece:
- Menú ⋮ de Chrome → "Instalar aplicación" (algunos Android/Chrome no muestran el prompt automático pero sí la opción manual).
- Revisa `chrome://inspect` o DevTools remoto → pestaña **Application** → **Manifest**: debe listar sin errores, con los 3 íconos y `Installability: Yes`.

## 3. Instalar y abrir standalone

1. Tocar "Instalar" (o "Añadir a pantalla de inicio" desde el menú).
2. Abrir la app desde el ícono en la pantalla de inicio.
3. Confirmar que abre **sin la barra de direcciones de Chrome** (modo `standalone`) — si aparece la barra, revisar `display` en el manifest.

## 4. Probar offline

1. Con la app ya abierta una vez (para que el service worker cachee el shell + los modelos ya visitados).
2. Activar modo avión.
3. Reabrir la app desde el ícono — debe cargar el shell, el HUD y los Pokémon ya visitados sin pantalla en blanco.
4. Un Pokémon cuyo `.glb` nunca se descargó (offline desde el primer uso) puede no cargar — es esperado, cae al estado no-`ready` (ver `pokemon-honest-availability`).

## 5. Validar con Lighthouse

DevTools (desktop, simulando o contra el sitio desplegado) → pestaña **Lighthouse** → categoría **PWA** → Analyze. Revisar:
- Installable: ✅
- `manifest.webmanifest` válido, `id`/`lang`/`scope` presentes.
- Service worker registrado y controla la página.
- `start_url` responde 200.

## Checklist rápido (ya verificado en este repo, sin desplegar)

- [x] `manifest.webmanifest` generado con `name`, `short_name`, `icons` (192/512/512 maskable), `display: standalone`, `start_url: /`, `lang: es-MX`, `id`, `scope`.
- [x] Iconos reales en `public/icons/` con las dimensiones declaradas (192×192, 512×512 ×2).
- [x] `useInstallPrompt` escucha `beforeinstallprompt`, dispara el prompt real, detecta la instalación y oculta el botón después.
- [x] Service worker (`registerType: 'prompt'`) con toast de actualización ("Hay una nueva versión disponible" + botón Actualizar) sin recargar solo.
- [x] `runtimeCaching` con `CacheFirst` para `.glb` de Pokémon.
- [ ] Instalación real confirmada en un dispositivo Android — pendiente de deploy (pasos 1-3 de este documento).
