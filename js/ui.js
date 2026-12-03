// Piezas de interfaz comunes, sin dependencias: el mismo helper h() de rolAI y los
// componentes que en Android están en ui/common (avisos, diálogos, chips, checks…).
import { usuarioDe, CANTIDADES_RAPIDAS } from "./logic.js";

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key.startsWith("on")) el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === "class") el.className = value;
    else if (key === "style" && typeof value === "object") {
      // Las variables CSS (--algo) solo se pueden poner con setProperty
      for (const [k, v] of Object.entries(value)) k.startsWith("--") ? el.style.setProperty(k, v) : (el.style[k] = v);
    }
    else if (["value", "checked", "disabled", "hidden", "selected"].includes(key)) el[key] = value;
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...nodos(children));
  return el;
}

/** Hijos listos para el DOM: aplana listas y se salta null/false (el DOM los pintaría como texto "null"). */
function nodos(hijos) {
  return hijos.flat(Infinity).filter((c) => c != null && c !== false)
    .map((c) => (c instanceof Node ? c : document.createTextNode(String(c))));
}

/** Como el.replaceChildren(...), pero con las mismas reglas que h() para los hijos. */
export function poner(el, ...hijos) {
  el.replaceChildren(...nodos(hijos));
  return el;
}

// ─── Iconos (Material Icons, solo los que se usan) ────────────────────────────

const ICONOS = {
  add: "M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z",
  check: "M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
  left: "M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z",
  right: "M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z",
  more: "M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z",
  close: "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
  delete: "M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z",
  edit: "M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a.996.996 0 0 0 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z",
  search: "M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
  share: "M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z",
  home: "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z",
  cart: "M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49A1.003 1.003 0 0 0 20 4H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z",
  addCart: "M11 9h2V6h3V4h-3V1h-2v3H8v2h3v3zm-4 9c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zm10 0c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2zm-9.83-3.25.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.86-7.01L19.42 4h-.01l-1.1 2-2.76 5H8.53l-.13-.27L6.16 6l-.95-2-.94-2H1v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.13 0-.25-.11-.25-.25z",
  restaurant: "M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z",
  tasks: "M22 5.18 10.59 16.6l-4.24-4.24 1.41-1.41 2.83 2.83 10-10L22 5.18zm-2.21 5.04c.13.57.21 1.17.21 1.78 0 4.42-3.58 8-8 8s-8-3.58-8-8 3.58-8 8-8c1.58 0 3.04.46 4.28 1.25l1.44-1.44A9.9 9.9 0 0 0 12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10c0-1.19-.22-2.33-.6-3.39l-1.61 1.61z",
  tune: "M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z",
  calendar: "M17 12h-5v5h5v-5zM16 1v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2h-1V1h-2zm3 18H5V8h14v11z",
  repeat: "M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z",
  link: "M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z",
  copy: "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z",
  swap: "M6.99 11 3 15l3.99 4v-3H14v-2H6.99v-3zM21 9l-3.99-4v3H10v2h7.01v3L21 9z",
  open: "M19 19H5V5h7V3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z",
  logout: "M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z",
  expand: "M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z",
  collapse: "M12 8l-6 6 1.41 1.41L12 10.83l4.59 4.58L18 14z",
  basket: "M17.21 9l-4.38-6.56a.993.993 0 0 0-.83-.42c-.32 0-.64.14-.83.43L6.79 9H2c-.55 0-1 .45-1 1 0 .09.01.18.04.27l2.54 9.27c.23.84 1 1.46 1.92 1.46h13c.92 0 1.69-.62 1.93-1.46l2.54-9.27L23 10c0-.55-.45-1-1-1h-4.79zM9 9l3-4.4L15 9H9zm3 8c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z",
  sweep: "M15 16h4v2h-4zm0-8h7v2h-7zm0 4h6v2h-6zM3 18c0 1.1.9 2 2 2h6c1.1 0 2-.9 2-2V8H3v10zM14 5h-3l-1-1H6L5 5H2v2h12z",
  coffee: "M20 3H4v10c0 2.21 1.79 4 4 4h6c2.21 0 4-1.79 4-4v-3h2c1.11 0 2-.9 2-2V5c0-1.11-.89-2-2-2zm0 5h-2V5h2v3zM4 19h16v2H4z",
  undo: "M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z",
  week: "M3 5v14h18V5H3zm5.33 12H5V7h3.33v10zm5.34 0h-3.34V7h3.34v10zM19 17h-3.33V7H19v10z",
};

export function icon(nombre, tam = 24) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", tam);
  svg.setAttribute("height", tam);
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("icono");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", ICONOS[nombre] ?? ICONOS.more);
  svg.append(path);
  return svg;
}

export const botonIcono = (nombre, etiqueta, onClick, extra = {}) =>
  h("button", { type: "button", class: `btn-icono ${extra.class ?? ""}`, "aria-label": etiqueta, title: etiqueta, onClick }, icon(nombre, extra.tam));

// ─── Avisos con "Deshacer" (el Snackbar de Android) ───────────────────────────

let avisoTimer;
/** Muestra un aviso abajo. Uno nuevo sustituye al anterior. */
export function aviso(texto, { accion, onAccion, error = false, duracion } = {}) {
  const cont = document.getElementById("avisos");
  if (!cont) return;
  clearTimeout(avisoTimer);
  const cerrar = () => {
    el.classList.remove("visible");
    document.body.classList.remove("con-aviso");
    setTimeout(() => el.remove(), 200);
  };
  const el = h(
    "div",
    { class: `aviso${error ? " error" : ""}`, role: "status" },
    h("span", { class: "aviso-texto" }, texto),
    accion
      ? h("button", {
          type: "button", class: "aviso-accion",
          onClick: () => {
            cerrar();
            try {
              onAccion?.();
            } catch (e) {
              console.error(e);
              aviso("No se pudo deshacer", { error: true });
            }
          },
        }, accion)
      : botonIcono("close", "Cerrar aviso", cerrar, { tam: 18 }),
  );
  poner(cont, el);
  document.body.classList.add("con-aviso");
  requestAnimationFrame(() => el.classList.add("visible"));
  avisoTimer = setTimeout(cerrar, duracion ?? (accion ? 5000 : 3200));
}
export const avisoDeshacer = (texto, onDeshacer) => aviso(texto, { accion: "Deshacer", onAccion: onDeshacer });

// ─── Diálogos ─────────────────────────────────────────────────────────────────
// <dialog> nativo. Cada uno añade una entrada al historial para que el botón «atrás»
// del móvil lo cierre (en vez de salir de la pantalla), como en Android.

const pila = [];
let popsIgnorados = 0;

window.addEventListener("popstate", () => {
  if (popsIgnorados > 0) {
    popsIgnorados--;
    return;
  }
  const arriba = pila.at(-1);
  if (arriba) arriba.cerrar({ desdeHistorial: true });
});

/**
 * Abre un diálogo. [contenido] es un nodo o una función (d) => nodo, donde d tiene
 * cerrar(). [acciones]: [{ texto, onClick, primario, peligro, disabled }].
 * Devuelve { el, cerrar, cuerpo, pie, ponerAcciones }.
 */
export function dialogo({ titulo, subtitulo, contenido, acciones = [], completo = false, botonCerrar = completo, alCerrar, antesDeCerrar, clase = "" }) {
  const d = {};
  const cuerpo = h("div", { class: "dlg-cuerpo" });
  const pie = h("div", { class: "dlg-pie" });
  const cabecera = h(
    "header",
    { class: "dlg-cabecera" },
    botonCerrar ? botonIcono("close", "Cerrar", () => d.intentarCerrar()) : null,
    h("div", { class: "dlg-titulos" }, h("h2", {}, titulo), subtitulo ? h("p", { class: "dlg-subtitulo" }, subtitulo) : null),
  );
  const el = h("dialog", { class: `dlg ${completo ? "dlg-completo" : ""} ${clase}` }, h("div", { class: "dlg-caja" }, cabecera, cuerpo, pie));
  let cerrado = false;

  d.el = el;
  d.cuerpo = cuerpo;
  d.pie = pie;
  d.cabecera = cabecera;
  d.ponerTitulo = (t) => (cabecera.querySelector("h2").textContent = t);
  d.ponerAcciones = (lista) => {
    poner(pie, 
      ...lista.filter(Boolean).map((a) =>
        a instanceof Node ? a : h("button", {
          type: "button",
          class: `btn ${a.primario ? "btn-primario" : "btn-texto"} ${a.peligro ? "peligro" : ""}`,
          disabled: a.disabled,
          onClick: a.onClick,
        }, a.texto),
      ),
    );
    pie.hidden = !pie.children.length;
  };
  d.cerrar = ({ desdeHistorial = false } = {}) => {
    if (cerrado) return;
    cerrado = true;
    const i = pila.indexOf(d);
    if (i >= 0) pila.splice(i, 1);
    if (!desdeHistorial) {
      popsIgnorados++;
      history.back();
    }
    el.classList.add("saliendo");
    setTimeout(() => {
      el.close();
      el.remove();
    }, 140);
    alCerrar?.();
  };
  // Cerrar tocando fuera, con Esc o con «atrás»: pregunta antes si hay cambios sin guardar
  d.intentarCerrar = () => {
    if (antesDeCerrar && antesDeCerrar() === false) return;
    d.cerrar();
  };

  el.addEventListener("cancel", (e) => {
    e.preventDefault();
    d.intentarCerrar();
  });
  el.addEventListener("click", (e) => {
    if (e.target === el) d.intentarCerrar();
  });

  const nodo = typeof contenido === "function" ? contenido(d) : contenido;
  if (nodo) cuerpo.append(nodo);
  d.ponerAcciones(acciones);

  document.body.append(el);
  history.pushState({ dialogo: true }, "");
  pila.push(d);
  el.showModal();
  // Volver a cerrar desde el historial también pasa por intentarCerrar
  const cerrarOriginal = d.cerrar;
  d.cerrar = (opciones = {}) => {
    if (opciones.desdeHistorial && antesDeCerrar && antesDeCerrar() === false) {
      // El usuario pulsó «atrás» pero hay que confirmar: recuperar la entrada del historial
      history.pushState({ dialogo: true }, "");
      return;
    }
    cerrarOriginal(opciones);
  };
  return d;
}

/** ¿Seguro? → Promise<boolean> */
export function confirmar({ titulo, texto, confirmar: etiqueta = "Borrar", peligro = true }) {
  return new Promise((resolve) => {
    let respondido = false;
    const d = dialogo({
      titulo,
      contenido: texto ? h("p", { class: "texto-dialogo" }, texto) : null,
      alCerrar: () => !respondido && resolve(false),
      acciones: [
        { texto: "Cancelar", onClick: () => d.cerrar() },
        { texto: etiqueta, peligro, primario: !peligro, onClick: () => { respondido = true; resolve(true); d.cerrar(); } },
      ],
    });
  });
}

/** Pide una cantidad ("2 kg", "6"…), con atajos de un toque. Promise<string|null>. */
export function pedirCantidad({ nombre, inicial = "" }) {
  return new Promise((resolve) => {
    let resultado = null;
    const input = h("input", { class: "campo", value: inicial, placeholder: "Ej: 2, 500 g, 1 l…", autocomplete: "off", enterkeyhint: "done" });
    const guardar = (valor) => {
      resultado = valor.trim();
      d.cerrar();
    };
    input.addEventListener("keydown", (e) => e.key === "Enter" && guardar(input.value));
    const d = dialogo({
      titulo: "Cantidad",
      subtitulo: nombre,
      contenido: h(
        "div",
        { class: "pila" },
        input,
        h("div", { class: "chips" }, CANTIDADES_RAPIDAS.map((c) => chip(c, { seleccionado: inicial === c, onClick: () => guardar(c) }))),
      ),
      alCerrar: () => resolve(resultado),
      acciones: [
        inicial ? { texto: "Quitar cantidad", onClick: () => guardar("") } : null,
        { texto: "Cancelar", onClick: () => d.cerrar() },
        { texto: "Guardar", primario: true, onClick: () => guardar(input.value) },
      ],
    });
    setTimeout(() => input.focus(), 50);
  });
}

// ─── Menú desplegable (⋮) ─────────────────────────────────────────────────────

let menuAbierto = null;
function cerrarMenu() {
  menuAbierto?.remove();
  menuAbierto = null;
}
document.addEventListener("pointerdown", (e) => menuAbierto && !menuAbierto.contains(e.target) && cerrarMenu(), true);
window.addEventListener("scroll", cerrarMenu, true);
window.addEventListener("resize", cerrarMenu);
document.addEventListener("keydown", (e) => e.key === "Escape" && cerrarMenu());

/** items: [{ texto, icono, onClick, peligro }] (los null se ignoran) */
export function abrirMenu(ancla, items) {
  cerrarMenu();
  const menu = h(
    "div",
    { class: "menu", role: "menu" },
    items.filter(Boolean).map((it) =>
      it === "-"
        ? h("hr", { class: "menu-sep" })
        : h("button", {
            type: "button", role: "menuitem", class: `menu-item ${it.peligro ? "peligro" : ""}`,
            onClick: (e) => {
              e.stopPropagation();
              cerrarMenu();
              it.onClick();
            },
          }, it.icono ? icon(it.icono, 20) : h("span", { class: "menu-hueco" }), h("span", {}, it.texto)),
    ),
  );
  // Dentro de un diálogo abierto, el menú tiene que ir dentro (capa superior del <dialog>)
  const capa = ancla.closest("dialog") ?? document.body;
  capa.append(menu);
  const r = ancla.getBoundingClientRect();
  const m = menu.getBoundingClientRect();
  const izquierda = Math.max(8, Math.min(r.right - m.width, innerWidth - m.width - 8));
  const arriba = r.bottom + m.height + 8 > innerHeight ? Math.max(8, r.top - m.height - 4) : r.bottom + 4;
  Object.assign(menu.style, { left: `${izquierda}px`, top: `${arriba}px` });
  menuAbierto = menu;
  menu.querySelector("button")?.focus({ preventScroll: true });
}

export const botonMenu = (items, etiqueta = "Más acciones") =>
  botonIcono("more", etiqueta, (e) => {
    e.stopPropagation();
    abrirMenu(e.currentTarget, typeof items === "function" ? items() : items);
  });

// ─── Gestos ───────────────────────────────────────────────────────────────────

/** Mantener pulsado ~½ s. Evita el «click» que viene después. */
export function pulsacionLarga(el, fn) {
  let timer, x, y;
  const cancelar = () => clearTimeout(timer);
  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    x = e.clientX;
    y = e.clientY;
    timer = setTimeout(() => {
      el.dataset.sinClick = "1";
      navigator.vibrate?.(15);
      fn();
    }, 500);
  });
  el.addEventListener("pointermove", (e) => Math.hypot(e.clientX - x, e.clientY - y) > 8 && cancelar());
  ["pointerup", "pointercancel", "pointerleave"].forEach((t) => el.addEventListener(t, cancelar));
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  el.addEventListener("click", (e) => {
    if (el.dataset.sinClick) {
      delete el.dataset.sinClick;
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, true);
  return el;
}

/**
 * Fila deslizable: → hace [derecha] y ← hace [izquierda] ({ texto, icono, clase, accion }).
 * Devuelve el envoltorio que hay que pintar.
 */
export function deslizable(fila, { derecha, izquierda }) {
  const fondo = h(
    "div",
    { class: "desliza-fondo" },
    h("div", { class: `desliza-lado izq ${derecha?.clase ?? ""}` }, derecha ? [icon(derecha.icono, 20), derecha.texto] : null),
    h("div", { class: `desliza-lado der ${izquierda?.clase ?? ""}` }, izquierda ? [izquierda.texto, icon(izquierda.icono, 20)] : null),
  );
  const caja = h("div", { class: "desliza" }, fondo, fila);
  let x0, y0, dx = 0, arrastrando = false, id = null;

  fila.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    x0 = e.clientX;
    y0 = e.clientY;
    dx = 0;
    arrastrando = false;
    id = e.pointerId;
  });
  fila.addEventListener("pointermove", (e) => {
    if (id !== e.pointerId) return;
    const mx = e.clientX - x0;
    const my = e.clientY - y0;
    if (!arrastrando) {
      if (Math.abs(mx) < 12 || Math.abs(mx) < Math.abs(my) * 1.5) {
        if (Math.abs(my) > 12) id = null; // está desplazando la lista
        return;
      }
      if ((mx > 0 && !derecha) || (mx < 0 && !izquierda)) return;
      arrastrando = true;
      fila.setPointerCapture(e.pointerId);
      caja.classList.add("arrastrando");
    }
    dx = mx;
    fondo.dataset.lado = dx > 0 ? "izq" : "der";
    fila.style.transform = `translateX(${dx}px)`;
  });
  const soltar = (e) => {
    if (id !== e.pointerId) return;
    id = null;
    if (!arrastrando) return;
    caja.classList.remove("arrastrando");
    fila.dataset.sinClick = "1";
    setTimeout(() => delete fila.dataset.sinClick, 50);
    const umbral = fila.offsetWidth * 0.35;
    const accion = dx > umbral ? derecha : dx < -umbral ? izquierda : null;
    if (accion) {
      fila.style.transform = `translateX(${dx > 0 ? "110%" : "-110%"})`;
      setTimeout(() => accion.accion(), 160);
    } else {
      fila.style.transform = "";
    }
  };
  fila.addEventListener("pointerup", soltar);
  fila.addEventListener("pointercancel", soltar);
  fila.addEventListener("click", (e) => {
    if (fila.dataset.sinClick) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, true);
  return caja;
}

// ─── Componentes ──────────────────────────────────────────────────────────────

export const chip = (texto, { seleccionado = false, onClick, clase = "", titulo } = {}) =>
  h("button", { type: "button", class: `chip ${seleccionado ? "sel" : ""} ${clase}`, "aria-pressed": String(seleccionado), title: titulo, onClick }, texto);

/** Check redondo (como en Tiimo) con el color de la persona. */
export function checkRedondo(marcado, onCambio, { color, etiqueta = "Hecho" } = {}) {
  return h(
    "button",
    {
      type: "button", class: `check ${marcado ? "marcado" : ""}`, role: "checkbox", "aria-checked": String(marcado),
      "aria-label": etiqueta, style: color ? { "--check": color, "--sobre-check": "#fff" } : null,
      onClick: (e) => {
        e.stopPropagation();
        onCambio(!marcado);
      },
    },
    h("span", { class: "check-circulo" }, marcado ? icon("check", 16) : null),
  );
}

export function avatar(usuarioId, tam = 36) {
  const u = usuarioDe(usuarioId);
  return h("span", { class: "avatar", style: { background: u.color, width: `${tam}px`, height: `${tam}px`, fontSize: `${tam * 0.42}px` }, title: u.label }, u.label[0]);
}

export const vacio = (emoji, titulo, subtitulo) =>
  h("div", { class: "vacio" }, h("div", { class: "vacio-emoji" }, emoji), h("p", { class: "vacio-titulo" }, titulo), subtitulo ? h("p", { class: "vacio-sub" }, subtitulo) : null);

export const cabeceraGrupo = (texto, { cuenta, clase = "", extra } = {}) =>
  h("div", { class: `grupo ${clase}` }, h("span", { class: "grupo-texto" }, texto), cuenta != null ? h("span", { class: "cuenta" }, cuenta) : null, extra ?? null);

export const cargando = () => h("div", { class: "cargando" }, h("span", { class: "spinner" }), "Cargando…");

export function barraSuperior({ titulo, subtitulo, acciones = [] }) {
  return h(
    "header",
    { class: "barra" },
    h("div", { class: "barra-titulos" }, h("h1", {}, titulo), subtitulo ? h("p", { class: "barra-sub" }, subtitulo) : null),
    h("div", { class: "barra-acciones" }, acciones),
  );
}

/** ‹ 30 nov – 6 dic › con «Hoy» para volver al periodo actual. */
export function navegadorPeriodo({ texto, esActual, onAnterior, onSiguiente, onHoy, etiqueta = "semana" }) {
  return h(
    "div",
    { class: "periodo" },
    botonIcono("left", `${etiqueta} anterior`, onAnterior),
    h("span", { class: "periodo-texto" }, texto),
    esActual ? h("span", { class: "periodo-hoy-hueco" }) : h("button", { type: "button", class: "periodo-hoy", onClick: onHoy }, "Hoy"),
    botonIcono("right", `${etiqueta} siguiente`, onSiguiente),
  );
}

/** Campo de búsqueda que no pierde el foco al repintar: se crea una vez y se reutiliza. */
export function campoBusqueda({ placeholder, valor = "", onInput }) {
  const input = h("input", { type: "search", class: "campo campo-busca", placeholder, value: valor, autocomplete: "off", enterkeyhint: "search" });
  input.addEventListener("input", () => onInput(input.value));
  return h("label", { class: "busca" }, icon("search", 20), input);
}

export const fab = (texto, onClick, { icono = "add", clase = "", etiqueta } = {}) =>
  h("button", { type: "button", class: `fab ${clase}`, "aria-label": texto ? null : etiqueta, title: texto ? null : etiqueta, onClick },
    icon(icono, 22), texto ? h("span", {}, texto) : null);

export function pastilla(texto, { clase = "", onClick, titulo } = {}) {
  return onClick
    ? h("button", { type: "button", class: `pastilla ${clase}`, title: titulo, onClick: (e) => { e.stopPropagation(); onClick(); } }, texto)
    : h("span", { class: `pastilla ${clase}`, title: titulo }, texto);
}

// ─── Pistas de uso (se pueden cerrar y no vuelven) ────────────────────────────

const leerVistas = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem("caipi.pistas") ?? "[]"));
  } catch {
    return new Set();
  }
};
export function pista(id, texto) {
  if (leerVistas().has(id)) return null;
  const el = h(
    "div",
    { class: "pista" },
    h("span", {}, "💡 ", texto),
    botonIcono("close", "Entendido, no volver a mostrar", () => {
      const vistas = leerVistas();
      vistas.add(id);
      try {
        localStorage.setItem("caipi.pistas", JSON.stringify([...vistas]));
      } catch {}
      el.remove();
    }, { tam: 18 }),
  );
  return el;
}

/** Preferencias de este dispositivo (como el DataStore de Android). */
export const prefs = {
  leer(clave, porDefecto) {
    try {
      const v = localStorage.getItem(`caipi.${clave}`);
      return v == null ? porDefecto : JSON.parse(v);
    } catch {
      return porDefecto;
    }
  },
  guardar(clave, valor) {
    try {
      localStorage.setItem(`caipi.${clave}`, JSON.stringify(valor));
    } catch {}
  },
};

export function abrirEnlace(url) {
  if (/^https?:\/\//i.test(url)) window.open(url, "_blank", "noopener");
}
