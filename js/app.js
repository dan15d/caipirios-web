// Caipiriños web: arranque, inicio de sesión y navegación entre pantallas.
//
// Cada pantalla (js/views/*.js) exporta crear(ctx) → { raiz, pintar }. La raíz se monta
// al entrar y pintar() se llama cada vez que cambian los datos: así los campos de búsqueda
// no pierden el foco al llegar un cambio del otro móvil.
import { configuracionPendiente, usarEmulador } from "./config.js";
import { auth, onAuthStateChanged, entrarConGoogle, entrarDePrueba, salir } from "./firebase.js";
import * as store from "./store.js";
import { leerMiembro } from "./db.js";
import { poner, h, icon, aviso, prefs, abrirMenu, avatar } from "./ui.js";
import { USUARIOS, usuarioDe, currentWeekKey } from "./logic.js";
import * as inicio from "./views/inicio.js";
import * as compra from "./views/compra.js";
import * as menu from "./views/menu.js";
import * as tareas from "./views/tareas.js";
import * as maestros from "./views/maestros.js";

const VISTAS = [
  { ruta: "inicio", label: "Inicio", icono: "home", modulo: inicio },
  { ruta: "compra", label: "Compra", icono: "cart", modulo: compra },
  { ruta: "menu", label: "Menú", icono: "restaurant", modulo: menu },
  { ruta: "tareas", label: "Tareas", icono: "tasks", modulo: tareas },
  { ruta: "maestros", label: "Maestros", icono: "tune", modulo: maestros },
];

const $app = document.getElementById("app");
const sesion = { user: null, usuario: null, usuarioFijo: false };
let actual = null; // { ruta, vista: { raiz, pintar } }
let nav = null;

// ─── Navegación ───────────────────────────────────────────────────────────────

const rutaActual = () => {
  const r = location.hash.replace(/^#\/?/, "").split("?")[0];
  return VISTAS.some((v) => v.ruta === r) ? r : "inicio";
};

export function navegar(ruta) {
  if (`#/${ruta}` !== location.hash) location.hash = `#/${ruta}`;
  else montarVista();
}

const ctx = {
  get usuario() { return sesion.usuario; },
  navegar,
  /** Menú del avatar (Inicio y Maestros): cambiar de persona y cerrar sesión. */
  menuCuenta(ancla) {
    abrirMenu(ancla, [
      { texto: auth.currentUser?.email ?? "Sesión iniciada", icono: null, onClick: () => {} },
      sesion.usuarioFijo ? null : { texto: "Cambiar de usuario", icono: "swap", onClick: () => elegirUsuario() },
      { texto: "Cerrar sesión", icono: "logout", onClick: () => salir() },
    ]);
  },
  botonCuenta() {
    return h("button", { type: "button", class: "avatar-btn", "aria-label": "Tu cuenta", onClick: (e) => ctx.menuCuenta(e.currentTarget) }, avatar(sesion.usuario, 40));
  },
};

function montarVista() {
  if (!sesion.usuario) return;
  const ruta = rutaActual();
  if (actual?.ruta !== ruta) {
    actual = { ruta, vista: VISTAS.find((v) => v.ruta === ruta).modulo.crear(ctx) };
    poner($app, actual.vista.raiz, nav.el);
    window.scrollTo(0, 0);
  }
  pintar();
}

let pintadoPendiente = false;
function pintar() {
  if (pintadoPendiente) return;
  pintadoPendiente = true;
  requestAnimationFrame(() => {
    pintadoPendiente = false;
    if (!actual || !sesion.usuario) return;
    try {
      actual.vista.pintar();
    } catch (e) {
      console.error(e);
      aviso("Algo ha fallado al pintar la pantalla", { error: true });
    }
    nav.actualizar();
  });
}

function crearNav() {
  const enlaces = VISTAS.map((v) => {
    const badge = h("span", { class: "badge", hidden: true });
    const a = h("a", { href: `#/${v.ruta}` }, h("span", { class: "nav-icono" }, icon(v.icono), badge), v.label);
    return { v, a, badge };
  });
  const el = h("nav", { class: "nav", "aria-label": "Secciones" }, h("div", { class: "nav-items" }, enlaces.map((e) => e.a)));
  return {
    el,
    actualizar() {
      const ruta = rutaActual();
      // Lo que ya está en el carro no cuenta como pendiente
      const productos = store.porId("productos");
      const porComprar = (store.datos.lista ?? []).filter((x) => !x.checked && productos.has(x.productoId)).length;
      const misTareas = (store.tareasDe(currentWeekKey()) ?? []).filter((t) => t.asignadoA === sesion.usuario && !t.completada).length;
      for (const { v, a, badge } of enlaces) {
        if (v.ruta === ruta) a.setAttribute("aria-current", "page");
        else a.removeAttribute("aria-current");
        const n = v.ruta === "compra" ? porComprar : v.ruta === "tareas" ? misTareas : 0;
        badge.hidden = n === 0;
        badge.textContent = n > 99 ? "99+" : n;
      }
    },
  };
}

window.addEventListener("hashchange", montarVista);
store.alCambiar(pintar);

// ─── Pantallas de entrada ─────────────────────────────────────────────────────

const logo = () => h("div", { class: "entrada-logo" }, h("img", { src: "icons/icon-512.png", alt: "" }));

function pantalla(...hijos) {
  actual = null;
  poner($app, h("main", { class: "entrada" }, hijos));
}

function pantallaEntrar() {
  const boton = h("button", {
    type: "button", class: "btn btn-primario",
    onClick: async () => {
      boton.disabled = true;
      try {
        await entrarConGoogle();
      } catch (e) {
        console.error(e);
        aviso(e?.code === "auth/unauthorized-domain"
          ? "Este dominio no está autorizado en Firebase (ver README)"
          : "No se pudo iniciar sesión", { error: true });
      } finally {
        boton.disabled = false;
      }
    },
  }, "Entrar con Google");
  pantalla(
    logo(),
    h("h1", {}, "Caipiriños"),
    h("p", { class: "suave" }, "Despensa, compra, menú y tareas de casa, en un solo sitio"),
    h("div", { style: { height: "24px" } }),
    boton,
    usarEmulador
      ? h("div", { class: "pila", style: { width: "100%" } },
          h("p", { class: "ayuda" }, "Modo pruebas (emulador local): datos inventados, nada de lo real."),
          USUARIOS.map((u) => h("button", { type: "button", class: "btn btn-borde", onClick: () => entrarDePrueba(u.id) }, `Probar como ${u.label} ${u.emoji}`)))
      : null,
  );
}

function pantallaSinAcceso(uid, error) {
  const copiar = h("button", {
    type: "button", class: "btn btn-tonal",
    onClick: async () => {
      try {
        await navigator.clipboard.writeText(uid);
        aviso("Código copiado");
      } catch {
        aviso("Mantén pulsado el código para copiarlo");
      }
    },
  }, "Copiar código");
  pantalla(
    logo(),
    h("h1", {}, "Casi listo"),
    h("p", { class: "suave" }, error
      ? "Tu cuenta no tiene permiso para entrar en los datos de casa."
      : "Tu cuenta de Google aún no tiene acceso a Caipiriños."),
    h("p", { class: "suave" }, "Para dárselo, en la consola de Firebase crea en Firestore el documento miembros/<código> con el campo usuario = \"dani\" o \"cris\" (está explicado en el README). Tu código es:"),
    h("div", { class: "codigo" }, uid),
    copiar,
    usarEmulador
      ? h("div", { class: "pila", style: { width: "100%" } },
          USUARIOS.map((u) => h("button", { type: "button", class: "btn btn-borde", onClick: () => darAccesoEnEmulador(uid, u.id) }, `Darme acceso como ${u.label} (solo emulador)`)))
      : null,
    h("button", { type: "button", class: "btn btn-texto", onClick: () => location.reload() }, "Ya está, volver a intentarlo"),
    h("button", { type: "button", class: "btn btn-texto", onClick: () => salir() }, "Entrar con otra cuenta"),
  );
}

/** Solo emulador: crea la ficha de miembro saltándose las reglas (como haría la consola). */
async function darAccesoEnEmulador(uid, usuario) {
  const url = `http://127.0.0.1:8181/v1/projects/demo-caipirios/databases/(default)/documents/miembros/${uid}`;
  await fetch(url, {
    method: "PATCH",
    headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify({ fields: { usuario: { stringValue: usuario } } }),
  });
  location.reload();
}

function pantallaConfiguracion() {
  pantalla(
    logo(),
    h("h1", {}, "Falta configurar Firebase"),
    h("p", { class: "suave" }, "Copia la configuración de la app web de Firebase en js/config.js (ver README, paso 2)."),
  );
}

function elegirUsuario() {
  pantalla(
    logo(),
    h("h1", {}, "¿Quién eres?"),
    h("div", { class: "pila", style: { width: "100%" } },
      USUARIOS.map((u) =>
        h("button", {
          type: "button", class: "persona",
          onClick: () => {
            prefs.guardar("usuario", u.id);
            entrar(u.id, false);
          },
        }, avatar(u.id, 44), h("span", {}, `${u.label} ${u.emoji}`), icon("right")),
      )),
    h("p", { class: "ayuda" }, "Podrás cambiarlo luego tocando tu avatar"),
  );
}

function entrar(usuario, fijo) {
  sesion.usuario = usuarioDe(usuario).id;
  sesion.usuarioFijo = fijo;
  nav ??= crearNav();
  store.empezar();
  actual = null;
  montarVista();
}

// ─── Sesión ───────────────────────────────────────────────────────────────────

onAuthStateChanged(auth, async (user) => {
  if (configuracionPendiente) {
    pantallaConfiguracion();
    return;
  }
  sesion.user = user;
  sesion.usuario = null;
  if (!user) {
    store.parar();
    pantallaEntrar();
    return;
  }
  let miembro;
  try {
    // Sin red, getDoc usa la caché; si no hay nada en caché, falla y se mira lo recordado
    miembro = await leerMiembro(user.uid);
  } catch (e) {
    const recordado = prefs.leer("miembro", null);
    if (recordado?.uid === user.uid) {
      entrar(recordado.usuario, true);
      return;
    }
    console.error(e);
    pantallaSinAcceso(user.uid, e?.code === "permission-denied");
    return;
  }
  if (!miembro) {
    pantallaSinAcceso(user.uid, false);
    return;
  }
  const fijo = USUARIOS.some((u) => u.id === miembro.usuario);
  if (fijo) {
    prefs.guardar("miembro", { uid: user.uid, usuario: miembro.usuario });
    entrar(miembro.usuario, true);
  } else {
    const elegido = prefs.leer("usuario", null);
    if (elegido) entrar(elegido, false);
    else elegirUsuario();
  }
});

// ─── Arranque ─────────────────────────────────────────────────────────────────

if (configuracionPendiente) pantallaConfiguracion();

// Aviso discreto sin conexión: la app sigue funcionando y sincroniza al volver
const sinRed = h("div", { class: "sin-red", hidden: navigator.onLine }, "Sin conexión · se guardará al volver");
document.body.append(sinRed);
window.addEventListener("online", () => (sinRed.hidden = true));
window.addEventListener("offline", () => (sinRed.hidden = false));

if ("serviceWorker" in navigator && !new URLSearchParams(location.search).has("nosw")) {
  navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Sin service worker", e));
}
