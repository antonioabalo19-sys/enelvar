const $ = (id) => document.getElementById(id);
let fotoBase64 = "";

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

const ANCHO = 1080;
const ALTO = 1440;

async function prepararFoto(archivo) {
  const bmp = await createImageBitmap(archivo);
  const c = document.createElement("canvas");
  c.width = ANCHO;
  c.height = ALTO;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, ANCHO, ALTO);
  // Ajuste "cover": llena los 1080 x 1440 y recorta lo que sobre desde el centro.
  const escala = Math.max(ANCHO / bmp.width, ALTO / bmp.height);
  const dw = bmp.width * escala;
  const dh = bmp.height * escala;
  ctx.drawImage(bmp, (ANCHO - dw) / 2, (ALTO - dh) / 2, dw, dh);
  const recortada = Math.abs(bmp.width / bmp.height - ANCHO / ALTO) > 0.02;
  const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
  const b64 = await new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1]);
    r.onerror = no;
    r.readAsDataURL(blob);
  });
  return { blob, b64, recortada };
}

$("url").value = guardado("ev_url");
$("clave").value = guardado("ev_clave");
if (!$("url").value || !$("clave").value) $("conexion").open = true;
$("url").addEventListener("change", () => guardar("ev_url", $("url").value.trim()));
$("clave").addEventListener("change", () => guardar("ev_clave", $("clave").value));

$("foto").addEventListener("change", async () => {
  const archivo = $("foto").files[0];
  if (!archivo) return;
  try {
    const { blob, b64, recortada } = await prepararFoto(archivo);
    fotoBase64 = b64;
    $("vista").src = URL.createObjectURL(blob);
    $("vista").hidden = false;
    $("fotoTexto").hidden = true;
    mensaje(recortada ? "La imagen no era 3:4, así que se recortó desde el centro. Revisá la vista previa." : "");
  } catch (e) {
    fotoBase64 = "";
    mensaje("No se pudo leer la foto. Probá con otra.", true);
  }
});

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

  $("enviar").disabled = true;
  mensaje("Publicando…");
  try {
    const r = await fetch(url + "/publicar", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + clave },
      body: JSON.stringify({ titulo, texto, resumen: "", categoria: $("categoria").value, video, imagen: fotoBase64 })
    });
    const datos = await r.json();
    if (!r.ok || !datos.ok) throw new Error(datos.error || "No se pudo publicar");
    const web = datos.canales.web;
    const e = mensaje("¡Publicada! La web la muestra en uno o dos minutos. ");
    const a = document.createElement("a");
    a.href = web.url;
    a.textContent = "Ver la nota";
    e.append(a);
    $("form").reset();
    fotoBase64 = "";
    $("vista").hidden = true;
    $("fotoTexto").hidden = false;
  } catch (err) {
    mensaje("Error: " + err.message, true);
  } finally {
    $("enviar").disabled = false;
  }
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
