// Prueba automática de seguridad de Mi maleta.
// Uso:  node pruebas/seguridad.cjs      (necesita Node 18+ y Playwright con Chromium)
//
// Comprueba:
//  1. Sin secretos en los archivos del repositorio ni en el historial de git.
//  2. index.html tiene CSP en <meta>, sin scripts en línea ni dominios externos.
//  3. Ningún archivo de la app se conecta a otros dominios.
//  4. Datos maliciosos (en localStorage o en una copia importada) se muestran
//     como texto: no se ejecuta código ni se crean etiquetas.
//  5. La app solo lee y escribe sus propias claves de localStorage
//     (no toca, por ejemplo, el token de Hábitos «habitos_v1_hab»).
//  6. La copia exportada no lleva más que la lista de la maleta.
//  7. La app no hace peticiones a otros dominios.
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { execSync } = require("child_process");
const { chromium } = require("playwright");

const RAIZ = path.resolve(__dirname, "..");
const APP = ["index.html", "app.js", "lista.js", "tema.js", "sw.js", "estilos.css", "app.webmanifest"];
let fallos = 0, ok = 0;
const comprobar = (cond, texto) => { if (cond) { ok++; console.log("  ✓ " + texto); } else { fallos++; console.log("  ✗ " + texto); } };
const leer = f => fs.existsSync(path.join(RAIZ, f)) ? fs.readFileSync(path.join(RAIZ, f), "utf8") : "";

// Patrones de secretos (tokens de GitHub, Habitica/UUID, claves de API, contraseñas...)
const SECRETOS = [
  /ghp_[A-Za-z0-9]{20,}/, /github_pat_[A-Za-z0-9_]{20,}/, /\bsk-[A-Za-z0-9]{20,}/, /AIza[0-9A-Za-z_-]{30,}/,
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i,
  /(api[_-]?key|x-api-key|password|contrase(ñ|n)a|secret|bearer)\s*[:=]\s*["'][^"']{6,}/i,
  /habitos_v1_hab/
];

function pruebaSecretos() {
  console.log("\n1 · Secretos");
  const archivos = execSync("git ls-files", { cwd: RAIZ, encoding: "utf8" }).split("\n").filter(f => f && !/\.png$/.test(f) && !f.startsWith("pruebas/"));
  const enArchivos = archivos.filter(f => SECRETOS.some(re => re.test(leer(f))));
  comprobar(enArchivos.length === 0, "ningún secreto en los archivos actuales" + (enArchivos.length ? " → " + enArchivos.join(", ") : ""));
  let historial = "";
  try { historial = execSync("git log --all -p --no-color -- . ':(exclude)pruebas' ':(exclude)*.png'", { cwd: RAIZ, encoding: "utf8", maxBuffer: 1 << 28 }); } catch (e) {}
  const enHistorial = SECRETOS.filter(re => re.test(historial));
  comprobar(historial.length > 0 && enHistorial.length === 0, "ningún secreto en el historial de git" + (enHistorial.length ? " → " + enHistorial.join(", ") : ""));
}

function pruebaEstatica() {
  console.log("\n2 · CSP y conexiones en el código");
  const html = leer("index.html");
  const m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  comprobar(!!m, "index.html tiene una CSP en <meta>");
  const csp = m ? m[1] : "";
  comprobar(/default-src 'none'/.test(csp), "CSP: todo bloqueado por defecto (default-src 'none')");
  comprobar(/script-src 'self'(;|$)/.test(csp), "CSP: solo scripts propios (script-src 'self')");
  comprobar(!/unsafe-eval|https?:|\*/.test(csp), "CSP: sin 'unsafe-eval', sin comodines ni dominios externos");
  comprobar(/object-src 'none'/.test(csp) && /base-uri 'none'/.test(csp), "CSP: object-src y base-uri bloqueados");
  comprobar(html.indexOf("Content-Security-Policy") < html.indexOf("<script"), "la CSP va antes que cualquier script");
  comprobar(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), "index.html no tiene scripts en línea");
  comprobar(!/\son[a-z]+\s*=/.test(html), "index.html no tiene manejadores onclick=… en línea");
  const externos = APP.filter(f => fs.existsSync(path.join(RAIZ, f)) && /https?:\/\/(?!www\.w3\.org)/.test(leer(f).replace(/^\s*\/\/.*$/gm, "")));
  comprobar(externos.length === 0, "ningún archivo de la app apunta a otros dominios" + (externos.length ? " → " + externos.join(", ") : ""));
  const js = leer("app.js") + leer("tema.js") + leer("sw.js");
  comprobar(!/\beval\(|new Function\(|document\.write\(|insertAdjacentHTML\(|outerHTML\s*=/.test(js), "sin eval, new Function, document.write ni outerHTML");
  comprobar(!/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource)\b/.test(leer("app.js") + leer("tema.js")), "la app no hace peticiones de red (solo el service worker, a su propia carpeta)");
  const claves = [...(leer("app.js") + leer("tema.js")).matchAll(/localStorage\.(getItem|setItem|removeItem)\(([^)]*)\)/g)].map(x => x[2].split(",")[0].trim());
  comprobar(claves.length > 0 && claves.every(k => /^(CLAVE|CLAVE_UI|"equipaje_ui")$/.test(k)), "localStorage solo con las claves propias: " + [...new Set(claves)].join(", "));
  comprobar(!/localStorage\.(key|clear)\(|Object\.keys\(localStorage\)|localStorage\.length/.test(leer("app.js") + leer("tema.js")), "no recorre ni borra el localStorage de las demás apps");
}

// Servidor estático mínimo (la app vive en /maleta/ como en GitHub Pages)
function servidor() {
  const tipos = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json" };
  const s = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (!p.startsWith("/maleta/")) { res.writeHead(404); return res.end(); }
    p = p.slice("/maleta/".length) || "index.html";
    const f = path.join(RAIZ, path.normalize(p));
    if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": tipos[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => s.listen(0, "127.0.0.1", () => r(s)));
}

const ATAQUE = `"><img src=x onerror="window.__pwned=1"><script>window.__pwned=2</script><svg onload="window.__pwned=3">`;
const ATAQUE_ID = `x" onmouseover="window.__pwned=4" data-x="`;
function datosMaliciosos() {
  return {
    version: 2,
    categorias: [{
      id: ATAQUE_ID, nombre: "Ropa" + ATAQUE, icono: ATAQUE, color: `red;background-image:url(https://evil.example/c.png)" onclick="window.__pwned=5`,
      grupos: [{ id: ATAQUE_ID + "g", nombre: "Sub" + ATAQUE, icono: ATAQUE, cerrado: false }],
      items: [
        { id: ATAQUE_ID, nombre: "Calcetines" + ATAQUE, icono: ATAQUE, nota: ATAQUE, importante: true, dentro: false, omitido: false, grupo: "" },
        { id: "b2", nombre: { toString: null }, icono: 5, nota: ["<b>x</b>"], dentro: "sí", grupo: ATAQUE_ID + "g" },
        "no soy un objeto"
      ]
    }, { id: "c2", nombre: "Otra" + ATAQUE, icono: "🧳", color: "#22c55e", items: "no es una lista" }]
  };
}

async function pruebaNavegador(sinCsp) {
  console.log(sinCsp ? "\n===== Otra vez SIN la CSP: la limpieza de datos tiene que proteger por sí sola =====" : "\n===== Navegador con la CSP activa =====");
  const srv = await servidor();
  const base = `http://127.0.0.1:${srv.address().port}/maleta/`;
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ serviceWorkers: "block", bypassCSP: !!sinCsp });
    const peticiones = [], cspErrores = [], errores = [];
    ctx.on("request", r => peticiones.push(r.url()));
    const page = await ctx.newPage();
    page.on("console", m => { if (/Content Security Policy/i.test(m.text())) cspErrores.push(m.text()); });
    page.on("pageerror", e => errores.push(e.message));
    page.on("dialog", d => { errores.push("diálogo: " + d.message()); d.dismiss(); });

    console.log("\n3 · Carga normal");
    await page.goto(base);
    await page.waitForSelector(".tile");
    comprobar(errores.length === 0, "la app carga sin errores" + (errores.length ? " → " + errores.join(" | ") : ""));
    comprobar(cspErrores.length === 0, "la CSP no bloquea nada de la propia app" + (cspErrores.length ? " → " + cspErrores[0] : ""));
    await page.click(".tile");
    await page.waitForSelector(".card");
    await page.click(".card");
    await page.click("[data-a=volver]");
    await page.click("[data-a=menu]");
    await page.click("[data-m=ajustes]");
    await page.click("[data-x]");
    comprobar(errores.length === 0 && cspErrores.length === 0, "navegar, marcar y abrir menús funciona con la CSP");

    console.log("\n4 · Datos maliciosos guardados en localStorage (p. ej. por otra app del dominio)");
    // 4a · Ataque real comprobado en la revisión: un id con HTML robaba el token de Hábitos.
    await page.evaluate(() => {
      localStorage.setItem("habitos_v1_hab", JSON.stringify({ token: "TOKEN-DE-PRUEBA" }));
      localStorage.setItem("equipaje_v1", JSON.stringify({ version: 2, categorias: [{
        id: `x"><img src=x onerror="window.__robado=localStorage.getItem('habitos_v1_hab')">`, nombre: "Ropa", icono: "👕", color: "#0ea5e9", grupos: [],
        items: [{ id: `y"><img src=x onerror="window.__robado=2">`, nombre: "Calcetines", icono: "🧦", nota: "", grupo: "" }] }] }));
    });
    await page.reload();
    await page.waitForSelector(".tile");
    await page.click(".tile").catch(() => {});
    await page.waitForTimeout(400);
    comprobar(await page.evaluate(() => window.__robado) === undefined, "un id con HTML no puede robar el token de Hábitos (fallo encontrado y corregido)");

    await page.evaluate(([d, hab]) => {
      localStorage.setItem("habitos_v1_hab", hab);
      localStorage.setItem("otra_app", "no tocar");
      localStorage.setItem("equipaje_v1", JSON.stringify(d));
    }, [datosMaliciosos(), JSON.stringify({ token: "TOKEN-DE-PRUEBA" })]);
    await page.addInitScript(() => {
      window.__leidas = []; window.__escritas = [];
      const g = Storage.prototype.getItem, s = Storage.prototype.setItem, r = Storage.prototype.removeItem, k = Storage.prototype.key;
      Storage.prototype.getItem = function (x) { window.__leidas.push(x); return g.call(this, x); };
      Storage.prototype.setItem = function (x, v) { window.__escritas.push(x); return s.call(this, x, v); };
      Storage.prototype.removeItem = function (x) { window.__escritas.push("borrar:" + x); return r.call(this, x); };
      Storage.prototype.key = function (i) { window.__leidas.push("key(" + i + ")"); return k.call(this, i); };
    });
    errores.length = 0;
    await page.goto(base);
    await page.waitForSelector(".tile");
    const recorrer = async () => {
      await page.hover(".tile").catch(() => {});
      await page.click(".tile");
      await page.waitForSelector("#lista .panel");
      await page.hover(".card").catch(() => {});
      await page.click("[data-a=editar]");
      await page.click(".card");
      await page.waitForSelector("#hoja[open]");
      await page.click("#hoja .btn.pri");
      await page.click("[data-a=editar]");
      await page.click("[data-a=catMenu]");
      await page.click("[data-x]");
    };
    await recorrer();
    await page.waitForTimeout(300);
    const pwned = await page.evaluate(() => window.__pwned);
    comprobar(pwned === undefined, "no se ejecuta código inyectado" + (pwned ? " → ejecutado vector " + pwned : ""));
    const etiquetas = await page.evaluate(() => document.querySelectorAll("body img, body svg, body script:not([src]), [onerror], [onload], [onmouseover], [onclick]").length);
    comprobar(etiquetas === 0, "no aparece ninguna etiqueta ni atributo inyectado");
    const visible = await page.evaluate(() => document.body.textContent.includes("<img src=x"));
    comprobar(visible, "el texto malicioso se ve como texto normal");
    comprobar(errores.length === 0, "la app no se rompe con datos mal formados" + (errores.length ? " → " + errores.join(" | ") : ""));
    const { leidas, escritas } = await page.evaluate(() => ({ leidas: window.__leidas, escritas: window.__escritas }));
    const ajenas = [...leidas, ...escritas].filter(k => !/^(borrar:)?equipaje_(v1|ui)$/.test(k));
    comprobar(ajenas.length === 0, "solo lee y escribe equipaje_v1 y equipaje_ui" + (ajenas.length ? " → " + [...new Set(ajenas)].join(", ") : ""));
    const intactas = await page.evaluate(() => localStorage.getItem("habitos_v1_hab") && localStorage.getItem("otra_app") === "no tocar");
    comprobar(!!intactas, "las claves de otras apps siguen intactas");

    console.log("\n5 · Copia de seguridad importada con datos maliciosos");
    await page.evaluate(() => { localStorage.removeItem("equipaje_v1"); window.__pwned = undefined; });
    await page.goto(base);
    await page.waitForSelector(".tile");
    errores.length = 0;
    const archivo = path.join(require("os").tmpdir(), "maleta-maliciosa.json");
    fs.writeFileSync(archivo, JSON.stringify(datosMaliciosos()));
    await page.setInputFiles("#fileImport", archivo);
    await page.waitForSelector("#hoja[open] [data-ok]");
    await page.click("#hoja [data-ok]");
    await recorrer();
    await page.waitForTimeout(300);
    comprobar(await page.evaluate(() => window.__pwned) === undefined, "importar la copia no ejecuta código");
    comprobar(await page.evaluate(() => document.querySelectorAll("body img, body svg, [onerror], [onload], [onmouseover], [onclick]").length) === 0, "ni crea etiquetas o atributos");
    const guardado = await page.evaluate(() => JSON.parse(localStorage.getItem("equipaje_v1")));
    const idsOk = guardado.categorias.every(c => /^[A-Za-z0-9_-]{1,40}$/.test(c.id) && /^#[0-9a-fA-F]{3,8}$/.test(c.color) &&
      c.items.every(i => /^[A-Za-z0-9_-]{1,40}$/.test(i.id) && typeof i.nombre === "string" && typeof i.dentro === "boolean"));
    comprobar(idsOk, "la copia se limpia antes de guardarse (ids, colores y tipos válidos)");
    comprobar(errores.length === 0, "sin errores al importar" + (errores.length ? " → " + errores.join(" | ") : ""));
    const grande = path.join(require("os").tmpdir(), "maleta-grande.json");
    fs.writeFileSync(grande, JSON.stringify({ categorias: [{ nombre: "x".repeat(3e6), items: [] }] }));
    await page.setInputFiles("#fileImport", grande);
    await page.waitForTimeout(300);
    comprobar(!(await page.evaluate(() => document.querySelector("#hoja").open)), "rechaza archivos demasiado grandes");

    console.log("\n6 · Copia exportada");
    await page.evaluate(() => { localStorage.removeItem("equipaje_v1"); });
    await page.goto(base);
    await page.waitForSelector(".tile");
    await page.evaluate(() => { navigator.canShare = undefined; });
    await page.click("[data-a=menu]");
    await page.click("[data-m=ajustes]");
    const [descarga] = await Promise.all([page.waitForEvent("download"), page.click("[data-copia=guardar]")]);
    const exportado = fs.readFileSync(await descarga.path(), "utf8");
    const obj = JSON.parse(exportado);
    comprobar(Object.keys(obj).sort().join() === "categorias,version", "la copia solo contiene la versión y las categorías");
    comprobar(!/habitos|TOKEN-DE-PRUEBA|otra_app|equipaje_ui/.test(exportado), "la copia no incluye datos de otras apps ni ajustes");

    console.log("\n7 · Conexiones");
    const fuera = peticiones.filter(u => !u.startsWith(base) && !u.startsWith("blob:") && !u.startsWith("data:"));
    comprobar(fuera.length === 0, "ninguna petición fuera de la carpeta de la app" + (fuera.length ? " → " + [...new Set(fuera)].join(", ") : ""));
    comprobar(cspErrores.filter(t => !/evil\.example/.test(t)).length === 0, "la CSP no ha tenido que bloquear nada propio");

    console.log("\n8 · Dentro de un marco (clickjacking)");
    const p2 = await ctx.newPage();
    await p2.setContent(`<iframe src="${base}" width="400" height="600"></iframe>`);
    await p2.waitForTimeout(800);
    const enMarco = await p2.frames()[1].evaluate(() => document.querySelectorAll(".tile").length).catch(() => 0);
    comprobar(enMarco === 0, "la app no se muestra dentro de páginas ajenas");
  } finally {
    await browser.close();
    srv.close();
  }
}

(async () => {
  pruebaSecretos();
  pruebaEstatica();
  await pruebaNavegador(false);
  await pruebaNavegador(true);
  console.log(`\n${ok} correctas, ${fallos} fallidas`);
  process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
