// Mi maleta: todo se guarda en este móvil (localStorage).
const CLAVE = "equipaje_v1";
const COLORES = ["#0ea5e9", "#a855f7", "#f97316", "#ef4444", "#22c55e", "#eab308", "#14b8a6", "#ec4899", "#6366f1", "#84cc16"];
const EMOJIS = ("🧳 🎒 👕 👔 👚 🎽 👖 🩳 🩲 🩱 👙 🧦 🧥 🧶 🥼 🤵 👗 😴 🧢 👒 🎩 🧣 🧤 🕶️ 👓 👟 🥾 🥿 👞 👠 🩴 🐊 🎗️ " +
  "🪥 🦷 🧴 🧼 🧽 🪒 🪮 💈 ✂️ 💄 🌸 🧻 🩹 💊 🤢 🌡️ 😬 " +
  "📱 📲 💻 🖥️ ⌨️ 🖱️ 🔌 🔋 🎧 📷 🤳 📺 📡 🎮 🕹️ ⌚ 📘 📖 💡 🏮 🔊 🤖 " +
  "🪪 🛂 ✈️ 🎫 🏨 📝 💶 💳 👛 🏥 🚗 🔑 🗝️ " +
  "☂️ 🎁 🃏 🧸 🪀 🛼 🛴 🚲 🔨 🧰 🪑 🧺 🛣️ 🏊 🤿 🏖️ 🪣 🛟 ⛱️ 🌞 " +
  "🦜 🌻 🪺 🥣 💉 🥛 🍂 🐶 🐱 " +
  "🏠 🅿️ 🥪 🥤 🍽️ 🗑️ 🔥 🚿 ⚡ ♨️ 📶 🪟 🐦 🚕 ⛽ 🧊 ⭐ ❤️ ✅ 📌").split(" ");

let datos;
let filtro = "todo";
let editando = false;
let deshacer = null;

const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function desdeOriginal() {
  return {
    version: 1,
    categorias: LISTA_ORIGINAL.map(([icono, nombre, items], i) => ({
      id: uid(), icono, nombre, color: COLORES[i % COLORES.length], cerrada: false,
      items: items.map(([ic, n, imp, nota]) => ({ id: uid(), icono: ic, nombre: n, importante: !!imp, nota: nota || "", dentro: false }))
    }))
  };
}
function cargar() {
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE));
    if (d && Array.isArray(d.categorias)) return d;
  } catch (e) {}
  return desdeOriginal();
}
function guardar() { localStorage.setItem(CLAVE, JSON.stringify(datos)); }
const copia = () => JSON.parse(JSON.stringify(datos));

// ---------- Pintar ----------
function pintar() {
  const todos = datos.categorias.flatMap(c => c.items);
  const total = todos.length, dentro = todos.filter(i => i.dentro).length;
  const pct = total ? Math.round(dentro / total * 100) : 0;
  $("#ring").style.setProperty("--p", pct);
  $("#pct").textContent = pct + "%";
  $("#totalTxt").textContent = `${dentro} de ${total} en la maleta`;
  $("#totalSub").textContent = total === 0 ? "Añade cosas con ✏️" : dentro === 0 ? "¡Empieza a llenarla!" :
    dentro === total ? "¡Maleta lista! 🎉" : `Faltan ${total - dentro}`;

  document.body.classList.toggle("editing", editando);
  $("#btnEditar").setAttribute("aria-pressed", editando);
  $("#editBanner").hidden = !editando;
  $("#nuevaCat").hidden = !editando;

  let html = "", visibles = 0;
  datos.categorias.forEach((c, ci) => {
    const n = c.items.length, d = c.items.filter(i => i.dentro).length;
    let items = c.items;
    if (!editando && filtro === "pend") items = items.filter(i => !i.dentro);
    if (!editando && filtro === "dentro") items = items.filter(i => i.dentro);
    if (!editando && filtro !== "todo" && items.length === 0) return;
    visibles++;
    const cerrada = c.cerrada && !editando;
    html += `<section class="cat${cerrada ? " closed" : ""}${n && d === n ? " cat-done" : ""}" style="--c:${c.color}" data-c="${c.id}">
      <div class="cat-head">
        <button class="cat-ico" data-a="toggleCat">${esc(c.icono)}</button>
        <button class="cat-info" data-a="toggleCat" style="text-align:left">
          <div class="cat-name">${esc(c.nombre)}${n && d === n ? " ✅" : ""}</div>
          <div class="cat-count">${d} de ${n}</div>
          <div class="bar"><i style="width:${n ? d / n * 100 : 0}%"></i></div>
        </button>
        ${editando ? `<span class="mover">
            <button class="mv" data-a="catUp" ${ci === 0 ? "disabled" : ""}>↑</button>
            <button class="mv" data-a="catDown" ${ci === datos.categorias.length - 1 ? "disabled" : ""}>↓</button></span>`
          : `<span class="chev" data-a="toggleCat">▼</span>`}
        <button class="cat-more" data-a="catMenu" title="Opciones de la categoría">⋯</button>
      </div>
      <ul class="items">
        ${items.map((it, ii) => `<li class="item${it.dentro ? " dentro" : ""}${it.importante ? " imp" : ""}" data-i="${it.id}" data-a="item">
          <span class="it-ico">${esc(it.icono || "📦")}</span>
          <span class="it-txt"><div class="it-name">${esc(it.nombre)}${it.importante ? '<span class="star">⭐</span>' : ""}</div>
            ${it.nota ? `<div class="it-note">${esc(it.nota)}</div>` : ""}</span>
          <span class="mover">
            <button class="mv" data-a="itUp" ${ii === 0 ? "disabled" : ""}>↑</button>
            <button class="mv" data-a="itDown" ${ii === items.length - 1 ? "disabled" : ""}>↓</button></span>
          <span class="check">${it.dentro ? "✓" : ""}</span>
        </li>`).join("")}
      </ul>
      <button class="add-item" data-a="addItem">＋ Añadir a ${esc(c.nombre)}</button>
    </section>`;
  });
  $("#lista").innerHTML = html;
  const vacio = $("#vacio");
  vacio.hidden = visibles > 0;
  if (!visibles) vacio.innerHTML = datos.categorias.length === 0 ? "<b>🧳</b>La maleta no tiene categorías. Pulsa ✏️ para crear una."
    : filtro === "pend" ? "<b>🎉</b>¡No falta nada! Todo está en la maleta." : "<b>🫙</b>Todavía no has metido nada.";
}

// ---------- Acciones ----------
const cat = id => datos.categorias.find(c => c.id === id);
function mover(arr, i, d) { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; }

$("#lista").addEventListener("click", e => {
  const el = e.target.closest("[data-a]"); if (!el) return;
  const c = cat(el.closest("[data-c]")?.dataset.c);
  const itId = el.closest("[data-i]")?.dataset.i;
  const idx = itId ? c.items.findIndex(i => i.id === itId) : -1;
  switch (el.dataset.a) {
    case "toggleCat": if (!editando) { c.cerrada = !c.cerrada; guardar(); pintar(); } else editarCategoria(c); break;
    case "catMenu": menuCategoria(c); break;
    case "catUp": case "catDown": mover(datos.categorias, datos.categorias.indexOf(c), el.dataset.a === "catUp" ? -1 : 1); guardar(); pintar(); break;
    case "itUp": case "itDown": e.stopPropagation(); mover(c.items, idx, el.dataset.a === "itUp" ? -1 : 1); guardar(); pintar(); break;
    case "addItem": editarItem(c, null); break;
    case "item": {
      if (editando) { editarItem(c, c.items[idx]); break; }
      const it = c.items[idx];
      const antes = todoDentro();
      it.dentro = !it.dentro; guardar();
      pintar();
      if (it.dentro) {
        const li = document.querySelector(`[data-i="${it.id}"]`);
        if (li) li.classList.add("pop");
        if (navigator.vibrate) navigator.vibrate(15);
        if (c.items.every(i => i.dentro)) toast(`${c.icono} ${c.nombre} completa`);
        if (!antes && todoDentro()) fiesta();
      }
      break;
    }
  }
});
const todoDentro = () => { const t = datos.categorias.flatMap(c => c.items); return t.length > 0 && t.every(i => i.dentro); };

document.querySelectorAll(".filtros button").forEach(b => b.addEventListener("click", () => {
  filtro = b.dataset.f;
  document.querySelectorAll(".filtros button").forEach(x => x.classList.toggle("on", x === b));
  pintar(); window.scrollTo({ top: 0 });
}));
$("#btnEditar").addEventListener("click", () => { editando = !editando; pintar(); });
$("#btnNuevaCat").addEventListener("click", () => editarCategoria(null));
$("#btnReiniciar").addEventListener("click", () => {
  confirmar("🔄 Reiniciar la maleta", "Todos los artículos volverán a quedar pendientes. La lista no se borra.", "Reiniciar", () => {
    guardarDeshacer();
    datos.categorias.forEach(c => c.items.forEach(i => i.dentro = false));
    guardar(); pintar(); toast("Maleta vacía, lista para el próximo viaje", true);
  });
});
$("#btnMenu").addEventListener("click", menuGeneral);

// ---------- Hojas ----------
const hoja = $("#hoja"), form = $("#hojaForm");
function abrir(html, alMontar) {
  form.innerHTML = html;
  form.onsubmit = null;
  hoja.showModal();
  alMontar && alMontar(form);
}
hoja.addEventListener("click", e => { if (e.target === hoja) hoja.close(); });
const cerrar = () => hoja.close();

function confirmar(titulo, texto, boton, ok, peligro = true) {
  abrir(`<h2>${titulo}</h2><p>${texto}</p>
    <div class="botones"><button type="button" class="btn" data-x>Cancelar</button>
    <button type="button" class="btn ${peligro ? "peligro" : "pri"}" data-ok>${boton}</button></div>`, f => {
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

function editarItem(c, it) {
  const nuevo = !it;
  abrir(`<h2>${nuevo ? "Nuevo artículo en " + esc(c.nombre) : "Editar artículo"}</h2>
    <label class="campo">Nombre<input name="nombre" required value="${esc(it?.nombre || "")}" placeholder="Ej.: Cargador del móvil" autocomplete="off"></label>
    ${selectorIcono(it?.icono || "📦")}
    <label class="campo">Nota (opcional)<input name="nota" value="${esc(it?.nota || "")}" placeholder="Ej.: hay uno en el apartamento" autocomplete="off"></label>
    <label class="toggle">⭐ Importante, que no se olvide<input type="checkbox" name="imp" ${it?.importante ? "checked" : ""}></label>
    ${nuevo ? "" : `<label class="campo">Categoría<select name="cat" style="font:inherit;padding:10px;border-radius:12px;border:2px solid var(--line);background:var(--bg);color:var(--ink)">
      ${datos.categorias.map(x => `<option value="${x.id}" ${x.id === c.id ? "selected" : ""}>${esc(x.icono + " " + x.nombre)}</option>`).join("")}</select></label>`}
    <div class="botones">
      ${nuevo ? `<button type="button" class="btn" data-x>Cancelar</button>` : `<button type="button" class="btn peligro" data-del>🗑️ Borrar</button>`}
      <button class="btn pri">${nuevo ? "Añadir" : "Guardar"}</button></div>`, f => {
    montarIcono(f);
    if (nuevo) setTimeout(() => f.nombre.focus(), 50);
    f.querySelector("[data-x]")?.addEventListener("click", cerrar);
    f.querySelector("[data-del]")?.addEventListener("click", () => {
      guardarDeshacer(); c.items = c.items.filter(x => x !== it); guardar(); cerrar(); pintar(); toast(`«${it.nombre}» borrado`, true);
    });
    f.onsubmit = ev => {
      ev.preventDefault();
      const nombre = f.nombre.value.trim(); if (!nombre) return;
      const val = { nombre, icono: f.icono.value.trim() || "📦", nota: f.nota.value.trim(), importante: f.imp.checked };
      if (nuevo) {
        c.items.push({ id: uid(), dentro: false, ...val }); guardar(); pintar();
        toast(`${val.icono} ${nombre} añadido`);
        editarItem(c, null); // para seguir añadiendo
      } else {
        Object.assign(it, val);
        const destino = cat(f.cat.value);
        if (destino !== c) { c.items = c.items.filter(x => x !== it); destino.items.push(it); }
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
      confirmar(`Borrar ${esc(c.icono + " " + c.nombre)}`, `Se borrará la categoría con sus ${c.items.length} artículos.`, "Borrar", () => {
        guardarDeshacer(); datos.categorias = datos.categorias.filter(x => x !== c); guardar(); pintar(); toast("Categoría borrada", true);
      });
    });
    f.onsubmit = ev => {
      ev.preventDefault();
      const nombre = f.nombre.value.trim(); if (!nombre) return;
      const icono = f.icono.value.trim() || "🗂️";
      if (nueva) datos.categorias.push({ id: uid(), nombre, icono, color: COLORES[datos.categorias.length % COLORES.length], cerrada: false, items: [] });
      else Object.assign(c, { nombre, icono });
      guardar(); cerrar(); pintar();
      if (nueva) setTimeout(() => document.querySelector(`[data-c="${datos.categorias.at(-1).id}"]`)?.scrollIntoView({ behavior: "smooth" }), 50);
    };
  });
}

function menuCategoria(c) {
  abrir(`<h2>${esc(c.icono + " " + c.nombre)}</h2>
    <div class="menu-list">
      <button type="button" data-m="todo"><span>✅</span>Meter todo en la maleta</button>
      <button type="button" data-m="nada"><span>↩️</span>Sacar todo (reiniciar esta categoría)</button>
      <button type="button" data-m="add"><span>➕</span>Añadir un artículo</button>
      <button type="button" data-m="edit"><span>✏️</span>Cambiar nombre o icono</button>
    </div>
    <button type="button" class="btn" data-x>Cerrar</button>`, f => {
    f.querySelector("[data-x]").onclick = cerrar;
    f.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
      const m = b.dataset.m;
      if (m === "todo" || m === "nada") {
        guardarDeshacer(); const antes = todoDentro();
        c.items.forEach(i => i.dentro = m === "todo"); guardar(); cerrar(); pintar();
        if (m === "todo" && !antes && todoDentro()) fiesta();
      } else if (m === "add") editarItem(c, null);
      else editarCategoria(c);
    });
  });
}

function menuGeneral() {
  abrir(`<h2>🧳 Opciones</h2>
    <div class="menu-list">
      <button type="button" data-m="plegar"><span>📁</span>Plegar todas las categorías</button>
      <button type="button" data-m="desplegar"><span>📂</span>Desplegar todas</button>
      <button type="button" data-m="exportar"><span>💾</span>Guardar copia de seguridad</button>
      <button type="button" data-m="importar"><span>📥</span>Cargar copia de seguridad</button>
      <button type="button" data-m="original" class="peligro"><span>♻️</span>Restaurar la lista original</button>
    </div>
    <button type="button" class="btn" data-x>Cerrar</button>`, f => {
    f.querySelector("[data-x]").onclick = cerrar;
    f.querySelectorAll("[data-m]").forEach(b => b.onclick = () => {
      const m = b.dataset.m; cerrar();
      if (m === "plegar" || m === "desplegar") { datos.categorias.forEach(c => c.cerrada = m === "plegar"); guardar(); pintar(); }
      if (m === "exportar") exportar();
      if (m === "importar") $("#fileImport").click();
      if (m === "original") confirmar("♻️ Restaurar la lista original", "Se perderán los artículos y categorías que hayas añadido o cambiado.", "Restaurar", () => {
        guardarDeshacer(); datos = desdeOriginal(); guardar(); pintar(); toast("Lista original restaurada", true);
      });
    });
  });
}

function exportar() {
  const blob = new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `maleta-${new Date().toISOString().slice(0, 10)}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
$("#fileImport").addEventListener("change", async e => {
  const file = e.target.files[0]; e.target.value = ""; if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!d || !Array.isArray(d.categorias)) throw 0;
    guardarDeshacer(); datos = d; guardar(); pintar(); toast("Copia cargada", true);
  } catch { toast("Ese archivo no es una copia de la maleta"); }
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
function fiesta() {
  const f = $("#fiesta"), sim = ["🎉", "✈️", "🧳", "⭐", "🎊", "🌴"];
  f.innerHTML = Array.from({ length: 28 }, () =>
    `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * .8}s">${sim[Math.floor(Math.random() * sim.length)]}</i>`).join("");
  setTimeout(() => f.innerHTML = "", 3800);
  toast("¡Maleta completa! Buen viaje ✈️");
}

datos = cargar();
pintar();
