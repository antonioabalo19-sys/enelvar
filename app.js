const CATEGORIAS = ["Entrevistas", "Fútbol", "Mercado de pases", "Otros deportes"];
// Cuántas notas se muestran. Las más viejas quedan guardadas en notas.json (no se borran).
const LIMITE_INICIO = 15;  // portada: 1 principal + 14 más
const LIMITE_SECCION = 8;  // Fútbol, Mercado de pases y Otros deportes. Entrevistas muestra todas.
const params = new URLSearchParams(location.search);
const pagina = document.body.dataset.pagina;

function el(tag, clase, texto) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto) e.textContent = texto;
  return e;
}

function fecha(iso) {
  return new Date(iso + "T00:00:00").toLocaleDateString("es-UY", {
    day: "numeric", month: "long", year: "numeric"
  });
}

function imagen(n) {
  if (n.imagen) {
    const img = el("img");
    img.src = n.imagen;
    img.alt = n.titulo;
    img.loading = "lazy";
    return img;
  }
  const vacia = el("div", "sin-imagen");
  vacia.setAttribute("aria-hidden", "true");
  return vacia;
}

function cabecera() {
  const marca = el("a", "marca");
  marca.href = "index.html";
  const nombre = el("span");
  nombre.append("En el ", el("span", "var", "VAR"));
  const logo = el("img", "logo");
  logo.src = "imagenes/logo.png";
  logo.alt = "En el VAR";
  logo.onerror = () => logo.remove();
  marca.append(logo, nombre);

  const menu = el("nav");
  menu.setAttribute("aria-label", "Secciones");
  const actual = params.get("cat") || "";
  [["Inicio", ""]].concat(CATEGORIAS.map((c) => [c, c])).forEach(([etiqueta, cat]) => {
    const a = el("a", cat === "Entrevistas" ? "destacada" : null, etiqueta);
    a.href = cat ? "index.html?cat=" + encodeURIComponent(cat) : "index.html";
    if (pagina === "inicio" && cat === actual) a.setAttribute("aria-current", "page");
    menu.append(a);
  });

  const interior = el("div", "interior");
  interior.append(marca, menu);
  document.getElementById("cabecera").append(interior);

  const pie = el("div", "interior");
  pie.textContent = "© " + new Date().getFullYear() + " En el VAR. Noticias y entrevistas deportivas.";
  document.getElementById("pie").append(pie);
}

async function cargar() {
  const r = await fetch("notas.json");
  if (!r.ok) throw new Error("No se pudo leer notas.json");
  const notas = await r.json();
  // Básquetbol ya no es una sección: las notas viejas pasan a "Otros deportes".
  const unificadas = notas.map((n) => (n.categoria === "Básquetbol" ? { ...n, categoria: "Otros deportes" } : n));
  return unificadas.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

function tarjeta(n, grande) {
  const a = el("a", "tarjeta" + (grande ? " grande" : ""));
  a.href = "nota.html?id=" + encodeURIComponent(n.id);
  const cuerpo = el("div", "cuerpo");
  cuerpo.append(
    el("span", "cat", n.categoria),
    el(grande ? "h2" : "h3", null, n.titulo),
    ...(n.resumen ? [el("p", "resumen", n.resumen)] : []),
    el("time", "fecha", fecha(n.fecha))
  );
  a.append(imagen(n), cuerpo);
  return a;
}

async function inicio() {
  const main = document.getElementById("contenido");
  const cat = params.get("cat");
  try {
    let notas = await cargar();
    if (cat) notas = notas.filter((n) => n.categoria === cat);
    if (cat && cat !== "Entrevistas") notas = notas.slice(0, LIMITE_SECCION);
    main.replaceChildren();
    if (cat) main.append(el("h1", "titulo-seccion", cat));
    if (!notas.length) {
      main.append(el("p", "vacio", "Todavía no hay notas en esta sección."));
      return;
    }
    let primera, resto;
    if (cat) {
      [primera, ...resto] = notas;
    } else {
      // Portada: la nota marcada como importante más reciente (o la última nota) + el resto hasta el límite.
      primera = notas.find((n) => n.destacada) || notas[0];
      resto = notas.filter((n) => n !== primera).slice(0, LIMITE_INICIO - 1);
    }
    main.append(tarjeta(primera, true));
    if (resto.length) {
      if (!cat) main.append(el("h2", "subtitulo", "Más notas"));
      const grilla = el("section", "grilla");
      resto.forEach((n) => grilla.append(tarjeta(n)));
      main.append(grilla);
    }
  } catch (e) {
    main.replaceChildren(el("p", "vacio", "No se pudieron cargar las notas. Recargá la página."));
  }
}

// Negrita y cursiva en el texto de las notas: **negrita**, *cursiva*, ***ambas***.
// Las marcas tienen que ir pegadas al texto: un asterisco suelto (2*3) se deja como está.
const CONT = "[^*\\s](?:[^*]*[^*\\s])?";
const FORMATO = new RegExp("(\\*\\*\\*" + CONT + "\\*\\*\\*|\\*\\*" + CONT + "\\*\\*|\\*" + CONT + "\\*)");
const F3 = new RegExp("^\\*\\*\\*(" + CONT + ")\\*\\*\\*$");
const F2 = new RegExp("^\\*\\*(" + CONT + ")\\*\\*$");
const F1 = new RegExp("^\\*(" + CONT + ")\\*$");

function conFormato(contenedor, texto) {
  texto.split(FORMATO).filter(Boolean).forEach((trozo) => {
    let m;
    let negrita = false;
    let cursiva = false;
    let t = trozo;
    if ((m = F3.exec(trozo))) { t = m[1]; negrita = true; cursiva = true; }
    else if ((m = F2.exec(trozo))) { t = m[1]; negrita = true; }
    else if ((m = F1.exec(trozo))) { t = m[1]; cursiva = true; }
    let nodo = document.createTextNode(t);
    if (cursiva) { const e = document.createElement("em"); e.append(nodo); nodo = e; }
    if (negrita) { const e = document.createElement("strong"); e.append(nodo); nodo = e; }
    contenedor.append(nodo);
  });
}

async function nota() {
  const main = document.getElementById("contenido");
  try {
    const notas = await cargar();
    const n = notas.find((x) => String(x.id) === params.get("id"));
    if (!n) {
      main.replaceChildren(el("p", "vacio", "No encontramos esta nota."));
      return;
    }
    document.title = n.titulo + " | En el VAR";
    const art = el("article", "nota");
    art.append(el("span", "cat", n.categoria), el("h1", null, n.titulo), el("time", "fecha", fecha(n.fecha)));

    if (n.video && /^[\w-]{11}$/.test(n.video)) {
      const caja = el("div", "video");
      const f = el("iframe");
      f.src = "https://www.youtube-nocookie.com/embed/" + n.video;
      f.title = n.titulo;
      f.allowFullscreen = true;
      f.loading = "lazy";
      caja.append(f);
      art.append(caja);
    } else {
      art.append(imagen(n));
    }

    (n.texto || []).forEach((p) => {
      const parrafo = el("p");
      conFormato(parrafo, p);
      art.append(parrafo);
    });
    const volver = el("a", "volver", "Volver a la portada");
    volver.href = "index.html";
    art.append(volver);
    main.replaceChildren(art);
  } catch (e) {
    main.replaceChildren(el("p", "vacio", "No se pudo cargar la nota. Recargá la página."));
  }
}

cabecera();
if (pagina === "nota") nota(); else inicio();
