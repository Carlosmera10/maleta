// Mi maleta: todo se guarda en este móvil (localStorage).
const CLAVE = "equipaje_v1";
const CLAVE_UI = "equipaje_ui";
const COLORES = ["#0ea5e9", "#a855f7", "#f97316", "#ef4444", "#22c55e", "#eab308", "#14b8a6", "#ec4899", "#6366f1", "#84cc16"];
const EMOJIS = ("🧳 🎒 👕 👔 👚 🎽 👖 🩳 🩲 🩱 👙 🧦 🧥 🧶 🥼 🤵 👗 😴 🧢 👒 🎩 🧣 🧤 🕶️ 👓 👟 🥾 🥿 👞 👠 🩴 🐊 🎗️ " +
  "🪥 🦷 🧴 🧼 🧽 🪒 🪮 💈 ✂️ 💄 🌸 🧻 🩹 💊 🤢 🌡️ 😬 " +
  "📱 📲 💻 🖥️ ⌨️ 🖱️ 🔌 🔋 🎧 📷 🤳 📺 📡 🎮 🕹️ ⌚ 📘 📖 💡 🏮 🔊 🤖 " +
  "🪪 🛂 ✈️ 🎫 🏨 📝 💶 💳 👛 🏥 🚗 🔑 🗝️ " +
  "☂️ 🎁 🃏 🧸 🪀 🛼 🛴 🚲 🔨 🧰 🪑 🧺 🛣️ 🏊 🤿 🏖️ 🪣 🛟 ⛱️ 🌞 " +
  "🦜 🌻 🪺 🥣 💉 🥛 🍂 🐶 🐱 " +
  "🏠 🅿️ 🥪 🥤 🍽️ 🗑️ 🔥 🚿 ⚡ ♨️ 📶 🪟 🐦 🚕 ⛽ 🧊 ⭐ ❤️ ✅ 📌").split(" ");

let datos;
let ui = { ocultar: true, articulos: "rejilla", tema: "auto", fiesta: true };   // articulos: "rejilla" | "lista"
let vista = null;        // null = inicio (rejilla); si no, id de la categoría abierta
let editando = false;
let verOcultos = false;  // «Mostrar» dentro de una categoría (solo mientras estás en ella)
let deshacer = null;

const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Subcategorías como en Workflowy: [categoría, icono, subcategoría, [[nombre antiguo, nombre nuevo], ...]]
const AGRUPAR = [
  ["Aseo", "🪥", "Cepillos de dientes", [["Cepillo de dientes Carlos", "Carlos"], ["Cepillo de dientes Mariola", "Mariola"], ["Cepillo de dientes Nico", "Nico"], ["Cepillo de dientes Carlota", "Carlota"]]],
  ["Electrónica", "💻", "Chromebooks", [["Chromebook Carlota", "Carlota"], ["Cargador Chromebook Carlota", "Cargador Carlota"], ["Chromebook Nico", "Nico"], ["Cargador Chromebook Nico", "Cargador Nico"]]],
  ["Electrónica", "🖱️", "Ordenadores con ratón", [["Ordenador Carlos", "Ordenador Carlos"], ["Ratón Carlos", "Ratón Carlos"], ["Ordenador Mariola", "Ordenador Mariola"], ["Ratón Mariola", "Ratón Mariola"]]],
  ["Electrónica", "🔌", "Cargadores", [["Cargadores de móviles", "Móviles"], ["Cargador del reloj", "Reloj"], ["Cargador de la tablet", "Tablet"], ["Cargador del eBook", "eBook"], ["Cargador del ordenador", "Ordenador"], ["Cargador ordenador Mariola", "Ordenador Mariola"], ["Cargador Nintendo DS", "Nintendo DS"]]],
  ["Electrónica", "🎧", "Auriculares", [["Auriculares Carlos", "Carlos"], ["Auriculares Mariola", "Mariola"], ["Auriculares Nico", "Nico"], ["Auriculares Carlota", "Carlota"]]],
  ["Antes de salir", "🔥", "Gas", [["Gas: apagar caldera", "Apagar caldera"], ["Gas: cerrar llave de paso", "Cerrar llave de paso"]]],
  ["Antes de salir", "🚿", "Agua", [["Agua: cerrar llave de paso", "Cerrar llave de paso"]]],
  ["Antes de salir", "⚡", "Electricidad", [["Electricidad: desenchufar nevera", "Desenchufar nevera"], ["Electricidad: apagar cuadro eléctrico", "Apagar cuadro eléctrico"]]]
];
function agrupar(d) {
  let n = 0;
  AGRUPAR.forEach(([cn, icono, nombre, pares]) => {
    const c = d.categorias.find(x => x.nombre === cn); if (!c) return;
    const items = pares.map(([viejo, nuevo]) => [c.items.find(i => i.nombre === viejo && !i.grupo), nuevo]).filter(x => x[0]);
    if (!items.length) return;
    const g = { id: uid(), nombre, icono };
    c.grupos.push(g); n++;
    items.forEach(([it, nuevo]) => { it.grupo = g.id; it.nombre = nuevo; });
  });
  return n;
}
// ---------- Seguridad: limpiar datos que vienen de fuera ----------
// Lo guardado en localStorage (lo comparten todas las apps de carlosmera10.github.io)
// y las copias importadas se tratan como datos no fiables: solo se quedan los campos
// conocidos, con su tipo, longitud máxima, ids seguros y colores válidos.
const MAX_IMPORT = 1024 * 1024;   // 1 MB es muchísimo para una lista de equipaje
const ID_OK = /^[A-Za-z0-9_-]{1,40}$/;
const COLOR_OK = /^#[0-9a-fA-F]{3,8}$/;
const txt = (v, max) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "").slice(0, max);
function sanear(d) {
  if (!d || typeof d !== "object" || !Array.isArray(d.categorias)) return null;
  const usados = new Set();
  const idSeguro = v => { let id = typeof v === "string" && ID_OK.test(v) && !usados.has(v) ? v : uid(); while (usados.has(id)) id = uid(); usados.add(id); return id; };
  const esObj = x => x && typeof x === "object" && !Array.isArray(x);
  const categorias = d.categorias.filter(esObj).slice(0, 200).map((c, ci) => {
    const mapa = {};
    const grupos = (Array.isArray(c.grupos) ? c.grupos : []).filter(esObj).slice(0, 200).map(g => {
      const id = idSeguro(g.id); if (typeof g.id === "string") mapa[g.id] = id;
      return { id, nombre: txt(g.nombre, 100) || "Subcategoría", icono: txt(g.icono, 16) || "📁", cerrado: g.cerrado === true };
    });
    const items = (Array.isArray(c.items) ? c.items : []).filter(esObj).slice(0, 2000).map(i => ({
      id: idSeguro(i.id), nombre: txt(i.nombre, 120) || "Sin nombre", icono: txt(i.icono, 16) || "📦", nota: txt(i.nota, 300),
      importante: i.importante === true, dentro: i.dentro === true, omitido: i.omitido === true,
      grupo: typeof i.grupo === "string" && Object.prototype.hasOwnProperty.call(mapa, i.grupo) ? mapa[i.grupo] : ""
    }));
    return { id: idSeguro(c.id), nombre: txt(c.nombre, 100) || "Categoría", icono: txt(c.icono, 16) || "🗂️",
      color: typeof c.color === "string" && COLOR_OK.test(c.color) ? c.color : COLORES[ci % COLORES.length], grupos, items };
  });
  return { version: d.version === 2 ? 2 : 1, categorias };
}

function normalizar(d) {
  let n = 0;
  d.categorias.forEach(c => { c.grupos = c.grupos || []; c.items.forEach(i => { i.grupo = i.grupo || ""; }); });
  if ((d.version || 1) < 2) { n = agrupar(d); d.version = 2; }
  return n;
}
function desdeOriginal() {
  const d = {
    version: 1,
    categorias: LISTA_ORIGINAL.map(([icono, nombre, items], i) => ({
      id: uid(), icono, nombre, color: COLORES[i % COLORES.length],
      grupos: [],
      items: items.map(([ic, n, imp, nota]) => ({ id: uid(), icono: ic, nombre: n, importante: !!imp, nota: nota || "", dentro: false, omitido: false, grupo: "" }))
    }))
  };
  normalizar(d);
  return d;
}
function cargar() {
  try {
    const u = JSON.parse(localStorage.getItem(CLAVE_UI)) || {};
    if (typeof u.ocultar === "boolean") ui.ocultar = u.ocultar;
    if (typeof u.fiesta === "boolean") ui.fiesta = u.fiesta;
    if (u.articulos === "lista" || u.articulos === "rejilla") ui.articulos = u.articulos;
    if (u.tema === "claro" || u.tema === "oscuro" || u.tema === "auto") ui.tema = u.tema;
    if (Number.isFinite(u.ultimaCopia)) ui.ultimaCopia = u.ultimaCopia;
  } catch (e) {}
  try {
    const d = sanear(JSON.parse(localStorage.getItem(CLAVE)));
    if (d) {
      const n = normalizar(d);
      if (n) { localStorage.setItem(CLAVE, JSON.stringify(d)); setTimeout(() => toast(`📁 He agrupado ${n} subcategorías como en Workflowy`), 600); }
      return d;
    }
  } catch (e) {}
  return desdeOriginal();
}
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); }
  catch (e) { toast("⚠️ No se ha podido guardar: el almacenamiento del navegador está lleno"); }
}
function guardarUi() { try { localStorage.setItem(CLAVE_UI, JSON.stringify(ui)); } catch (e) {} }
const copia = () => JSON.parse(JSON.stringify(datos));

// Cuentas: lo marcado como «no lo llevo» no cuenta.
function cuenta(items) {
  const activos = items.filter(i => !i.omitido);
  const dentro = activos.filter(i => i.dentro).length;
  return { n: activos.length, d: dentro, omit: items.length - activos.length, falta: activos.length - dentro };
}
const todos = () => datos.categorias.flatMap(c => c.items);
const todoDentro = () => { const t = cuenta(todos()); return t.n > 0 && t.falta === 0; };
const cat = id => datos.categorias.find(c => c.id === id);

// ---------- Navegación (el botón atrás del móvil vuelve al inicio) ----------
function abrirCategoria(id) {
  if (vista === id) return;
  vista = id;
  history.pushState({ cat: id }, "", "#" + id);
  window.scrollTo(0, 0);
  pintar();
}
function volver() {
  if (history.state && history.state.cat) history.back();
  else { vista = null; history.replaceState(null, "", location.pathname); pintar(); }
}
window.addEventListener("popstate", e => {
  if (rv && !(e.state && e.state.rev)) cerrarRevision();
  if (e.state && e.state.rev) return;
  vista = e.state && e.state.cat && cat(e.state.cat) ? e.state.cat : null;
  if ($("#hoja").open) $("#hoja").close();
  window.scrollTo(0, 0);
  pintar();
});

// ---------- 5 · Cabecera compacta ----------
let compacto = false;
window.addEventListener("scroll", () => {
  const y = window.scrollY;
  // Solo se encoge si la página es bastante larga; si no, al encogerse dejaría de haber scroll y parpadearía.
  const sobra = document.documentElement.scrollHeight - window.innerHeight;
  const nuevo = compacto ? y > 20 : (y > 90 && sobra > 260);
  if (nuevo !== compacto) { compacto = nuevo; document.body.classList.toggle("compacto", compacto); }
}, { passive: true });

// ---------- Pintar ----------
let vistaPintada = null;
function pintar() {
  if (vista && !cat(vista)) vista = null;
  if (vista !== vistaPintada) { verOcultos = false; vistaPintada = vista; }
  document.body.classList.toggle("editing", editando);
  pintarCabecera();
  if (vista) pintarCategoria(cat(vista)); else pintarInicio();
}

function pintarCabecera() {
  const t = cuenta(todos());
  const pct = t.n ? Math.round(t.d / t.n * 100) : 0;
  const editBtn = `<button class="icon-btn" data-a="editar" aria-pressed="${editando}" aria-label="Añadir y editar">✏️</button>`;
  const banner = editando ? `<div class="edit-banner grande">${vista ? `Toca un artículo para cambiarlo; ${ui.articulos === "lista" ? "↑ ↓" : "◀ ▶"} para ordenar.` : "Toca una categoría para cambiarla; ◀ ▶ para ordenar."}</div>` : "";
  let html;
  if (!vista) {
    const sub = t.n === 0 ? "Añade cosas con ✏️" : t.d === 0 ? "¡Empieza a llenarla!" : t.falta === 0 ? "¡Maleta lista! 🎉" :
      `Faltan ${t.falta}${t.omit ? ` · ${t.omit} no los llevas` : ""}`;
    html = `<div class="top-row">
        <h1><span class="logo">🧳</span> Mi maleta <span class="solo-mini" style="font-weight:600;font-size:.85rem;opacity:.9">· ${t.d} de ${t.n}</span></h1>
        <span class="mini-pct solo-mini">${pct}%</span>
        ${editBtn}<button class="icon-btn" data-a="menu" aria-label="Más opciones">⋯</button>
      </div>
      <div class="total grande">
        <div class="ring" style="background:conic-gradient(#fde047 ${pct}%,rgba(255,255,255,.22) 0)"><span>${pct}%</span></div>
        <div class="total-txt"><strong>${t.d} de ${t.n} en la maleta</strong><span>${sub}</span></div>
        <button class="reset-btn" data-a="reiniciar">🔄 Reiniciar</button>
      </div>
      ${t.falta && !editando ? `<button class="rev-btn grande" data-a="revision"><span>🔎</span><span><strong>Revisión final</strong><small>Repasa en tarjetas los ${t.falta} que faltan de todas las categorías</small></span><span>›</span></button>` : ""}
      <div class="mini-bar solo-mini"><i style="width:${pct}%"></i></div>
      ${banner}`;
  } else {
    const c = cat(vista), k = cuenta(c.items);
    const p = k.n ? Math.round(k.d / k.n * 100) : 0;
    html = `<div class="top-row">
        <button class="icon-btn" data-a="volver" aria-label="Volver a las categorías">←</button>
        <div class="cat-title"><span class="big">${esc(c.icono)}</span>
          <div><strong>${esc(c.nombre)}</strong><span>${k.d} de ${k.n}${k.falta ? ` · faltan ${k.falta}` : " · ¡completa!"}${k.omit ? ` · ${k.omit} no` : ""}</span></div></div>
        ${editBtn}<button class="icon-btn" data-a="catMenu" aria-label="Opciones de la categoría">⋯</button>
      </div>
      <div class="mini-bar"><i style="width:${p}%"></i></div>
      ${banner}`;
  }
  $("#top").innerHTML = html;
}

function pintarInicio() {
  const cats = datos.categorias;
  const visibles = [], completas = [];
  cats.forEach((c, i) => {
    const k = cuenta(c.items);
    if (ui.ocultar && !editando && k.n > 0 && k.falta === 0) completas.push(c); else visibles.push([c, i, k]);
  });
  let html = `<div class="rejilla">` + visibles.map(([c, i, k]) => {
    const pct = k.n ? Math.round(k.d / k.n * 100) : 0, completa = k.n > 0 && k.falta === 0;
    return `<button class="tile${completa ? " completa" : ""}" data-c="${esc(c.id)}" data-a="abrir"
        style="--c:${esc(c.color)};--rc:${completa ? "var(--done)" : esc(c.color)};--p:${pct}">
      <span class="mvs"><span class="mv" role="button" data-a="catIzq" ${i === 0 ? 'aria-disabled="true" style="opacity:.3"' : ""}>◀</span>
        <span class="mv" role="button" data-a="catDer" ${i === cats.length - 1 ? 'aria-disabled="true" style="opacity:.3"' : ""}>▶</span></span>
      <span class="ring"><span>${esc(c.icono)}</span></span>
      <strong>${esc(c.nombre)}</strong>
      <small>${editando ? "✏️ Toca para editar" : k.n === 0 ? "Vacía" : completa ? "✓ Completa" : `${k.d} de ${k.n} · faltan ${k.falta}`}</small>
    </button>`;
  }).join("") + (editando ? `<button class="tile tile-nueva" data-a="nuevaCat"><span class="ring"><span>＋</span></span><strong>Nueva categoría</strong><small>Toca para crearla</small></button>` : "") + `</div>`;
  if (completas.length) {
    html += `<div class="completas">✓ Completas:` + completas.map(c =>
      `<button data-c="${esc(c.id)}" data-a="abrir">${esc(c.icono + " " + c.nombre)}</button>`).join("") + `</div>`;
  }
  $("#lista").innerHTML = html;
  const vacio = $("#vacio");
  vacio.hidden = cats.length > 0;
  vacio.innerHTML = "<b>🧳</b>La maleta no tiene categorías. Pulsa ✏️ para crear una.";
}

function celdaItem(it, primero, ultimo) {
  return `
    <li class="celda" data-i="${esc(it.id)}">
      <div class="item card${it.dentro ? " dentro" : ""}${it.omitido ? " omitido" : ""}${it.importante ? " imp" : ""}" data-a="item">
        ${it.importante ? '<span class="c-star">⭐</span>' : ""}
        <span class="c-check">${it.dentro ? "✓" : it.omitido ? "🚫" : ""}</span>
        <span class="c-ico">${esc(it.icono || "📦")}</span>
        <span class="c-name">${esc(it.nombre)}</span>
        ${it.omitido ? '<span class="c-omit">No lo llevo</span>' : ""}${it.nota ? `<span class="c-note">📝 ${esc(it.nota)}</span>` : ""}
        <span class="mover">
          <button class="mv" data-a="itUp" aria-label="Mover antes" ${primero ? "disabled" : ""}>◀</button>
          <button class="mv" data-a="itDown" aria-label="Mover después" ${ultimo ? "disabled" : ""}>▶</button></span>
      </div>
    </li>`;
}

function filaItem(it, primero, ultimo) {
  return `
    <li class="wrap${it.grupo ? " en-grupo" : ""}" data-i="${esc(it.id)}">
      <div class="sw-bg"><span class="l">✓ A la maleta</span><span class="r">No lo llevo 🚫</span></div>
      <div class="item${it.dentro ? " dentro" : ""}${it.omitido ? " omitido" : ""}${it.importante ? " imp" : ""}" data-a="item">
        <span class="it-ico">${esc(it.icono || "📦")}</span>
        <span class="it-txt"><div class="it-name">${esc(it.nombre)}${it.importante ? '<span class="star">⭐</span>' : ""}</div>
          ${it.omitido ? '<div class="it-omit">Esta vez no lo llevo</div>' : ""}${it.nota ? `<div class="it-note">📝 ${esc(it.nota)}</div>` : ""}</span>
        <span class="mover">
          <button class="mv" data-a="itUp" aria-label="Subir" ${primero ? "disabled" : ""}>↑</button>
          <button class="mv" data-a="itDown" aria-label="Bajar" ${ultimo ? "disabled" : ""}>↓</button></span>
        <span class="check">${it.dentro ? "✓" : it.omitido ? "🚫" : ""}</span>
      </div>
    </li>`;
}

function pintarCategoria(c) {
  $("#vacio").hidden = true;
  const ocultando = ui.ocultar && !editando && !verOcultos;
  const visible = i => !ocultando || (!i.dentro && !i.omitido);
  const lista = c.items.filter(visible);
  const ocultos = c.items.length - lista.length;
  const secciones = [{ g: null, items: c.items.filter(i => !i.grupo || !c.grupos.some(g => g.id === i.grupo)) }]
    .concat(c.grupos.map(g => ({ g, items: c.items.filter(i => i.grupo === g.id) })));
  const rej = ui.articulos !== "lista";
  const pinta = rej ? celdaItem : filaItem;
  let html = `<div class="panel${rej ? " panel-rejilla" : ""}" style="--c:${esc(c.color)}"><ul class="items${rej ? " rejilla-items" : ""}">`;
  secciones.forEach(({ g, items }) => {
    const vis = items.filter(visible);
    if (g) {
      if (!vis.length && !editando) return;
      const k = cuenta(items), cerrado = g.cerrado && !editando;
      const lleno = k.n > 0 && k.falta === 0;
      html += `<li class="grupo${cerrado ? " cerrado" : ""}${lleno ? " completo" : ""}" data-g="${esc(g.id)}" data-a="grupo">
        <span class="g-ico">${esc(g.icono || "📁")}</span>
        <span class="g-txt"><strong>${esc(g.nombre)}</strong><small>${lleno ? `✓ Completa · ${k.d} de ${k.n}` : `${k.d} de ${k.n}`}</small></span>
        ${editando ? '<span class="g-edit">✏️</span>' : '<span class="g-chev">▼</span>'}</li>`;
      if (cerrado) return;
    }
    html += vis.map((it, ii) => pinta(it, ii === 0, ii === vis.length - 1)).join("");
    if (g && editando) html += `<li class="ancho"><button class="add-item add-grupo" data-a="addItem" data-g="${esc(g.id)}">＋ Añadir a ${esc(g.nombre)}</button></li>`;
  });
  html += `</ul>`;
  if (!lista.length) html += c.items.length
    ? `<div class="cat-lista-vacia"><b>🎉</b>¡Todo listo en ${esc(c.nombre)}!</div>`
    : `<div class="cat-lista-vacia"><b>🫙</b>Esta categoría está vacía. Pulsa ✏️ para añadir artículos.</div>`;
  if (ui.ocultar && !editando && verOcultos) html += `<button class="ocultos" data-a="mostrar">🙈 Volver a ocultar lo que ya está en la maleta</button>`;
  if (ocultando && ocultos) {
    const k = cuenta(c.items);
    const partes = [k.d && `${k.d} en la maleta`, k.omit && `${k.omit} que no llevas`].filter(Boolean).join(" y ");
    html += `<button class="ocultos" data-a="mostrar">👁️ ${partes} (ocultos) · Mostrar</button>`;
  }
  html += `<button class="add-item" data-a="addItem">＋ Añadir a ${esc(c.nombre)}</button>
    <button class="add-item" data-a="nuevoGrupo">📁 Nueva subcategoría</button></div>`;
  if (!editando && lista.length) html += `<p class="pista">${rej ? "Toca para meter · mantén pulsado para «no lo llevo»" : "Toca para meter · desliza → para meter, ← para «no lo llevo»"}</p>`;
  // Saltar a la categoría anterior / siguiente sin volver al inicio
  const i = datos.categorias.indexOf(c), ant = datos.categorias[i - 1], sig = datos.categorias[i + 1];
  html += `<div class="sig">
    ${ant ? `<button data-a="ir" data-id="${esc(ant.id)}">◀ <span>${esc(ant.icono + " " + ant.nombre)}</span></button>` : ""}
    ${sig ? `<button data-a="ir" data-id="${esc(sig.id)}"><span>${esc(sig.icono + " " + sig.nombre)}</span> ▶</button>` : `<button data-a="volver">🧳 <span>Todas las categorías</span></button>`}
  </div>`;
  $("#lista").innerHTML = html;
}

// ---------- Acciones ----------
function mover(arr, i, d) { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; }

function cambiar(c, it, campo) {
  const antes = todoDentro(), catAntes = cuenta(c.items);
  if (campo === "dentro") { it.dentro = !it.dentro; if (it.dentro) it.omitido = false; }
  else { it.omitido = !it.omitido; if (it.omitido) it.dentro = false; }
  guardar(); pintar();
  if (it.dentro) {
    const li = document.querySelector(`[data-i="${CSS.escape(it.id)}"] .item`);
    if (li) li.classList.add("pop");
    if (navigator.vibrate) navigator.vibrate(15);
  }
  const k = cuenta(c.items);
  if (!antes && todoDentro()) fiesta();
  else if (catAntes.falta > 0 && k.n && k.falta === 0) celebrarCategoria(c);
  else if (it.omitido) toast(`🚫 «${it.nombre}» no va esta vez`);
}

$("#top").addEventListener("click", e => {
  const el = e.target.closest("[data-a]"); if (!el) return;
  switch (el.dataset.a) {
    case "editar": editando = !editando; pintar(); break;
    case "menu": menuGeneral(); break;
    case "volver": volver(); break;
    case "catMenu": menuCategoria(cat(vista)); break;
    case "reiniciar": reiniciar(); break;
    case "revision": empezarRevision(); break;
  }
});

let tragarClick = false;
$("#lista").addEventListener("click", e => {
  if (tragarClick) { tragarClick = false; return; }
  const el = e.target.closest("[data-a]"); if (!el) return;
  const a = el.dataset.a;
  if (!vista) {
    const c = cat(el.closest("[data-c]")?.dataset.c);
    if (a === "catIzq" || a === "catDer") {
      if (el.getAttribute("aria-disabled")) return;
      mover(datos.categorias, datos.categorias.indexOf(c), a === "catIzq" ? -1 : 1); guardar(); pintar(); return;
    }
    if (a === "abrir") { if (editando) editarCategoria(c); else abrirCategoria(c.id); }
    if (a === "nuevaCat") editarCategoria(null);
    return;
  }
  const c = cat(vista);
  const itId = el.closest("[data-i]")?.dataset.i;
  const idx = itId ? c.items.findIndex(i => i.id === itId) : -1;
  switch (a) {
    case "itUp": case "itDown": {
      // Intercambia con el vecino de la misma subcategoría
      const it = c.items[idx], mismos = c.items.filter(i => (i.grupo || "") === (it.grupo || ""));
      const vecino = mismos[mismos.indexOf(it) + (a === "itUp" ? -1 : 1)];
      if (vecino) { const j = c.items.indexOf(vecino); [c.items[idx], c.items[j]] = [c.items[j], c.items[idx]]; guardar(); pintar(); }
      break;
    }
    case "addItem": editarItem(c, null, el.dataset.g || ""); break;
    case "nuevoGrupo": editarGrupo(c, null); break;
    case "grupo": {
      const g = c.grupos.find(x => x.id === el.dataset.g);
      if (editando) editarGrupo(c, g); else { g.cerrado = !g.cerrado; guardar(); pintar(); }
      break;
    }
    case "mostrar": verOcultos = !verOcultos; pintar(); break;
    case "ir": vista = el.dataset.id; history.replaceState({ cat: vista }, "", "#" + vista); window.scrollTo(0, 0); pintar(); break;
    case "volver": volver(); break;
    case "item":
      if (editando) editarItem(c, c.items[idx]);
      else cambiar(c, c.items[idx], c.items[idx].omitido ? "omitido" : "dentro");
      break;
  }
});

// ---------- 10 · Deslizar: → a la maleta, ← no lo llevo ----------
let sw = null;
const UMBRAL = 80;
// En rejilla: mantener pulsado = «no lo llevo»
let pulsado = null;
$("#lista").addEventListener("pointerdown", e => {
  if (editando || !vista || ui.articulos === "lista") return;
  const card = e.target.closest(".card"); if (!card) return;
  const x = e.clientX, y = e.clientY;
  card.classList.add("pulsando");
  const t = setTimeout(() => {
    card.classList.remove("pulsando"); pulsado = null;
    tragarClick = true; setTimeout(() => tragarClick = false, 600);
    const c = cat(vista), it = c.items.find(i => i.id === card.closest("[data-i]").dataset.i);
    if (navigator.vibrate) navigator.vibrate(30);
    cambiar(c, it, "omitido");
  }, 550);
  pulsado = { t, card, x, y };
});
const soltar = () => { if (pulsado) { clearTimeout(pulsado.t); pulsado.card.classList.remove("pulsando"); pulsado = null; } };
$("#lista").addEventListener("pointermove", e => { if (pulsado && Math.hypot(e.clientX - pulsado.x, e.clientY - pulsado.y) > 10) soltar(); });
$("#lista").addEventListener("pointerup", soltar);
$("#lista").addEventListener("pointercancel", soltar);
$("#lista").addEventListener("contextmenu", e => { if (e.target.closest(".card")) e.preventDefault(); });

$("#lista").addEventListener("pointerdown", e => {
  if (editando || !vista || ui.articulos !== "lista") return;
  const item = e.target.closest(".item"); if (!item) return;
  sw = { item, bg: item.previousElementSibling, x: e.clientX, y: e.clientY, dx: 0, activo: false, id: e.pointerId };
});
$("#lista").addEventListener("pointermove", e => {
  if (!sw || e.pointerId !== sw.id) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (!sw.activo) {
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
    if (Math.abs(dx) < 12) return;
    sw.activo = true; sw.item.classList.remove("anim");
    try { sw.item.setPointerCapture(e.pointerId); } catch (_) {}
  }
  sw.dx = dx;
  sw.item.style.transform = `translateX(${dx}px)`;
  sw.bg.className = "sw-bg " + (dx > 0 ? "der" : "izq");
  sw.bg.style.opacity = Math.min(1, Math.abs(dx) / UMBRAL);
});
function finSwipe() {
  if (!sw) return;
  const s = sw; sw = null;
  if (!s.activo) return;
  tragarClick = true; setTimeout(() => tragarClick = false, 350);
  const id = s.item.closest("[data-i]").dataset.i, c = cat(vista), it = c.items.find(i => i.id === id);
  s.item.classList.add("anim");
  if (Math.abs(s.dx) >= UMBRAL) {
    const der = s.dx > 0;
    s.item.style.transform = `translateX(${der ? "110%" : "-110%"})`;
    setTimeout(() => {
      if (der && !it.dentro) cambiar(c, it, "dentro");
      else if (!der && !it.omitido) cambiar(c, it, "omitido");
      else pintar();
    }, 180);
  } else {
    s.item.style.transform = "";
    setTimeout(() => { s.bg.className = "sw-bg"; s.bg.style.opacity = ""; }, 200);
  }
}
$("#lista").addEventListener("pointerup", finSwipe);
$("#lista").addEventListener("pointercancel", () => { if (sw && sw.activo) { sw.dx = 0; finSwipe(); } else sw = null; });

function reiniciar() {
  confirmar("🔄 Reiniciar la maleta", "Todo volverá a quedar pendiente (también lo que marcaste como «no lo llevo»). La lista no se borra.", "Reiniciar", () => {
    guardarDeshacer();
    datos.categorias.forEach(c => c.items.forEach(i => { i.dentro = false; i.omitido = false; }));
    guardar(); pintar(); toast("Maleta vacía, lista para el próximo viaje", true);
  });
}

// ---------- Hojas ----------
const hoja = $("#hoja"), form = $("#hojaForm");
function abrir(html, alMontar) {
  form.innerHTML = html;
  form.onsubmit = null;
  if (!hoja.open) hoja.showModal();
  alMontar && alMontar(form);
}
hoja.addEventListener("click", e => { if (e.target === hoja) hoja.close(); });
const cerrar = () => hoja.close();

function confirmar(titulo, texto, boton, ok, peligro = true) {
  abrir(`<h2>${esc(titulo)}</h2><p>${esc(texto)}</p>
    <div class="botones"><button type="button" class="btn" data-x>Cancelar</button>
    <button type="button" class="btn ${peligro ? "peligro" : "pri"}" data-ok>${esc(boton)}</button></div>`, f => {
    f.querySelector("[data-x]").onclick = cerrar;
    f.querySelector("[data-ok]").onclick = () => { cerrar(); ok(); };
  });
}

function selectorIcono(actual) {
  return `<div class="campo">Icono
    <div class="fila-ico"><span class="preview" id="prev">${esc(actual)}</span>
      <input name="icono" value="${esc(actual)}" maxlength="8" aria-label="Escribe o pega un emoji"></div></div>
    <div class="emojis">${EMOJIS.map(e => `<button type="button" data-e="${e}" class="${e === actual ? "sel" : ""}">${e}</button>`).join("")}</div>`;
}
function montarIcono(f) {
  const inp = f.querySelector("[name=icono]"), prev = f.querySelector("#prev");
  inp.addEventListener("input", () => prev.textContent = inp.value || "📦");
  f.querySelectorAll("[data-e]").forEach(b => b.onclick = () => {
    inp.value = prev.textContent = b.dataset.e;
    f.querySelectorAll("[data-e]").forEach(x => x.classList.toggle("sel", x === b));
  });
}

function opcionesGrupo(c, actual) {
  return `<option value="">— Sin subcategoría —</option>` +
    c.grupos.map(g => `<option value="${esc(g.id)}" ${g.id === actual ? "selected" : ""}>${esc((g.icono || "📁") + " " + g.nombre)}</option>`).join("") +
    `<option value="__nueva">＋ Nueva subcategoría…</option>`;
}
function editarItem(c, it, grupoInicial = "") {
  const nuevo = !it;
  abrir(`<h2>${nuevo ? "Nuevo artículo en " + esc(c.nombre) : "Editar artículo"}</h2>
    <label class="campo">Nombre<input name="nombre" required value="${esc(it?.nombre || "")}" placeholder="Ej.: Cargador del móvil" autocomplete="off"></label>
    ${selectorIcono(it?.icono || "📦")}
    <label class="campo">Nota (opcional)<input name="nota" value="${esc(it?.nota || "")}" placeholder="Ej.: hay uno en el apartamento" autocomplete="off"></label>
    <label class="campo">Subcategoría<select name="grupo">${opcionesGrupo(c, it ? it.grupo : grupoInicial)}</select></label>
    <label class="campo" data-nueva-g hidden>Nombre de la nueva subcategoría<input name="grupoNuevo" placeholder="Ej.: Auriculares" autocomplete="off"></label>
    <label class="toggle">⭐ Importante, que no se olvide<input type="checkbox" name="imp" ${it?.importante ? "checked" : ""}></label>
    ${nuevo ? "" : `<label class="campo">Categoría<select name="cat">
      ${datos.categorias.map(x => `<option value="${esc(x.id)}" ${x.id === c.id ? "selected" : ""}>${esc(x.icono + " " + x.nombre)}</option>`).join("")}</select></label>`}
    <div class="botones">
      ${nuevo ? `<button type="button" class="btn" data-x>Cancelar</button>` : `<button type="button" class="btn peligro" data-del>🗑️ Borrar</button>`}
      <button class="btn pri">${nuevo ? "Añadir" : "Guardar"}</button></div>`, f => {
    montarIcono(f);
    if (nuevo) setTimeout(() => f.nombre.focus(), 50);
    const bloqueNueva = f.querySelector("[data-nueva-g]");
    f.grupo.addEventListener("change", () => { bloqueNueva.hidden = f.grupo.value !== "__nueva"; if (!bloqueNueva.hidden) f.grupoNuevo.focus(); });
    f.cat?.addEventListener("change", () => {
      const dest = cat(f.cat.value); f.grupo.innerHTML = opcionesGrupo(dest, dest === c ? it.grupo : ""); bloqueNueva.hidden = true;
    });
    f.querySelector("[data-x]")?.addEventListener("click", cerrar);
    f.querySelector("[data-del]")?.addEventListener("click", () => {
      guardarDeshacer(); c.items = c.items.filter(x => x !== it); guardar(); cerrar(); pintar(); toast(`«${it.nombre}» borrado`, true);
    });
    f.onsubmit = ev => {
      ev.preventDefault();
      const nombre = f.nombre.value.trim(); if (!nombre) return;
      const val = { nombre, icono: f.icono.value.trim() || "📦", nota: f.nota.value.trim(), importante: f.imp.checked };
      const destCat = nuevo ? c : cat(f.cat.value);
      let grupo = f.grupo.value;
      if (grupo === "__nueva") {
        const gn = f.grupoNuevo.value.trim();
        if (!gn) { f.grupoNuevo.focus(); return; }
        const g = { id: uid(), nombre: gn, icono: val.icono };
        destCat.grupos.push(g); grupo = g.id;
      }
      val.grupo = grupo;
      if (nuevo) {
        c.items.push({ id: uid(), dentro: false, omitido: false, ...val }); guardar(); pintar();
        toast(`${val.icono} ${nombre} añadido`);
        editarItem(c, null, grupo); // para seguir añadiendo
      } else {
        Object.assign(it, val);
        const destino = cat(f.cat.value);
        if (destino !== c) { c.items = c.items.filter(x => x !== it); destino.items.push(it); }
        if (it.grupo && !destino.grupos.some(g => g.id === it.grupo)) it.grupo = "";
        guardar(); cerrar(); pintar();
      }
    };
  });
}

function editarCategoria(c) {
  const nueva = !c;
  abrir(`<h2>${nueva ? "Nueva categoría" : "Editar categoría"}</h2>
    <label class="campo">Nombre<input name="nombre" required value="${esc(c?.nombre || "")}" placeholder="Ej.: Esquí" autocomplete="off"></label>
    ${selectorIcono(c?.icono || "🗂️")}
    <div class="botones">
      ${nueva ? `<button type="button" class="btn" data-x>Cancelar</button>` : `<button type="button" class="btn peligro" data-del>🗑️ Borrar</button>`}
      <button class="btn pri">${nueva ? "Crear" : "Guardar"}</button></div>`, f => {
    montarIcono(f);
    if (nueva) setTimeout(() => f.nombre.focus(), 50);
    f.querySelector("[data-x]")?.addEventListener("click", cerrar);
    f.querySelector("[data-del]")?.addEventListener("click", () => {
      confirmar(`Borrar ${c.icono} ${c.nombre}`, `Se borrará la categoría con sus ${c.items.length} artículos.`, "Borrar", () => {
        guardarDeshacer(); datos.categorias = datos.categorias.filter(x => x !== c);
        guardar(); if (vista === c.id) volver(); else pintar(); toast("Categoría borrada", true);
      });
    });
    f.onsubmit = ev => {
      ev.preventDefault();
      const nombre = f.nombre.value.trim(); if (!nombre) return;
      const icono = f.icono.value.trim() || "🗂️";
      if (nueva) { datos.categorias.push({ id: uid(), nombre, icono, color: COLORES[datos.categorias.length % COLORES.length], items: [] }); toast(`${icono} ${nombre} creada`); }
      else Object.assign(c, { nombre, icono });
      guardar(); cerrar(); pintar();
    };
  });
}

function editarGrupo(c, g) {
  const nueva = !g;
  abrir(`<h2>${nueva ? "Nueva subcategoría en " + esc(c.nombre) : "Editar subcategoría"}</h2>
    <label class="campo">Nombre<input name="nombre" required value="${esc(g?.nombre || "")}" placeholder="Ej.: Auriculares" autocomplete="off"></label>
    ${selectorIcono(g?.icono || "📁")}
    <div class="botones">
      ${nueva ? `<button type="button" class="btn" data-x>Cancelar</button>` : `<button type="button" class="btn peligro" data-del>🗑️ Quitar</button>`}
      <button class="btn pri">${nueva ? "Crear" : "Guardar"}</button></div>
    ${nueva ? `<p style="font-size:.85rem">Después añade artículos con «＋ Añadir a…» o mueve los que ya tienes desde su editor.</p>` : ""}`, f => {
    montarIcono(f);
    if (nueva) setTimeout(() => f.nombre.focus(), 50);
    f.querySelector("[data-x]")?.addEventListener("click", cerrar);
    f.querySelector("[data-del]")?.addEventListener("click", () => {
      const n = c.items.filter(i => i.grupo === g.id).length;
      confirmar(`Quitar ${g.icono || ""} ${g.nombre}`, n ? `¿Qué hago con sus ${n} artículos?` : "La subcategoría está vacía.", n ? "Borrarlos también" : "Quitar", () => {
        guardarDeshacer(); c.items = c.items.filter(i => i.grupo !== g.id); c.grupos = c.grupos.filter(x => x !== g);
        guardar(); pintar(); toast("Subcategoría borrada", true);
      });
      if (n) {
        const b = document.createElement("button");
        b.type = "button"; b.className = "btn pri"; b.textContent = "Dejarlos sueltos";
        b.onclick = () => { cerrar(); guardarDeshacer(); c.items.forEach(i => { if (i.grupo === g.id) i.grupo = ""; }); c.grupos = c.grupos.filter(x => x !== g); guardar(); pintar(); toast("Subcategoría quitada; los artículos siguen en " + c.nombre, true); };
        form.querySelector(".botones").prepend(b);
      }
    });
    f.onsubmit = ev => {
      ev.preventDefault();
      const nombre = f.nombre.value.trim(); if (!nombre) return;
      const icono = f.icono.value.trim() || "📁";
      if (nueva) { c.grupos.push({ id: uid(), nombre, icono }); toast(`${icono} ${nombre} creada`); }
      else Object.assign(g, { nombre, icono });
      guardar(); cerrar(); pintar();
    };
  });
}

function menuCategoria(c) {
  const k = cuenta(c.items);
  abrir(`<h2>${esc(c.icono + " " + c.nombre)}</h2>
    <div class="menu-list">
      <button type="button" data-m="todo"><span>✅</span>Meter todo en la maleta</button>
      <button type="button" data-m="nada"><span>↩️</span>Sacar todo (reiniciar esta categoría)</button>
      ${k.omit ? `<button type="button" data-m="recuperar"><span>🔁</span>Volver a incluir lo que no llevo (${k.omit})</button>` : ""}
      <button type="button" data-m="add"><span>➕</span>Añadir un artículo</button>
      <button type="button" data-m="grupo"><span>📁</span>Nueva subcategoría</button>
      <button type="button" data-m="edit"><span>✏️</span>Cambiar nombre o icono</button>
    </div>
    <button type="button" class="btn" data-x>Cerrar</button>`, f => {
    f.querySelector("[data-x]").onclick = cerrar;
    f.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
      const m = b.dataset.m;
      if (m === "todo" || m === "nada" || m === "recuperar") {
        guardarDeshacer(); const antes = todoDentro(), catAntes = cuenta(c.items);
        c.items.forEach(i => {
          if (m === "todo") { if (!i.omitido) i.dentro = true; }
          else if (m === "nada") { i.dentro = false; i.omitido = false; }
          else i.omitido = false;
        });
        guardar(); cerrar(); pintar();
        if (m === "todo" && !antes && todoDentro()) fiesta();
        else if (m === "todo" && catAntes.falta > 0) { celebrarCategoria(c); toast(`${c.icono} ${c.nombre} completa`, true); }
        else toast(m === "todo" ? `${c.icono} ${c.nombre} completa` : m === "nada" ? "Categoría reiniciada" : "Artículos recuperados", true);
      } else if (m === "add") editarItem(c, null);
      else if (m === "grupo") editarGrupo(c, null);
      else editarCategoria(c);
    });
  });
}

function ajustes() {
  abrir(`<h2>⚙️ Ajustes</h2>
    <label class="toggle"><span>Ocultar lo que ya está en la maleta<br><small style="font-weight:400;color:var(--muted)">También lo que marcas como «no lo llevo» y las categorías completas</small></span>
      <input type="checkbox" name="ocultar" ${ui.ocultar ? "checked" : ""}></label>
    <label class="campo">Ver los artículos en
      <select name="articulos">
        <option value="rejilla" ${ui.articulos !== "lista" ? "selected" : ""}>Rejilla (caben más; mantén pulsado para «no lo llevo»)</option>
        <option value="lista" ${ui.articulos === "lista" ? "selected" : ""}>Lista (desliza para meter o «no lo llevo»)</option>
      </select></label>
    <label class="campo">Aspecto
      <select name="tema">
        <option value="auto" ${ui.tema === "auto" ? "selected" : ""}>🌗 Automático (como el móvil)</option>
        <option value="claro" ${ui.tema === "claro" ? "selected" : ""}>☀️ Claro</option>
        <option value="oscuro" ${ui.tema === "oscuro" ? "selected" : ""}>🌙 Oscuro</option>
      </select></label>
    <label class="toggle"><span>🎉 Celebrar al completar una categoría o la maleta</span>
      <input type="checkbox" name="fiesta" ${ui.fiesta ? "checked" : ""}></label>
    <div class="campo">Copia de seguridad
      <small style="font-weight:400">${ui.ultimaCopia ? "Última copia: " + new Date(ui.ultimaCopia).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" }) : "Todavía no has guardado ninguna copia."} Guarda la lista en un archivo para no perderla si cambias de móvil o borras datos.</small></div>
    <div class="botones">
      <button type="button" class="btn" data-copia="guardar">💾 Guardar copia</button>
      <button type="button" class="btn" data-copia="cargar">📥 Cargar copia</button>
    </div>
    <button type="button" class="btn" data-x>Cerrar</button>`, f => {
    f.tema.onchange = () => { ui.tema = f.tema.value; guardarUi(); aplicarTema(); };
    f.fiesta.onchange = () => { ui.fiesta = f.fiesta.checked; guardarUi(); if (ui.fiesta) fiesta(true); };
    f.querySelector('[data-copia=guardar]').onclick = () => { cerrar(); exportar(); };
    f.querySelector('[data-copia=cargar]').onclick = () => { cerrar(); $("#fileImport").click(); };
    f.ocultar.onchange = () => { ui.ocultar = f.ocultar.checked; guardarUi(); pintar(); };
    f.articulos.onchange = () => { ui.articulos = f.articulos.value; guardarUi(); pintar(); };
    f.querySelector("[data-x]").onclick = cerrar;
  });
}

function menuGeneral() {
  abrir(`<h2>🧳 Opciones</h2>
    <div class="menu-list">
      <button type="button" data-m="revision"><span>🔎</span>Revisión final (todo lo que falta)</button>
      <button type="button" data-m="ajustes"><span>⚙️</span>Ajustes</button>
      <button type="button" data-m="nuevaCat"><span>➕</span>Nueva categoría</button>
      <button type="button" data-m="editarCats"><span>✏️</span>Cambiar, ordenar o borrar categorías</button>
      <button type="button" data-m="original" class="peligro"><span>♻️</span>Restaurar la lista original</button>
    </div>
    <button type="button" class="btn" data-x>Cerrar</button>`, f => {
    f.querySelector("[data-x]").onclick = cerrar;
    f.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
      const m = b.dataset.m;
      if (m === "nuevaCat") return editarCategoria(null);
      if (m === "ajustes") return ajustes();
      if (m === "revision") { cerrar(); return empezarRevision(); }
      cerrar();
      if (m === "editarCats") { if (vista) volver(); editando = true; pintar(); toast("Toca una categoría para cambiarla"); }
      if (m === "original") confirmar("♻️ Restaurar la lista original", "Se perderán los artículos y categorías que hayas añadido o cambiado.", "Restaurar", () => {
        guardarDeshacer(); datos = desdeOriginal(); guardar(); pintar(); toast("Lista original restaurada", true);
      });
    });
  });
}

async function exportar() {
  const nombre = `maleta-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" });
  ui.ultimaCopia = Date.now(); guardarUi();
  // En el móvil abre el menú de compartir (Drive, WhatsApp, correo…); si no se puede, la descarga.
  try {
    const file = new File([blob], nombre, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "Copia de Mi maleta" });
      toast("💾 Copia guardada"); return;
    }
  } catch (e) { if (e && e.name === "AbortError") return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast("💾 Copia descargada");
}
$("#fileImport").addEventListener("change", async e => {
  const file = e.target.files[0]; e.target.value = ""; if (!file) return;
  if (file.size > MAX_IMPORT) { toast("Ese archivo es demasiado grande para ser una copia de la maleta"); return; }
  try {
    const d = sanear(JSON.parse(await file.text()));
    if (!d) throw 0;
    normalizar(d);
    const n = d.categorias.reduce((a, c) => a + c.items.length, 0);
    confirmar("📥 Cargar copia", `La copia tiene ${d.categorias.length} categorías y ${n} artículos. Sustituirá lo que tienes ahora.`, "Cargar", () => {
      guardarDeshacer(); datos = d; guardar(); vista = null; pintar(); toast("Copia cargada", true);
    }, false);
  } catch { toast("Ese archivo no es una copia de la maleta"); }
});

// ---------- 🔎 Revisión final: tarjetas de todo lo que falta (como el repaso de la despensa) ----------
// Desliza → «lo he metido», ← «aún no» (sigue faltando). Botón 🚫 para «esta vez no lo llevo».
let rv = null;   // { ids: [[idCategoría, idArtículo]], i, hist, antesLista }
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
function ordenCategoria(c) {
  const sueltos = c.items.filter(i => !i.grupo || !c.grupos.some(g => g.id === i.grupo));
  return sueltos.concat(c.grupos.flatMap(g => c.items.filter(i => i.grupo === g.id)));
}
function pendientes() {
  return datos.categorias.flatMap(c => ordenCategoria(c).filter(i => !i.dentro && !i.omitido).map(i => [c.id, i.id]));
}
function buscarItem([cid, iid]) { const c = cat(cid); return c ? [c, c.items.find(i => i.id === iid)] : [null, null]; }
function empezarRevision(ids) {
  ids = ids || pendientes();
  if (!ids.length) return toast("🎉 No falta nada: todo está en la maleta");
  if (hoja.open) hoja.close();
  const yaAbierta = !!rv;
  rv = { ids, i: 0, hist: [], antesLista: todoDentro() };
  if (!yaAbierta) {
    history.pushState({ rev: true, cat: vista }, "", location.hash || location.pathname);
    $("#revision").hidden = false;
    document.body.classList.add("con-pantalla");
  }
  pintarRevision();
}
function cerrarRevision() {
  rv = null;
  $("#revision").hidden = true; $("#revision").innerHTML = "";
  document.body.classList.remove("con-pantalla");
  pintar();
}
const salirRevision = () => { if (history.state && history.state.rev) history.back(); else cerrarRevision(); };
function tarjetaRevision([c, it], clase) {
  const g = it.grupo && c.grupos.find(x => x.id === it.grupo);
  return `<div class="rv-card ${clase}" style="--c:${esc(c.color)}">
    <span class="sello sello-si">METIDO ✓</span><span class="sello sello-no">FALTA ✗</span>
    <span class="rv-cat">${esc(c.icono + " " + c.nombre)}${g ? ` › ${esc((g.icono || "📁") + " " + g.nombre)}` : ""}</span>
    <span class="rv-ico">${esc(it.icono || "📦")}</span>
    <strong class="rv-nombre">${esc(it.nombre)}${it.importante ? " ⭐" : ""}</strong>
    ${it.nota ? `<span class="c-note">📝 ${esc(it.nota)}</span>` : ""}
  </div>`;
}
function pintarRevision() {
  const el = $("#revision");
  // Salta lo que ya no existe o ya no falta (p. ej. si se ha borrado mientras tanto)
  while (rv.i < rv.ids.length) { const [c, it] = buscarItem(rv.ids[rv.i]); if (c && it) break; rv.ids.splice(rv.i, 1); }
  const total = rv.ids.length, i = rv.i;
  const cab = `<div class="p-cab">
      <button class="p-btn" data-r="salir" aria-label="Cerrar">✕</button>
      <div class="p-tit"><strong>🔎 Revisión final</strong><small>Todas las categorías · ${i >= total ? `${total} revisados` : `${i + 1} de ${total}`}</small></div>
      <button class="p-btn" data-r="atras" ${rv.hist.length ? "" : "disabled"} aria-label="Deshacer el último">↶</button>
    </div>
    <div class="p-barra"><i style="width:${total ? i / total * 100 : 100}%"></i></div>`;
  if (i >= total) {
    const k = rv.hist.reduce((a, h) => (a[h.accion] = (a[h.accion] || 0) + 1, a), {});
    const faltan = pendientes();
    const porCat = datos.categorias.map(c => [c, faltan.filter(x => x[0] === c.id).map(x => buscarItem(x)[1])]).filter(x => x[1].length);
    el.innerHTML = cab + `<div class="rv-fin">
      <span class="gran">${faltan.length ? "📝" : "🎉"}</span><h2>${faltan.length ? "¡Revisión terminada!" : "¡Maleta lista!"}</h2>
      <p>${plural(k.metido || 0, "metido", "metidos")} · ${plural(k.falta || 0, "sigue faltando", "siguen faltando")}${k.omitir ? ` · ${plural(k.omitir, "no lo llevas", "no los llevas")}` : ""}</p>
      ${faltan.length ? `<p>Todavía faltan <b>${faltan.length}</b>:</p>
        <div class="rv-faltan">${porCat.map(([c, its]) => `<div class="rv-grupo" style="--c:${esc(c.color)}"><strong>${esc(c.icono + " " + c.nombre)}</strong>
          <div>${its.map(it => { const g = it.grupo && c.grupos.find(x => x.id === it.grupo);
            return `<span>${esc((it.icono || "📦") + " " + (g ? g.nombre + " › " : "") + it.nombre)}</span>`; }).join("")}</div></div>`).join("")}</div>
        <button class="btn pri" data-r="otra">🔁 Repasar otra vez los ${faltan.length} que faltan</button>` : ""}
      <button class="btn${faltan.length ? "" : " pri"}" data-r="salir">Volver a la maleta</button></div>`;
    return;
  }
  const act = buscarItem(rv.ids[i]), sig = rv.ids[i + 1] && buscarItem(rv.ids[i + 1]);
  el.innerHTML = cab + `<div class="rv-mesa">${sig && sig[1] ? tarjetaRevision(sig, "detras") : ""}${tarjetaRevision(act, "delante")}</div>
    <p class="rv-pista">Desliza → si ya está en la maleta · ← si aún falta</p>
    <div class="rv-botones">
      <button class="rv-b no" data-r="falta"><span>✗</span>Falta</button>
      <button class="rv-b omit" data-r="omitir"><span>🚫</span>No lo llevo</button>
      <button class="rv-b si" data-r="metido"><span>✓</span>Metido</button>
    </div>`;
}
function decidirRevision(accion, carta) {
  const [c, it] = buscarItem(rv.ids[rv.i]); if (!it) return pintarRevision();
  rv.hist.push({ ref: rv.ids[rv.i], accion, antes: { dentro: it.dentro, omitido: it.omitido } });
  if (accion === "metido") { it.dentro = true; it.omitido = false; }
  else if (accion === "omitir") { it.omitido = true; it.dentro = false; }
  guardar();
  if (navigator.vibrate) navigator.vibrate(accion === "metido" ? 15 : [10, 30, 10]);
  const el = carta || $("#revision .rv-card.delante");
  if (el) {
    el.style.transition = "transform .25s ease-in, opacity .25s";
    el.style.transform = accion === "metido" ? "translateX(130%) rotate(18deg)" : accion === "falta" ? "translateX(-130%) rotate(-18deg)" : "translateY(-120%) scale(.8)";
    el.style.opacity = "0";
    if (accion !== "omitir") el.classList.add(accion === "metido" ? "va-si" : "va-no");
  }
  rv.i++;
  setTimeout(() => {
    if (!rv) return;
    pintarRevision();
    if (rv.i >= rv.ids.length && !rv.antesLista && todoDentro()) { rv.antesLista = true; fiesta(); }
  }, 200);
}
$("#revision").addEventListener("click", e => {
  const b = e.target.closest("[data-r]"); if (!b || b.disabled || !rv) return;
  const r = b.dataset.r;
  if (r === "salir") return salirRevision();
  if (r === "otra") return empezarRevision();
  if (r === "atras") {
    const h = rv.hist.pop(); if (!h) return;
    const [, it] = buscarItem(h.ref); if (it) Object.assign(it, h.antes);
    guardar(); rv.i = rv.ids.indexOf(h.ref); if (rv.i < 0) rv.i = 0; pintarRevision(); return;
  }
  decidirRevision(r);
});
// Arrastrar la tarjeta
let arr = null;
$("#revision").addEventListener("pointerdown", e => {
  if (!rv) return;
  const c = e.target.closest(".rv-card.delante"); if (!c) return;
  arr = { c, x: e.clientX, y: e.clientY, dx: 0, t: Date.now() };
  c.style.transition = "none";
  try { c.setPointerCapture(e.pointerId); } catch (_) {}
});
$("#revision").addEventListener("pointermove", e => {
  if (!arr) return;
  arr.dx = e.clientX - arr.x;
  const dy = (e.clientY - arr.y) * .25;
  arr.c.style.transform = `translate(${arr.dx}px,${dy}px) rotate(${arr.dx / 18}deg)`;
  const f = Math.min(1, Math.abs(arr.dx) / 100);
  arr.c.style.setProperty("--si", arr.dx > 0 ? f : 0);
  arr.c.style.setProperty("--no", arr.dx < 0 ? f : 0);
});
const finArrastre = () => {
  if (!arr) return;
  const a = arr; arr = null;
  const rapido = Math.abs(a.dx) > 40 && Date.now() - a.t < 250;
  if (Math.abs(a.dx) > 100 || rapido) decidirRevision(a.dx > 0 ? "metido" : "falta", a.c);
  else { a.c.style.transition = "transform .25s cubic-bezier(.3,1.5,.5,1)"; a.c.style.transform = ""; a.c.style.setProperty("--si", 0); a.c.style.setProperty("--no", 0); }
};
$("#revision").addEventListener("pointerup", finArrastre);
$("#revision").addEventListener("pointercancel", finArrastre);
document.addEventListener("keydown", e => {
  if (!rv || hoja.open || rv.i >= rv.ids.length) return;
  if (e.key === "ArrowRight") decidirRevision("metido");
  else if (e.key === "ArrowLeft") decidirRevision("falta");
  else if (e.key === "ArrowUp") decidirRevision("omitir");
  else if (e.key === "Escape") salirRevision();
});

// ---------- Avisos ----------
function guardarDeshacer() { deshacer = copia(); }
let tTimer;
function toast(msg, conDeshacer = false) {
  const t = $("#toast");
  t.innerHTML = esc(msg) + (conDeshacer && deshacer ? ' <button type="button">Deshacer</button>' : "");
  const b = t.querySelector("button");
  if (b) b.onclick = () => { datos = deshacer; deshacer = null; guardar(); pintar(); t.classList.remove("show"); };
  t.classList.add("show");
  clearTimeout(tTimer); tTimer = setTimeout(() => t.classList.remove("show"), conDeshacer ? 5000 : 2200);
}
function confeti(n, simbolos) {
  const f = $("#fiesta"), col = ["#fde047", "#0ea5e9", "#f97316", "#22c55e", "#ec4899", "#a855f7"];
  f.innerHTML = Array.from({ length: n }, (_, i) => {
    const izq = Math.random() * 100, ret = Math.random() * .9, dur = 2.2 + Math.random() * 1.4;
    return i % 2 && simbolos
      ? `<i style="left:${izq}%;animation-delay:${ret}s;animation-duration:${dur}s">${simbolos[i % simbolos.length]}</i>`
      : `<i class="conf" style="left:${izq}%;background:${col[i % col.length]};animation-delay:${ret}s;animation-duration:${dur}s"></i>`;
  }).join("");
  clearTimeout(confeti.t); confeti.t = setTimeout(() => f.innerHTML = "", 4200);
}
function celebrarCategoria(c) {
  if (!ui.fiesta) { toast(`${c.icono} ${c.nombre} completa`); return; }
  document.querySelector(".cele-cat")?.remove();
  const d = document.createElement("div");
  d.className = "cele-cat";
  d.innerHTML = Array.from({ length: 12 }, (_, i) => {
    const a = i / 12 * Math.PI * 2, r = 90 + Math.random() * 40;
    return `<span class="chispa" style="--dx:${Math.cos(a) * r}px;--dy:${Math.sin(a) * r}px">${i % 3 ? "✨" : esc(c.icono)}</span>`;
  }).join("") + `<span class="gran">${esc(c.icono)}</span><span class="txt">¡${esc(c.nombre)} completa!</span>`;
  document.body.appendChild(d);
  if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
  setTimeout(() => d.classList.add("fuera"), 1700);
  setTimeout(() => d.remove(), 2200);
}
function fiesta(prueba = false) {
  if (!ui.fiesta) { toast("¡Maleta completa! Buen viaje ✈️"); return; }
  confeti(60, ["🎉", "✈️", "🧳", "⭐", "🌴"]);
  if (navigator.vibrate) navigator.vibrate([30, 60, 30, 60, 80]);
  document.querySelector(".cele-maleta")?.remove();
  const t = cuenta(todos());
  const d = document.createElement("div");
  d.className = "cele-maleta";
  d.innerHTML = `<div class="caja"><span class="gran">🧳</span><h2>${prueba ? "¡Así se celebra!" : "¡Maleta lista!"}</h2>
    <p>${prueba ? "Esto verás al completar la maleta." : `Los ${t.n} artículos están dentro. ¡Buen viaje! ✈️`}</p>
    <button type="button" class="btn pri">¡Vámonos!</button></div>`;
  const quitar = () => { d.remove(); };
  d.addEventListener("click", quitar);
  document.body.appendChild(d);
  setTimeout(quitar, 7000);
}
function aplicarTema() {
  if (ui.tema === "claro" || ui.tema === "oscuro") document.documentElement.dataset.tema = ui.tema;
  else delete document.documentElement.dataset.tema;
  const oscuro = ui.tema === "oscuro" || (ui.tema !== "claro" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.querySelector("meta[name=theme-color]").content = oscuro ? "#083b48" : "#0e7490";
}

datos = cargar();
aplicarTema();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", aplicarTema);
// Si se abre con #categoría (p. ej. al recargar), entra en ella.
const inicial = location.hash.slice(1);
if (inicial && cat(inicial)) { vista = inicial; history.replaceState(null, "", location.pathname); history.pushState({ cat: inicial }, "", "#" + inicial); }
// Si otra web mete la app dentro de un marco (iframe) para engañar con clics, no se muestra.
if (window.top !== window.self) document.body.textContent = "Abre Mi maleta directamente desde su dirección.";
else pintar();
