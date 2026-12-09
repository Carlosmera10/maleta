# 🧳 Mi maleta

App para el móvil que lleva la lista del equipaje y deja ir marcando lo que ya está en la maleta.

**Abrir e instalar:** https://carlosmera10.github.io/maleta/
En Chrome (Android): menú ⋮ → *Añadir a pantalla de inicio* / *Instalar app*. En Safari (iPhone): Compartir → *Añadir a pantalla de inicio*.

## Qué hace
- Categorías con icono, color, contador y barra de progreso (Ropa, Aseo, Electrónica, Documentos, Otros, Playa y piscina, Koko, Antes de salir).
- Toca un artículo para meterlo o sacarlo de la maleta. Filtros: Todo · Pendiente · En la maleta.
- **🔄 Reiniciar** deja todo pendiente sin borrar la lista (con opción de deshacer).
- Menú ⋯ de cada categoría: meter todo, sacar todo, añadir, renombrar.
- **✏️ Modo edición**: añadir, editar, borrar, mover entre categorías y ordenar (↑ ↓) artículos y categorías, elegir icono y marcar como ⭐ importante.
- Menú ⋯ general: copia de seguridad (guardar/cargar JSON) y restaurar la lista original.
- Funciona sin conexión. Los datos se guardan solo en el móvil (localStorage).

## Archivos
- `index.html`, `estilos.css`, `app.js`: la app.
- `lista.js`: la lista inicial (sacada de Workflowy). Solo se usa la primera vez o al restaurar.
- `sw.js`: funcionamiento sin conexión. Si cambias archivos, sube el número de `CACHE`.
