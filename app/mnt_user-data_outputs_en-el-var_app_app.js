const $ = (id) => document.getElementById(id);

function guardado(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
function guardar(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } }

function mensaje(texto, error) {
  const e = $("estado");
  e.className = error ? "error" : "";
  e.textContent = texto;
  return e;
}

function idVideo(t) {
  t = t.trim();
  if (!t) return "";
  const m = t.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  if (m) return m[1];
  return /^[\w-]{11}$/.test(t) ? t : null;
}

function enlace(href, texto) {
  const a = document.createElement("a");
  a.href = href;
  a.textContent = texto;
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}

function filaLink(etiqueta, url) {
  const fila = document.createElement("div");
  fila.className = "fila-link";
  const titulo = document.createElement("strong");
  titulo.textContent = etiqueta;
  const campo = document.createElement("input");
  campo.type = "text";
  campo.readOnly = true;
  campo.setAttribute("value", url); // el formulario se reinicia después de publicar: así el link no se borra
  campo.value = url;
  campo.setAttribute("aria-label", "Link de " + etiqueta);
  campo.addEventListener("focus", () => campo.select());
  const copiar = document.createElement("button");
  copiar.type = "button";
  copiar.className = "sec";
  copiar.textContent = "Copiar link";
  copiar.addEventListener("click", async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; } catch (err) {
      campo.focus();
      campo.select();
      try { ok = document.execCommand("copy"); } catch (err2) { ok = false; }
    }
    copiar.textContent = ok ? "¡Copiado!" : "Mantené apretado el link para copiarlo";
    setTimeout(() => { copiar.textContent = "Copiar link"; }, 2500);
  });
  const acciones = document.createElement("div");
  acciones.className = "acciones";
  acciones.append(copiar, enlace(url, "Abrir"));
  fila.append(titulo, campo, acciones);
  return fila;
}

function textoParaX(titulo, resumen) {
  const max = 280;
  let t = titulo.trim();
  if (resumen && (t + "\n\n" + resumen).length <= max) t += "\n\n" + resumen;
  if (t.length > max) t = t.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
  return t;
}

function archivoDeBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], "en-el-var.jpg", { type: "image/jpeg" });
}

// Botón para postear en Twitter/X con el texto y la foto de Instagram ya cargados.
function botonTwitter(titulo, resumen, b64Foto) {
  const texto = textoParaX(titulo, resumen);
  const foto = b64Foto ? archivoDeBase64(b64Foto) : null;
  const caja = document.createElement("div");
  caja.className = "accion-x";

  const principal = document.createElement("button");
  principal.type = "button";
  principal.textContent = "Postear en Twitter";
  const aviso = document.createElement("p");
  aviso.className = "chica";
  aviso.textContent = foto
    ? "Se abre el menú de compartir: elegí X (Twitter) y vas a ver el texto y la foto de Instagram listos para publicar."
    : "Se abre X con el texto ya escrito.";

  const acciones = document.createElement("div");
  acciones.className = "acciones";

  function abrirConSoloTexto() {
    window.open("https://x.com/intent/post?text=" + encodeURIComponent(texto), "_blank", "noopener");
  }

  principal.addEventListener("click", async () => {
    if (foto && navigator.canShare && navigator.canShare({ files: [foto] })) {
      try {
        await navigator.share({ files: [foto], text: texto });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return; // cerraste el menú de compartir
      }
    }
    abrirConSoloTexto();
    aviso.textContent = foto
      ? "Se abrió X con el texto. Este navegador no permite adjuntar la foto sola: descargala y agregala en X."
      : "Se abrió X con el texto.";
  });
  caja.append(principal, aviso);

  if (foto) {
    const bajar = document.createElement("a");
    bajar.href = URL.createObjectURL(foto);
    bajar.download = "en-el-var.jpg";
    bajar.textContent = "Descargar la foto";
    const soloTexto = document.createElement("button");
    soloTexto.type = "button";
    soloTexto.className = "sec";
    soloTexto.textContent = "Solo texto";
    soloTexto.addEventListener("click", abrirConSoloTexto);
    acciones.append(soloTexto, bajar);
    caja.append(acciones);
  }
  return caja;
}

/* ---------- Negrita y cursiva ----------
   Se escribe con marcas: **negrita**, *cursiva*, ***ambas***.
   En la web se muestran como formato real. Instagram no admite formato en el texto,
   así que se convierten a letras especiales de Unicode que se ven en negrita o cursiva. */
// Las marcas tienen que ir pegadas al texto: un asterisco suelto (2*3) se deja como está.
const CONT = "[^*\\s](?:[^*]*[^*\\s])?";
const FORMATO = new RegExp("(\\*\\*\\*" + CONT + "\\*\\*\\*|\\*\\*" + CONT + "\\*\\*|\\*" + CONT + "\\*)");
const F3 = new RegExp("^\\*\\*\\*(" + CONT + ")\\*\\*\\*$");
const F2 = new RegExp("^\\*\\*(" + CONT + ")\\*\\*$");
const F1 = new RegExp("^\\*(" + CONT + ")\\*$");
const ESTILOS = { b: [0x1d5d4, 0x1d5ee, 0x1d7ec], i: [0x1d608, 0x1d622, null], bi: [0x1d63c, 0x1d656, 0x1d7ec] };

function partesFormato(texto) {
  return texto.split(FORMATO).filter(Boolean).map((trozo) => {
    let m;
    if ((m = F3.exec(trozo))) return { t: m[1], b: true, i: true };
    if ((m = F2.exec(trozo))) return { t: m[1], b: true, i: false };
    if ((m = F1.exec(trozo))) return { t: m[1], b: false, i: true };
    return { t: trozo, b: false, i: false };
  });
}

function estilizar(texto, negrita, cursiva) {
  const [A, a, d] = ESTILOS[negrita && cursiva ? "bi" : negrita ? "b" : "i"];
  let salida = "";
  for (const c of texto.normalize("NFD")) {
    if (c >= "A" && c <= "Z") salida += String.fromCodePoint(A + c.charCodeAt(0) - 65);
    else if (c >= "a" && c <= "z") salida += String.fromCodePoint(a + c.charCodeAt(0) - 97);
    else if (d && c >= "0" && c <= "9") salida += String.fromCodePoint(d + c.charCodeAt(0) - 48);
    else salida += c;
  }
  return salida;
}

function aUnicode(texto) {
  return partesFormato(texto).map((p) => (p.b || p.i ? estilizar(p.t, p.b, p.i) : p.t)).join("");
}

function pintarFormato(contenedor, texto) {
  contenedor.replaceChildren();
  partesFormato(texto).forEach((p) => {
    let nodo = document.createTextNode(p.t);
    if (p.i) { const e = document.createElement("em"); e.append(nodo); nodo = e; }
    if (p.b) { const e = document.createElement("strong"); e.append(nodo); nodo = e; }
    contenedor.append(nodo);
  });
}

// n = 2 (negrita) o 1 (cursiva): pone o saca las marcas alrededor de lo seleccionado.
function alternar(idArea, n) {
  const t = $(idArea);
  if (t.selectionStart === t.selectionEnd) t.setRangeText("texto", t.selectionStart, t.selectionEnd, "select");
  const a = t.selectionStart;
  const b = t.selectionEnd;
  const v = t.value;
  let izq = 0;
  while (v[a - 1 - izq] === "*") izq++;
  let der = 0;
  while (v[b + der] === "*") der++;
  const m = Math.min(izq, der);
  const quitar = n === 2 ? m >= 2 : m % 2 === 1;
  const marca = "*".repeat(n);
  if (quitar) {
    t.value = v.slice(0, a - n) + v.slice(a, b) + v.slice(b + n);
    t.setSelectionRange(a - n, b - n);
  } else {
    t.value = v.slice(0, a) + marca + v.slice(a, b) + marca + v.slice(b);
    t.setSelectionRange(a + n, b + n);
  }
  t.focus();
  t.dispatchEvent(new Event("input"));
}

function actualizarPrevias() {
  const web = $("texto").value;
  $("previaTexto").hidden = !web.includes("*");
  if (!$("previaTexto").hidden) {
    const caja = $("previaTexto").querySelector(".contenido");
    caja.replaceChildren();
    web.split(/\n\s*\n/).filter((p) => p.trim()).forEach((p) => {
      const parrafo = document.createElement("p");
      parrafo.style.margin = "0 0 0.5rem";
      pintarFormato(parrafo, p.trim());
      caja.append(parrafo);
    });
  }
  const ig = $("textoIg").value;
  $("previaIg").hidden = !ig.includes("*");
  if (!$("previaIg").hidden) $("previaIg").querySelector(".contenido").textContent = aUnicode(ig);
}

document.querySelectorAll(".fmt").forEach((b) => b.addEventListener("click", () => alternar(b.dataset.area, Number(b.dataset.n))));
$("texto").addEventListener("input", actualizarPrevias);
$("textoIg").addEventListener("input", actualizarPrevias);

function aBase64(blob) {
  return new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1]);
    r.onerror = no;
    r.readAsDataURL(blob);
  });
}

/* ---------- Editor de encuadre ---------- */
const lienzo = $("lienzo");
const ctx = lienzo.getContext("2d");
const ed = { img: null, s: 1, min: 1, max: 4, ox: 0, oy: 0, W: 0, H: 0, resolver: null };
const punteros = new Map();
let distAnterior = 0;

function limitar() {
  const cw = lienzo.width, ch = lienzo.height;
  const w = ed.img.width * ed.s, h = ed.img.height * ed.s;
  ed.ox = w >= cw ? Math.min(0, Math.max(cw - w, ed.ox)) : Math.min(cw - w, Math.max(0, ed.ox));
  ed.oy = h >= ch ? Math.min(0, Math.max(ch - h, ed.oy)) : Math.min(ch - h, Math.max(0, ed.oy));
}

function dibujar() {
  const cw = lienzo.width, ch = lienzo.height;
  ctx.fillStyle = $("fondo").value;
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(ed.img, ed.ox, ed.oy, ed.img.width * ed.s, ed.img.height * ed.s);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < 3; i++) {
    ctx.moveTo((cw * i) / 3, 0); ctx.lineTo((cw * i) / 3, ch);
    ctx.moveTo(0, (ch * i) / 3); ctx.lineTo(cw, (ch * i) / 3);
  }
  ctx.stroke();
  $("zoom").value = Math.round(((ed.s - ed.min) / (ed.max - ed.min)) * 1000);
}

function zoomA(s2, cx, cy) {
  s2 = Math.min(ed.max, Math.max(ed.min, s2));
  const r = s2 / ed.s;
  ed.ox = cx - (cx - ed.ox) * r;
  ed.oy = cy - (cy - ed.oy) * r;
  ed.s = s2;
  limitar();
  dibujar();
}

function aLienzo(x, y) {
  const r = lienzo.getBoundingClientRect();
  const k = lienzo.width / r.width;
  return [(x - r.left) * k, (y - r.top) * k];
}

function datosPinza() {
  const [a, b] = [...punteros.values()];
  return { dist: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
}

lienzo.addEventListener("pointerdown", (e) => {
  lienzo.setPointerCapture(e.pointerId);
  punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
  distAnterior = punteros.size === 2 ? datosPinza().dist : 0;
});
lienzo.addEventListener("pointermove", (e) => {
  const previo = punteros.get(e.pointerId);
  if (!previo || !ed.img) return;
  punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (punteros.size === 1) {
    const k = lienzo.width / lienzo.getBoundingClientRect().width;
    ed.ox += (e.clientX - previo.x) * k;
    ed.oy += (e.clientY - previo.y) * k;
    limitar();
    dibujar();
  } else if (punteros.size === 2) {
    const p = datosPinza();
    if (distAnterior) {
      const [cx, cy] = aLienzo(p.cx, p.cy);
      zoomA(ed.s * (p.dist / distAnterior), cx, cy);
    }
    distAnterior = p.dist;
  }
});
function soltar(e) { punteros.delete(e.pointerId); distAnterior = 0; }
lienzo.addEventListener("pointerup", soltar);
lienzo.addEventListener("pointercancel", soltar);
lienzo.addEventListener("wheel", (e) => {
  if (!ed.img) return;
  e.preventDefault();
  const [cx, cy] = aLienzo(e.clientX, e.clientY);
  zoomA(ed.s * (e.deltaY < 0 ? 1.1 : 1 / 1.1), cx, cy);
}, { passive: false });
$("zoom").addEventListener("input", () => {
  const s2 = ed.min + ((ed.max - ed.min) * $("zoom").value) / 1000;
  zoomA(s2, lienzo.width / 2, lienzo.height / 2);
});
$("fondo").addEventListener("change", () => ed.img && dibujar());

async function abrirEditor(archivo, W, H) {
  const bmp = await createImageBitmap(archivo);
  ed.img = bmp;
  ed.W = W;
  ed.H = H;
  lienzo.width = W >= H ? 960 : 720;
  lienzo.height = Math.round((lienzo.width * H) / W);
  const cover = Math.max(lienzo.width / bmp.width, lienzo.height / bmp.height);
  ed.min = Math.min(lienzo.width / bmp.width, lienzo.height / bmp.height);
  ed.max = cover * 4;
  ed.s = cover;
  ed.ox = (lienzo.width - bmp.width * cover) / 2;
  ed.oy = (lienzo.height - bmp.height * cover) / 2;
  $("editor").hidden = false;
  document.body.style.overflow = "hidden";
  dibujar();
  return new Promise((res) => { ed.resolver = res; });
}

function cerrarEditor(resultado) {
  $("editor").hidden = true;
  document.body.style.overflow = "";
  const res = ed.resolver;
  ed.resolver = null;
  ed.img = null;
  if (res) res(resultado);
}

$("edCancelar").addEventListener("click", () => cerrarEditor(null));
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("editor").hidden) cerrarEditor(null); });
$("edListo").addEventListener("click", async () => {
  if (!ed.img) return;
  const c = document.createElement("canvas");
  c.width = ed.W;
  c.height = ed.H;
  const k = ed.W / lienzo.width;
  const x = c.getContext("2d");
  x.fillStyle = $("fondo").value;
  x.fillRect(0, 0, ed.W, ed.H);
  x.imageSmoothingQuality = "high";
  x.drawImage(ed.img, ed.ox * k, ed.oy * k, ed.img.width * ed.s * k, ed.img.height * ed.s * k);
  const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.88));
  cerrarEditor({ b64: await aBase64(blob), url: URL.createObjectURL(blob) });
});

/* ---------- Las dos imágenes: web e Instagram ---------- */
const slots = {
  web: { P: "Web", archivo: null, b64: "", url: "", tam: () => [1600, 900] },
  ig: { P: "Ig", archivo: null, b64: "", url: "", tam: () => [1080, 1440] }
};

function mostrar(clave) {
  const s = slots[clave];
  const hay = Boolean(s.b64);
  $("img" + s.P).hidden = !hay;
  $("txt" + s.P).hidden = hay;
  if (hay) $("img" + s.P).src = s.url;
  $("editar" + s.P).hidden = !hay;
  $("quitar" + s.P).hidden = !hay;
  $("usarWeb").hidden = !slots.web.archivo;
  if (clave === "ig") $("cInstagram").checked = hay;
}

function vaciar(clave) {
  const s = slots[clave];
  if (s.url) URL.revokeObjectURL(s.url);
  s.archivo = null;
  s.b64 = "";
  s.url = "";
  mostrar(clave);
}

async function encuadrar(clave, archivo) {
  const s = slots[clave];
  const [W, H] = s.tam();
  let r;
  try {
    r = await abrirEditor(archivo, W, H);
  } catch (e) {
    mensaje("No se pudo abrir la imagen. Probá con otra.", true);
    return;
  }
  if (!r) return;
  if (s.url) URL.revokeObjectURL(s.url);
  s.archivo = archivo;
  s.b64 = r.b64;
  s.url = r.url;
  mensaje("");
  mostrar(clave);
}

["web", "ig"].forEach((clave) => {
  const P = slots[clave].P;
  $("vista" + P).addEventListener("click", () => $("archivo" + P).click());
  $("archivo" + P).addEventListener("change", () => {
    const f = $("archivo" + P).files[0];
    $("archivo" + P).value = "";
    if (f) encuadrar(clave, f);
  });
  $("editar" + P).addEventListener("click", () => slots[clave].archivo && encuadrar(clave, slots[clave].archivo));
  $("quitar" + P).addEventListener("click", () => vaciar(clave));
});
$("usarWeb").addEventListener("click", () => slots.web.archivo && encuadrar("ig", slots.web.archivo));

/* ---------- Conexión y envío ---------- */
$("url").value = guardado("ev_url");
$("clave").value = guardado("ev_clave");
if (!$("url").value || !$("clave").value) $("conexion").open = true;
$("url").addEventListener("change", () => guardar("ev_url", $("url").value.trim()));
$("clave").addEventListener("change", () => guardar("ev_clave", $("clave").value));

$("form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const url = $("url").value.trim().replace(/\/$/, "");
  const clave = $("clave").value;
  guardar("ev_url", url);
  guardar("ev_clave", clave);
  if (!url || !clave) { $("conexion").open = true; mensaje("Completá la dirección del servicio y la clave en \"Conexión\".", true); return; }

  const titulo = $("titulo").value.trim();
  const texto = $("texto").value.trim();
  if (titulo.length < 3) { mensaje("Falta el título.", true); return; }
  if (texto.length < 3) { mensaje("Falta el texto de la nota.", true); return; }
  const video = idVideo($("video").value);
  if (video === null) { mensaje("El link de YouTube no es válido.", true); return; }
  const enInstagram = $("cInstagram").checked;
  const textoInstagramFinal = aUnicode($("textoIg").value.trim());
  if (textoInstagramFinal.length > 2200) { mensaje("El texto de Instagram, con el formato aplicado, supera el límite. Acortalo o usá menos negrita y cursiva.", true); return; }
  if (enInstagram && !slots.ig.b64) { mensaje("Para publicar en Instagram falta elegir la imagen de Instagram.", true); return; }

  $("enviar").disabled = true;
  mensaje("Publicando…");
  try {
    const r = await fetch(url + "/publicar", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + clave },
      body: JSON.stringify({
        titulo, texto, video,
        resumen: $("resumen").value.trim(),
        categoria: $("categoria").value,
        destacada: $("destacada").checked,
        instagram: enInstagram,
        textoInstagram: textoInstagramFinal,
        imagen: slots.web.b64,
        imagenInstagram: slots.ig.b64
      })
    });
    const datos = await r.json();
    if (!r.ok || !datos.ok) throw new Error(datos.error || "No se pudo publicar");
    const web = datos.canales.web;
    const ig = datos.canales.instagram;
    const e = mensaje("¡Publicada! Estos son los links para copiar:");
    e.append(filaLink("Web (se ve en uno o dos minutos)", web.url));
    if (ig && ig.ok) {
      if (ig.permalink) e.append(filaLink("Instagram", ig.permalink));
      else e.append(document.createTextNode("Instagram: publicada (Instagram no devolvió el link; buscala en el perfil)."));
    } else if (ig) {
      const fallo = document.createElement("p");
      fallo.className = "error";
      fallo.textContent = "Instagram: no se pudo publicar (" + ig.error + "). La nota ya está en la web: no la envíes de nuevo o se va a duplicar.";
      e.append(fallo);
    }
    if (!ig || ig.ok) e.append(botonTwitter(titulo, $("resumen").value.trim(), slots.ig.b64));
    e.scrollIntoView({ block: "center", behavior: "smooth" });
    $("form").reset();
    actualizarPrevias();
    vaciar("web");
    vaciar("ig");
  } catch (err) {
    mensaje("Error: " + err.message, true);
  } finally {
    $("enviar").disabled = false;
  }
});

$("probarIg").addEventListener("click", async () => {
  const url = $("url").value.trim().replace(/\/$/, "");
  const clave = $("clave").value;
  const salida = $("resProbar");
  if (!url || !clave) { salida.textContent = "Completá la dirección del servicio y la clave."; return; }
  salida.textContent = "Probando…";
  salida.scrollIntoView({ block: "center", behavior: "smooth" });
  try {
    const r = await fetch(url + "/instagram/probar", { method: "POST", headers: { Authorization: "Bearer " + clave } });
    const d = await r.json();
    if (!r.ok || !d.ok) throw new Error(d.error || "No se pudo probar");
    if (d.coincide && d.usuario) salida.textContent = "Conectado a la cuenta @" + d.usuario + ".";
    else if (d.cuentas.length) salida.textContent = "El token da acceso a: " + d.cuentas.map((u) => "@" + u).join(", ") + ". Si hay más de una, hay que cargar IG_USER_ID con la del medio.";
    else salida.textContent = "El token no tiene ninguna cuenta de Instagram asignada.";
  } catch (err) {
    salida.textContent = "Error: " + err.message;
  }
  salida.scrollIntoView({ block: "center", behavior: "smooth" });
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
