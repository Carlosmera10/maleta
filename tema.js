// Aplica el modo claro u oscuro antes de pintar la página (evita un destello).
// Va en un archivo aparte porque la política de seguridad (CSP) no permite scripts dentro del HTML.
try {
  var t = JSON.parse(localStorage.getItem("equipaje_ui") || "{}").tema;
  if (t === "claro" || t === "oscuro") document.documentElement.dataset.tema = t;
} catch (e) {}
