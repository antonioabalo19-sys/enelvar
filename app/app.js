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

// Para X se usa el texto de la nota, sin formato (X no lo admite) y sin el link. Máximo 280 caracteres.
function textoParaX(marcas) {
  const max = 280;
  let t = partesFormato(marcas).map((p) => p.t).join("").trim();
  const recortado = t.length > max;
  if (recortado) t = t.slice(0, max - 1).replace(/\s+\S*$/, "") + "…";
  return { texto: t, recortado };
}

function archivoDeBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], "en-el-var.jpg", { type: "image/jpeg" });
}

// Botón para postear en Twitter/X con el texto y la foto de Instagram ya cargados.
function botonTwitter(marcas, b64Foto) {
  const { texto, recortado } = textoParaX(marcas);
  const foto = b64Foto ? archivoDeBase64(b64Foto) : null;
  const caja = document.createElement("div");
  caja.className = "accion-x";

  const principal = document.createElement("button");
  principal.type = "button";
  principal.textContent = "Postear en Twitter";
  const aviso = document.createElement("p");
  aviso.className = "chica";
  aviso.textContent = (foto
    ? "Se abre el menú de compartir: elegí X (Twitter) y vas a ver el texto y la foto de Instagram listos para publicar."
    : "Se abre X con el texto ya escrito.") + (recortado ? " El texto era más largo que 280 caracteres, así que se recortó: revisalo antes de postear." : "");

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

// Convierte lo que se ve en el editor (con negrita y cursiva reales) al texto con marcas ** y *.
function aMarcas(editor) {
  let salida = "";
  const envolver = (texto, negrita, cursiva) => {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(texto);
    if (!m[2] || (!negrita && !cursiva)) return texto;
    const marca = negrita && cursiva ? "***" : negrita ? "**" : "*";
    return m[1] + marca + m[2] + marca + m[3];
  };
  const recorrer = (nodo, negrita, cursiva) => {
    if (nodo.nodeType === 3) { salida += envolver(nodo.nodeValue.replace(/\u00a0/g, " "), negrita, cursiva); return; }
    if (nodo.nodeType !== 1) return;
    const tag = nodo.tagName;
    if (tag === "BR") { salida += "\n"; return; }
    const estilo = nodo.style || {};
    const nb = negrita || tag === "B" || tag === "STRONG" || estilo.fontWeight === "bold" || Number(estilo.fontWeight) >= 600;
    const ni = cursiva || tag === "I" || tag === "EM" || estilo.fontStyle === "italic";
    const bloque = tag === "DIV" || tag === "P";
    if (bloque && salida && !salida.endsWith("\n")) salida += "\n";
    nodo.childNodes.forEach((hijo) => recorrer(hijo, nb, ni));
    if (bloque && !salida.endsWith("\n")) salida += "\n";
  };
  editor.childNodes.forEach((n) => recorrer(n, false, false));
  return salida.replace(/\n{3,}/g, "\n\n").trim();
}

function actualizarPrevias() {
  const web = aMarcas($("texto"));
  $("previaTexto").hidden = !web;
  if (web) {
    const caja = $("previaTexto").querySelector(".contenido");
    caja.replaceChildren();
    web.split(/\n\s*\n/).filter((p) => p.trim()).forEach((p) => {
      const parrafo = document.createElement("p");
      parrafo.style.margin = "0 0 0.5rem";
      pintarFormato(parrafo, p.trim());
      caja.append(parrafo);
    });
  }
  // La vista previa de Instagram/Facebook solo aparece si el texto tiene negrita o cursiva y alguno de los dos está marcado.
  const conFormatoEspecial = web && aUnicode(web) !== web;
  const sale = $("cInstagram").checked || $("cFacebook").checked;
  $("previaIg").hidden = !(conFormatoEspecial && sale);
  if (!$("previaIg").hidden) $("previaIg").querySelector(".contenido").textContent = aUnicode(web);
}

document.querySelectorAll(".fmt").forEach((boton) => {
  // Evita que el botón le saque la selección al texto.
  boton.addEventListener("pointerdown", (e) => e.preventDefault());
  boton.addEventListener("mousedown", (e) => e.preventDefault());
  boton.addEventListener("click", () => {
    const editor = $(boton.dataset.area);
    editor.focus();
    document.execCommand(boton.dataset.cmd);
    actualizarPrevias();
    actualizarBotones();
  });
});

function actualizarBotones() {
  const sel = window.getSelection();
  if (!sel || !sel.anchorNode) return;
  document.querySelectorAll(".editor").forEach((ed) => {
    if (!ed.contains(sel.anchorNode)) return;
    document.querySelectorAll('.fmt[data-area="' + ed.id + '"]').forEach((b) => {
      b.setAttribute("aria-pressed", String(document.queryCommandState(b.dataset.cmd)));
    });
  });
}
document.addEventListener("selectionchange", actualizarBotones);

document.querySelectorAll(".editor").forEach((ed) => {
  ed.addEventListener("input", () => {
    if (ed.textContent === "") ed.innerHTML = "";
    actualizarPrevias();
  });
  // Al pegar, entra solo el texto (sin el formato de donde se copió).
  ed.addEventListener("paste", (e) => {
    e.preventDefault();
    const t = (e.clipboardData || window.clipboardData).getData("text/plain");
    document.execCommand("insertText", false, t);
  });
});
$("lblTexto").addEventListener("click", () => $("texto").focus());
$("cInstagram").addEventListener("change", actualizarPrevias);
$("cFacebook").addEventListener("change", actualizarPrevias);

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
  if (clave === "ig") { $("cInstagram").checked = hay || extrasIg.length > 0; pintarGaleria(); }
}

/* ---------- Más fotos para Instagram (carrusel) ---------- */
const extrasIg = [];
const MAX_EXTRAS = 9;

function pintarGaleria() {
  const g = $("galeriaIg");
  g.replaceChildren();
  extrasIg.forEach((f, i) => {
    const mini = document.createElement("div");
    mini.className = "mini";
    const foto = document.createElement("button");
    foto.type = "button";
    foto.className = "foto";
    foto.setAttribute("aria-label", "Encuadrar de nuevo la foto " + (i + 2));
    const img = document.createElement("img");
    img.src = f.url;
    img.alt = "Foto " + (i + 2) + " de Instagram";
    foto.append(img);
    foto.addEventListener("click", () => reencuadrarExtra(i));
    const botones = document.createElement("div");
    botones.className = "botones";
    const boton = (texto, etiqueta, accion, apagado) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sec";
      b.textContent = texto;
      b.setAttribute("aria-label", etiqueta);
      b.disabled = Boolean(apagado);
      b.addEventListener("click", accion);
      return b;
    };
    botones.append(
      boton("◀", "Mover a la izquierda", () => moverExtra(i, -1), i === 0),
      boton("▶", "Mover a la derecha", () => moverExtra(i, 1), i === extrasIg.length - 1),
      boton("✕", "Quitar esta foto", () => quitarExtra(i))
    );
    mini.append(foto, botones);
    g.append(mini);
  });
  const total = extrasIg.length + (slots.ig.b64 ? 1 : 0);
  $("contadorExtra").textContent = extrasIg.length
    ? "Instagram va a publicar un carrusel de " + total + " fotos. La primera es la foto principal."
    : "";
  $("agregarExtra").hidden = extrasIg.length >= MAX_EXTRAS;
}

async function agregarExtras(archivos) {
  for (const archivo of archivos) {
    if (extrasIg.length >= MAX_EXTRAS) break;
    let r;
    try {
      r = await abrirEditor(archivo, 1080, 1440);
    } catch (e) {
      mensaje("No se pudo abrir una de las fotos. Probá con otra.", true);
      continue;
    }
    if (!r) break; // cancelaste: no se siguen abriendo las demás
    extrasIg.push({ archivo, b64: r.b64, url: r.url });
    pintarGaleria();
  }
  if (extrasIg.length) $("cInstagram").checked = true;
}

async function reencuadrarExtra(i) {
  const f = extrasIg[i];
  let r;
  try { r = await abrirEditor(f.archivo, 1080, 1440); } catch (e) { return; }
  if (!r) return;
  URL.revokeObjectURL(f.url);
  f.b64 = r.b64;
  f.url = r.url;
  pintarGaleria();
}

function moverExtra(i, d) {
  const j = i + d;
  if (j < 0 || j >= extrasIg.length) return;
  [extrasIg[i], extrasIg[j]] = [extrasIg[j], extrasIg[i]];
  pintarGaleria();
}

function quitarExtra(i) {
  URL.revokeObjectURL(extrasIg[i].url);
  extrasIg.splice(i, 1);
  pintarGaleria();
}

function vaciarExtras() {
  extrasIg.forEach((f) => URL.revokeObjectURL(f.url));
  extrasIg.length = 0;
  pintarGaleria();
}

$("agregarExtra").addEventListener("click", () => $("archivoExtra").click());
$("archivoExtra").addEventListener("change", () => {
  const elegidos = [...$("archivoExtra").files].slice(0, MAX_EXTRAS - extrasIg.length);
  $("archivoExtra").value = "";
  if (elegidos.length) agregarExtras(elegidos);
});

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
  const texto = aMarcas($("texto"));
  if (titulo.length < 3) { mensaje("Falta el título.", true); return; }
  if (texto.length < 3) { mensaje("Falta el texto de la nota.", true); return; }
  const video = idVideo($("video").value);
  if (video === null) { mensaje("El link de YouTube no es válido.", true); return; }
  const enInstagram = $("cInstagram").checked;
  const enFacebook = $("cFacebook").checked;
  const extras = enInstagram ? extrasIg.map((f) => f.b64) : [];
  if (extras.length && !slots.ig.b64) { mensaje("Para el carrusel falta la foto principal de Instagram (la primera).", true); return; }
  const textoUnicode = aUnicode(texto);
  if (enInstagram && textoUnicode.length > 2200) { mensaje("El texto tiene " + textoUnicode.length + " caracteres y Instagram admite hasta 2.200. Acortalo o desmarcá Instagram.", true); return; }
  if (enInstagram && !slots.ig.b64) { mensaje("Para publicar en Instagram falta elegir la imagen de Instagram.", true); return; }

  $("enviar").disabled = true;
  mensaje("Publicando…");
  try {
    const r = await fetch(url + "/publicar", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + clave },
      body: JSON.stringify({
        titulo, texto, video,
        resumen: "",
        categoria: $("categoria").value,
        destacada: $("destacada").checked,
        instagram: enInstagram,
        facebook: enFacebook,
        textoInstagram: enInstagram ? textoUnicode : "",
        textoFacebook: enFacebook ? textoUnicode : "",
        imagen: slots.web.b64,
        imagenInstagram: slots.ig.b64,
        imagenesInstagram: extras
      })
    });
    const datos = await r.json();
    if (!r.ok || !datos.ok) throw new Error(datos.error || "No se pudo publicar");
    const web = datos.canales.web;
    const ig = datos.canales.instagram;
    const e = mensaje("¡Publicada! Estos son los links para copiar:");
    e.append(filaLink("Web (se ve en uno o dos minutos)", web.url));
    if (ig && ig.ok) {
      if (ig.permalink) e.append(filaLink(ig.fotos > 1 ? "Instagram (carrusel de " + ig.fotos + " fotos)" : "Instagram", ig.permalink));
      else e.append(document.createTextNode("Instagram: publicada (Instagram no devolvió el link; buscala en el perfil)."));
    } else if (ig) {
      const fallo = document.createElement("p");
      fallo.className = "error";
      fallo.textContent = "Instagram: no se pudo publicar (" + ig.error + "). La nota ya está en la web: no la envíes de nuevo o se va a duplicar.";
      e.append(fallo);
    }
    const fb = datos.canales.facebook;
    if (fb && fb.ok) {
      e.append(filaLink("Facebook", fb.permalink));
    } else if (fb) {
      const falloFb = document.createElement("p");
      falloFb.className = "error";
      falloFb.textContent = "Facebook: no se pudo publicar (" + String(fb.error).replace(/^Facebook: /, "") + "). La nota ya está en la web: no la envíes de nuevo o se va a duplicar.";
      e.append(falloFb);
    }
    if (!ig || ig.ok) e.append(botonTwitter(texto, slots.ig.b64));
    e.scrollIntoView({ block: "center", behavior: "smooth" });
    $("form").reset();
    $("texto").innerHTML = "";
    actualizarPrevias();
    vaciarExtras();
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

$("probarFb").addEventListener("click", async () => {
  const url = $("url").value.trim().replace(/\/$/, "");
  const clave = $("clave").value;
  const salida = $("resProbarFb");
  if (!url || !clave) { salida.textContent = "Completá la dirección del servicio y la clave."; return; }
  salida.textContent = "Probando…";
  salida.scrollIntoView({ block: "center", behavior: "smooth" });
  try {
    const r = await fetch(url + "/facebook/probar", { method: "POST", headers: { Authorization: "Bearer " + clave } });
    const d = await r.json();
    if (!r.ok || !d.ok) throw new Error(d.error || "No se pudo probar");
    salida.textContent = "Conectado a la página «" + d.pagina + "»." + (d.conTokenDePagina ? "" : " (Se usará el token tal cual; si al publicar falla, avisame.)");
  } catch (err) {
    salida.textContent = "Error: " + err.message;
  }
  salida.scrollIntoView({ block: "center", behavior: "smooth" });
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
