# 🧳 Mi maleta

App para el móvil que lleva la lista del equipaje y deja ir marcando lo que ya está en la maleta.

**Abrir e instalar:** https://carlosmera10.github.io/maleta/
En Chrome (Android): menú ⋮ → *Añadir a pantalla de inicio* / *Instalar app*. En Safari (iPhone): Compartir → *Añadir a pantalla de inicio*.

## Qué hace
- **Inicio en rejilla**: las categorías en mosaico con su anillo de progreso; tocas una y entras solo en ella (el botón atrás del móvil vuelve).
- Dentro de una categoría, los artículos se ven **en rejilla** (3 por fila). Toca para meterlo o sacarlo; **mantén pulsado para «esta vez no lo llevo»** (no cuenta en el progreso).
- En ⋯ › Ajustes puedes cambiar a **vista de lista**, donde se desliza → para meter y ← para «no lo llevo».
- **Ocultar lo que ya está en la maleta** (activado por defecto, en ⋯ › Ajustes): la lista se acorta sola y las categorías completas se recogen abajo.
- **Cabecera compacta**: al bajar se reduce a una barra fina con el porcentaje.
- **🔎 Revisión final** (botón bajo el progreso, o menú ⋯): todos los artículos que faltan de **todas** las categorías salen uno a uno en tarjetas a pantalla completa, como el repaso rápido de la despensa. Desliza → si ya está en la maleta, ← si aún falta, o usa los botones (también «No lo llevo»). ↶ deshace el último. Al terminar enseña lo que sigue faltando, agrupado por categoría, y deja repasarlo otra vez.
- Botones para saltar a la categoría anterior o siguiente.
- **🔄 Reiniciar** deja todo pendiente (también lo descartado) sin borrar la lista, con opción de deshacer.
- Menú ⋯ de cada categoría: meter todo, sacar todo, recuperar lo descartado, añadir, renombrar.
- **Subcategorías** dentro de cada categoría (p. ej. Electrónica › Auriculares › Nico), plegables, como en Workflowy. Se crean desde el ⋯ de la categoría o en modo edición.
- **✏️ Modo edición**: añadir, editar, borrar, mover entre categorías y ordenar artículos (↑ ↓) y categorías (◀ ▶), elegir icono y marcar como ⭐ importante.
- **⚙️ Ajustes** (menú ⋯): ocultar lo ya metido, rejilla o lista, **modo oscuro** (automático, claro u oscuro), celebraciones y **copia de seguridad** (guardar/cargar archivo JSON; en el móvil abre el menú de compartir para mandarla a Drive, WhatsApp…).
- **Celebraciones** al completar una categoría y al completar la maleta.
- Menú ⋯ general: ajustes, nueva categoría, editar categorías y restaurar la lista original.
- Funciona sin conexión. Los datos se guardan solo en el móvil (localStorage).

## Archivos
- `index.html`, `estilos.css`, `app.js`: la app.
- `lista.js`: la lista inicial (sacada de Workflowy). Solo se usa la primera vez o al restaurar.
- `tema.js`: aplica el modo claro u oscuro antes de pintar (va aparte por la política de seguridad).
- `sw.js`: funcionamiento sin conexión. Si cambias archivos, sube el número de `CACHE`.
- `pruebas/seguridad.cjs`: prueba automática de seguridad.

## Seguridad
Todas las apps de carlosmera10.github.io comparten el almacenamiento del navegador, así que esta app se protege también por las demás:
- **Sin código de terceros**, sin conexiones a internet (solo descarga sus propios archivos) y sin secretos.
- **Política de seguridad (CSP)** en `index.html`: solo se ejecutan los scripts propios (`script-src 'self'`) y no se puede conectar a ningún dominio. No hay scripts dentro del HTML, así que no hace falta mantener huellas SHA-256: si añades un script, ponlo en un archivo `.js` aparte.
- **Todo texto se muestra como texto** (`esc()`), y lo leído de `localStorage` o de una copia importada se limpia con `sanear()` (ids seguros, colores válidos, tipos y longitudes máximas; copias de más de 1 MB se rechazan).
- Solo usa sus claves `equipaje_v1` y `equipaje_ui`; nunca lee ni borra las de otras apps. La copia exportada solo lleva la lista.
- El service worker solo guarda y sirve archivos de la carpeta `/maleta/`.
- No se deja mostrar dentro de un marco de otra web.

**Pruebas:** `node pruebas/seguridad.cjs` (Node 18+ y Playwright). También se lanzan solas en GitHub (pestaña *Actions*) con cada cambio.
