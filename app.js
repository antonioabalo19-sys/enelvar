const CATEGORIAS = ["Entrevistas", "Fútbol", "Básquetbol", "Otros deportes"];
// Completá con tus links para que aparezcan en el pie de página. Dejalo vacío ("") para ocultarlos.
const REDES = { instagram: "", x: "", email: "" };

const params = new URLSearchParams(location.search);
const pagina = document.body.dataset.pagina;

function el(tag, clase, texto) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto) e.textContent = texto;
  return e;
}

function enlace(texto, href, clase) {
  const a = el("a", clase, texto);
  a.href = href;
  return a;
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

function urlCat(c) {
  return "index.html?cat=" + encodeURIComponent(c);
}

function cabecera() {
  const cab = document.getElementById("cabecera");

  const hoy = new Date().toLocaleDateString("es-UY", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const barra = el("div", "barra");
  const bi = el("div", "interior");
  bi.append(el("span", null, hoy.charAt(0).toUpperCase() + hoy.slice(1)), el("span", "lema", "Noticias y entrevistas deportivas"));
  barra.append(bi);

  const marca = enlace("", "index.html", "marca");
  const texto = el("span");
  texto.append("En el ", el("span", "var", "VAR"));
  const logo = el("img", "logo");
  logo.src = "imagenes/logo.png";
  logo.alt = "En el VAR";
  logo.onerror = () => logo.remove();
  marca.append(logo, texto);
  const mast = el("div", "mast");
  const mi = el("div", "interior");
  mi.append(marca);
  mast.append(mi);

  const menu = el("nav", "menu");
  menu.setAttribute("aria-label", "Secciones");
  const mni = el("div", "interior");
  const actual = params.get("cat") || "";
  [["Inicio", ""]].concat(CATEGORIAS.map((c) => [c, c])).forEach(([t, c]) => {
    const a = enlace(t, c ? urlCat(c) : "index.html", c === "Entrevistas" ? "destacada" : undefined);
    if (pagina === "inicio" && c === actual) a.setAttribute("aria-current", "page");
    mni.append(a);
  });
  menu.append(mni);

  cab.append(barra, mast, menu);
}

function pie() {
  const p = document.getElementById("pie");
  const cols = el("div", "interior columnas");

  const c1 = el("div");
  const logo = el("img", "logo-pie");
  logo.src = "imagenes/logo.png";
  logo.alt = "";
  logo.onerror = () => logo.remove();
  c1.append(logo, el("p", "pie-nombre", "En el VAR"), el("p", null, "Noticias y entrevistas deportivas."));

  const c2 = el("div");
  c2.append(el("h3", null, "Secciones"));
  CATEGORIAS.forEach((c) => c2.append(enlace(c, urlCat(c))));
  cols.append(c1, c2);

  const redes = [];
  if (REDES.instagram) redes.push(["Instagram", REDES.instagram]);
  if (REDES.x) redes.push(["X", REDES.x]);
  if (REDES.email) redes.push(["Contacto", "mailto:" + REDES.email]);
  if (redes.length) {
    const c3 = el("div");
    c3.append(el("h3", null, "Seguinos"));
    redes.forEach(([t, u]) => {
      const a = enlace(t, u);
      a.rel = "noopener";
      c3.append(a);
    });
    cols.append(c3);
  }

  p.append(cols, el("div", "base", "© " + new Date().getFullYear() + " En el VAR. Todos los derechos reservados."));
}

async function cargar() {
  const r = await fetch("notas.json");
  if (!r.ok) throw new Error("No se pudo leer notas.json");
  const notas = await r.json();
  return notas.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

function tarjeta(n, grande) {
  const a = enlace("", "nota.html?id=" + encodeURIComponent(n.id), "tarjeta" + (grande ? " grande" : ""));
  const cuerpo = el("div", "cuerpo");
  cuerpo.append(
    el("span", "cat", n.categoria),
    el(grande ? "h2" : "h3", null, n.titulo),
    el("p", "resumen", n.resumen || ""),
    el("time", "fecha", fecha(n.fecha))
  );
  a.append(imagen(n), cuerpo);
  return a;
}

function item(n) {
  const a = enlace("", "nota.html?id=" + encodeURIComponent(n.id), "item");
  a.append(el("span", "cat", n.categoria), el("h3", null, n.titulo), el("time", "fecha", fecha(n.fecha)));
  return a;
}

async function inicio() {
  const main = document.getElementById("contenido");
  const cat = params.get("cat");
  try {
    const todas = await cargar();
    main.replaceChildren();

    if (cat) {
      main.append(el("h1", "titulo-seccion", cat));
      const lista = todas.filter((n) => n.categoria === cat);
      if (!lista.length) {
        main.append(el("p", "vacio", "Todavía no hay notas en esta sección."));
        return;
      }
      const g = el("section", "grilla");
      lista.forEach((n) => g.append(tarjeta(n)));
      main.append(g);
      return;
    }

    if (!todas.length) {
      main.append(el("p", "vacio", "Todavía no hay notas publicadas."));
      return;
    }
    const [principal, ...resto] = todas;
    const portada = el("section", "portada");
    portada.append(tarjeta(principal, true));
    if (resto.length) {
      const panel = el("aside", "ultimo");
      panel.append(el("h2", null, "Lo último"));
      resto.slice(0, 4).forEach((n) => panel.append(item(n)));
      portada.append(panel);
    }
    main.append(portada);

    CATEGORIAS.forEach((c) => {
      const lista = todas.filter((n) => n.categoria === c).slice(0, 3);
      if (!lista.length) return;
      const bloque = el("section", "bloque" + (c === "Entrevistas" ? " entrevistas" : ""));
      const cab = el("div", "bloque-cab");
      cab.append(el("h2", null, c), enlace("Ver todas", urlCat(c), "ver"));
      const g = el("div", "grilla");
      lista.forEach((n) => g.append(tarjeta(n)));
      bloque.append(cab, g);
      main.append(bloque);
    });
  } catch (e) {
    main.replaceChildren(el("p", "vacio", "No se pudieron cargar las notas. Recargá la página."));
  }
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

    (n.texto || []).forEach((p) => art.append(el("p", null, p)));
    art.append(enlace("Volver a la portada", "index.html", "volver"));
    main.replaceChildren(art);
  } catch (e) {
    main.replaceChildren(el("p", "vacio", "No se pudo cargar la nota. Recargá la página."));
  }
}

cabecera();
pie();
if (pagina === "nota") nota(); else inicio();
