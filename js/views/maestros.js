// Maestros: los catálogos que usa el resto de la app (estancias, tareas, productos y recetas).
// Pulsar una fila la edita; el resto de acciones están en ⋮ (el borrado, ahí, para evitar
// toques sin querer). Al dar de alta, «Guardar y otro» deja el diálogo listo para el siguiente.
import * as store from "../store.js";
import * as db from "../db.js";
import { poner,
  h, icon, aviso, avisoDeshacer, barraSuperior, botonIcono, botonMenu, chip, cabeceraGrupo, vacio, cargando, fab,
  dialogo, confirmar, campoBusqueda, prefs, abrirEnlace,
} from "../ui.js";
import { editorReceta, elegirHueco, disponibilidad } from "../dialogos.js";
import {
  CATEGORIAS, categoriaDe, COLORES_ESTANCIA, coincideCon, normalizado, ordenadosPor, nombreDuplicado, nombreCopia,
  faltanEnCasa, cocinable, currentWeekKey, labelDeSlot, plural,
} from "../logic.js";

const PESTANAS = [
  { id: "estancias", titulo: "Estancias", singular: "Estancia", datos: "estancias", busca: null },
  { id: "tareas", titulo: "Tareas", singular: "Tarea", datos: "tareasMaestro", busca: "Buscar tareas" },
  { id: "productos", titulo: "Productos", singular: "Producto", datos: "productos", busca: "Buscar productos" },
  { id: "recetas", titulo: "Recetas", singular: "Receta", datos: "recetas", busca: "Buscar receta o ingrediente" },
];

let pestana = prefs.leer("maestros.pestana", "estancias");
let consulta = "";
let categoriaFiltro = null;
let soloCocinables = false;

export function crear(ctx) {
  const barra = h("div");
  const pestanas = h("div", { class: "pestanas", role: "tablist" });
  const busca = campoBusqueda({ placeholder: "", onInput: (v) => { consulta = v; pintar(); } });
  const inputBusca = busca.querySelector("input");
  const filtros = h("div", { class: "chips desliza-h", style: { marginBottom: "4px" } });
  const contenido = h("div", { class: "lista" });
  const fabs = h("div", { class: "fab-zona" });
  const raiz = h("div", { class: "vista" }, barra, pestanas, busca, filtros, contenido, fabs);

  const actual = () => PESTANAS.find((p) => p.id === pestana) ?? PESTANAS[0];

  function pintar() {
    poner(barra, barraSuperior({ titulo: "Maestros", subtitulo: "Lo que usáis en el resto de la app", acciones: [ctx.botonCuenta()] }));
    poner(pestanas, ...PESTANAS.map((p) =>
      h("button", {
        type: "button", role: "tab", "aria-selected": String(p.id === pestana),
        onClick: () => {
          if (p.id === pestana) return;
          pestana = p.id;
          prefs.guardar("maestros.pestana", p.id);
          consulta = "";
          inputBusca.value = "";
          window.scrollTo(0, 0);
          pintar();
        },
      }, p.titulo, h("small", {}, store.datos[p.datos]?.length ?? "…"))));
    busca.hidden = !actual().busca;
    inputBusca.placeholder = actual().busca ?? "";
    poner(filtros);
    filtros.hidden = true;
    poner(fabs, fab(actual().singular, nuevo));

    if (!store.datos[actual().datos]) {
      poner(contenido, cargando());
      return;
    }
    if (pestana === "estancias") pintarEstancias();
    else if (pestana === "tareas") pintarTareas();
    else if (pestana === "productos") pintarProductos();
    else pintarRecetas();
  }

  function nuevo() {
    if (pestana === "estancias") estanciaDialogo(null);
    else if (pestana === "tareas") tareaDialogo(null, "");
    else if (pestana === "productos") productoDialogo(null);
    else editorReceta({});
  }

  /** Fila estándar: pulsar edita; acción rápida opcional y menú ⋮ con el resto. */
  function fila({ onClick, inicio, titulo, sub, rapida, acciones }) {
    return h("div", { class: "fila pulsable", onClick },
      inicio ? h("span", { style: { marginRight: "8px", display: "flex" } }, inicio) : null,
      h("div", { class: "fila-cuerpo" }, h("div", { class: "fila-titulo" }, titulo), sub),
      rapida ?? null,
      botonMenu(acciones));
  }

  const punto = (color, tam = 12) => h("span", { class: "punto", style: { background: color, width: `${tam}px`, height: `${tam}px` } });

  // ─── Estancias ──────────────────────────────────────────────────────────────

  function pintarEstancias() {
    const estancias = ordenadosPor(store.datos.estancias, (e) => e.name);
    const tareas = store.datos.tareasMaestro ?? [];
    if (!estancias.length) {
      poner(contenido, vacio("🏠", "Sin estancias", "Crea las habitaciones de casa (cocina, baño...) para organizar las tareas"));
      return;
    }
    poner(contenido, ...estancias.map((e) => {
      const suyas = ordenadosPor(tareas.filter((t) => t.estanciaId === e.id), (t) => t.name);
      return fila({
        onClick: () => estanciaDialogo(e),
        inicio: punto(e.colorHex, 32),
        titulo: e.name,
        sub: h("div", { class: "fila-sub" }, h("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
          suyas.length ? `${suyas.length} · ${suyas.map((t) => t.name).join(", ")}` : "Sin tareas")),
        acciones: [
          { texto: "Añadir tarea aquí", icono: "add", onClick: () => tareaDialogo(null, e.id) },
          { texto: "Editar", icono: "edit", onClick: () => estanciaDialogo(e) },
          { texto: "Borrar", icono: "delete", peligro: true, onClick: () => borrarEstancia(e, suyas.length) },
        ],
      });
    }));
  }

  async function borrarEstancia(e, numTareas) {
    const si = await confirmar({
      titulo: `¿Borrar «${e.name}»?`,
      texto: numTareas > 0 ? `Sus ${numTareas} tareas no se borran, pero quedarán «Sin estancia».` : "No tiene tareas asociadas.",
    });
    if (!si) return;
    db.borrarEstancia(e.id);
    avisoDeshacer(`Estancia «${e.name}» borrada`, () => db.guardarEstancia(e));
  }

  function estanciaDialogo(inicial) {
    let color = inicial?.colorHex ?? "#4CAF50";
    const { campo, input, valido } = campoNombre(inicial?.name, () => (store.datos.estancias ?? []).filter((e) => e.id !== inicial?.id).map((e) => e.name), actualizar);
    const colores = h("div", { class: "colores" });
    const pintarColores = () => poner(colores, ...COLORES_ESTANCIA.map((c) =>
      h("button", {
        type: "button", class: `color ${c.toLowerCase() === color.toLowerCase() ? "sel" : ""}`, style: { background: c }, "aria-label": `Color ${c}`,
        onClick: () => { color = c; pintarColores(); },
      }, c.toLowerCase() === color.toLowerCase() ? icon("check", 18) : null)));
    pintarColores();
    const guardar = () => {
      db.guardarEstancia({ id: inicial?.id, name: input.value.trim(), colorHex: color });
      d.cerrar();
    };
    function actualizar() {
      d?.ponerAcciones([{ texto: "Cancelar", onClick: () => d.cerrar() }, { texto: "Guardar", primario: true, disabled: !valido(), onClick: guardar }]);
    }
    const d = dialogo({
      titulo: inicial ? "Editar estancia" : "Nueva estancia",
      contenido: h("div", { class: "pila" }, campo, h("span", { class: "etiqueta" }, "Color"), colores),
    });
    alPulsarIntro(input, () => valido() && guardar());
    actualizar();
    enfocar(input, inicial);
  }

  // ─── Tareas ─────────────────────────────────────────────────────────────────

  function pintarTareas() {
    const tareas = store.datos.tareasMaestro;
    const estancias = store.porId("estancias");
    const filtradas = tareas.filter((t) => coincideCon(t.name, consulta));
    if (!filtradas.length) {
      poner(contenido, tareas.length
        ? vacio("🔍", `Nada coincide con «${consulta.trim()}»`)
        : vacio("🧽", "Sin tareas", "Crea las tareas de casa (fregar, aspirar...) para poder asignarlas cada semana"));
      return;
    }
    // Agrupadas por estancia (las que no tienen, al final)
    const grupos = new Map();
    filtradas.forEach((t) => {
      const e = estancias.get(t.estanciaId) ?? null;
      grupos.set(e, [...(grupos.get(e) ?? []), t]);
    });
    const orden = [...grupos.keys()].sort((a, b) => (a === null) - (b === null) || normalizado(a?.name ?? "").localeCompare(normalizado(b?.name ?? ""), "es"));
    poner(contenido, ...orden.flatMap((e) => [
      cabeceraGrupo(e?.name ?? "Sin estancia", {
        cuenta: grupos.get(e).length,
        extra: botonIcono("add", `Añadir tarea en ${e?.name ?? "sin estancia"}`, () => tareaDialogo(null, e?.id ?? "")),
      }),
      ...ordenadosPor(grupos.get(e), (t) => t.name).map((t) => fila({
        onClick: () => tareaDialogo(t),
        inicio: punto(e?.colorHex ?? "#9e9e9e"),
        titulo: t.name,
        acciones: [
          { texto: "Editar", icono: "edit", onClick: () => tareaDialogo(t) },
          {
            texto: "Borrar", icono: "delete", peligro: true,
            onClick: async () => {
              const si = await confirmar({ titulo: `¿Borrar «${t.name}»?`, texto: "Las tareas ya planificadas con ella aparecerán como «Tarea desconocida»." });
              if (!si) return;
              db.borrarTareaMaestro(t.id);
              avisoDeshacer(`Tarea «${t.name}» borrada`, () => db.guardarTareaMaestro(t));
            },
          },
        ],
      })),
    ]));
  }

  function tareaDialogo(inicial, estanciaInicial = "") {
    const existentes = () => (store.datos.tareasMaestro ?? []).filter((t) => t.id !== inicial?.id).map((t) => t.name);
    const { campo, input, valido } = campoNombre(inicial?.name, existentes, actualizar);
    const select = h("select", { class: "campo" },
      h("option", { value: "" }, "Sin estancia"),
      ordenadosPor(store.datos.estancias ?? [], (e) => e.name).map((e) =>
        h("option", { value: e.id, selected: e.id === (inicial?.estanciaId ?? estanciaInicial) }, e.name)));
    const guardado = h("p", { class: "ayuda", hidden: true, style: { color: "var(--texto)", fontWeight: 500 } });
    const tarea = () => ({ id: inicial?.id, name: input.value.trim(), estanciaId: select.value });
    const guardarYOtro = () => {
      db.guardarTareaMaestro(tarea());
      guardado.textContent = `✓ «${input.value.trim()}» guardada. Escribe la siguiente.`;
      guardado.hidden = false;
      input.value = "";
      input.focus();
      actualizar();
    };
    function actualizar() {
      d?.ponerAcciones([
        { texto: "Cerrar", onClick: () => d.cerrar() },
        inicial ? null : { texto: "Guardar y otra", disabled: !valido(), onClick: guardarYOtro },
        { texto: "Guardar", primario: true, disabled: !valido(), onClick: () => { db.guardarTareaMaestro(tarea()); d.cerrar(); } },
      ]);
    }
    const d = dialogo({
      titulo: inicial ? "Editar tarea" : "Nueva tarea",
      contenido: h("div", { class: "pila" }, guardado, campo, h("label", {}, h("span", { class: "etiqueta" }, "Estancia"), select)),
    });
    input.addEventListener("input", () => (guardado.hidden = true));
    alPulsarIntro(input, () => valido() && (inicial ? (db.guardarTareaMaestro(tarea()), d.cerrar()) : guardarYOtro()));
    actualizar();
    enfocar(input, inicial);
  }

  // ─── Productos ──────────────────────────────────────────────────────────────

  function pintarProductos() {
    const productos = store.datos.productos;
    const casa = store.enCasa();
    const lista = store.enLista();
    const porCategoria = new Map();
    productos.forEach((p) => porCategoria.set(categoriaDe(p.categoria).id, (porCategoria.get(categoriaDe(p.categoria).id) ?? 0) + 1));
    filtros.hidden = !productos.length;
    poner(filtros, 
      chip("Todas", { seleccionado: !categoriaFiltro, onClick: () => { categoriaFiltro = null; pintar(); } }),
      ...CATEGORIAS.filter((c) => porCategoria.has(c.id)).map((c) => chip(`${c.icon} ${c.label} (${porCategoria.get(c.id)})`, {
        seleccionado: categoriaFiltro === c.id,
        onClick: () => { categoriaFiltro = categoriaFiltro === c.id ? null : c.id; pintar(); },
      })),
    );
    const filtrados = productos.filter((p) => coincideCon(p.name, consulta) && (!categoriaFiltro || categoriaDe(p.categoria).id === categoriaFiltro));
    if (!filtrados.length) {
      poner(contenido, productos.length ? vacio("🔍", "Nada coincide con la búsqueda") : vacio("🛍️", "Sin productos", "Crea los productos que compráis habitualmente"));
      return;
    }
    const hijos = [];
    for (const c of CATEGORIAS) {
      const suyos = ordenadosPor(filtrados.filter((p) => categoriaDe(p.categoria).id === c.id), (p) => p.name);
      if (!suyos.length) continue;
      hijos.push(cabeceraGrupo(`${c.icon} ${c.label}`));
      for (const p of suyos) {
        const estaEnCasa = casa.has(p.id);
        const estaEnLista = lista.has(p.id);
        const estado = [estaEnCasa ? "🏠 en casa" : null, estaEnLista ? "🛒 en la lista" : null].filter(Boolean);
        hijos.push(fila({
          onClick: () => productoDialogo(p),
          titulo: p.name,
          sub: estado.length ? h("div", { class: "fila-sub" }, estado.join(" · ")) : null,
          rapida: estaEnLista
            ? h("span", { class: "btn-icono activo", title: "Ya está en la lista" }, icon("cart"))
            : botonIcono("addCart", "Apuntar en la lista", (e) => { e.stopPropagation(); apuntar(p); }),
          acciones: [
            estaEnLista ? null : { texto: "Apuntar en la lista", icono: "addCart", onClick: () => apuntar(p) },
            estaEnCasa ? null : { texto: "Añadir a la despensa", icono: "basket", onClick: () => aDespensa(p) },
            { texto: "Editar", icono: "edit", onClick: () => productoDialogo(p) },
            { texto: "Borrar", icono: "delete", peligro: true, onClick: () => borrarProducto(p) },
          ],
        }));
      }
    }
    poner(contenido, ...hijos);
  }

  function apuntar(p) {
    const id = db.addToLista(p.id);
    avisoDeshacer(`${p.name} apuntado en la lista 🛒`, () => db.quitarDeLista(id));
  }

  function aDespensa(p) {
    if (store.enCasa().has(p.id)) {
      aviso(`${p.name} ya está en la despensa`);
      return;
    }
    const id = db.addToDespensa(p.id);
    avisoDeshacer(`${p.name} añadido a la despensa 🥫`, () => db.quitarDeDespensa(id));
  }

  // Sin "Deshacer": el borrado de un producto también limpia despensa, lista y recetas
  async function borrarProducto(p) {
    const enRecetas = (store.datos.recetas ?? []).filter((r) => r.productoIds.includes(p.id)).length;
    const si = await confirmar({
      titulo: `¿Borrar «${p.name}»?`,
      texto: `También se quitará de la despensa y de la lista de la compra${enRecetas ? `, y de ${plural(enRecetas, "receta", "recetas")}` : ""}. No se puede deshacer.`,
    });
    if (!si) return;
    db.borrarProducto(p.id);
    aviso(`Producto «${p.name}» borrado`);
  }

  function productoDialogo(inicial) {
    let categoria = inicial?.categoria ?? categoriaFiltro ?? "ALIMENTACION";
    const existentes = () => (store.datos.productos ?? []).filter((p) => p.id !== inicial?.id).map((p) => p.name);
    const { campo, input, valido } = campoNombre(inicial?.name, existentes, actualizar);
    const chips = h("div", { class: "chips" });
    const pintarChips = () => poner(chips, ...CATEGORIAS.map((c) =>
      chip(`${c.icon} ${c.label}`, { seleccionado: categoria === c.id, onClick: () => { categoria = c.id; pintarChips(); } })));
    pintarChips();
    const guardado = h("p", { class: "ayuda", hidden: true, style: { color: "var(--texto)", fontWeight: 500 } });
    const producto = () => ({ id: inicial?.id, name: input.value.trim(), categoria });
    const guardarYOtro = () => {
      db.guardarProducto(producto());
      guardado.textContent = `✓ «${input.value.trim()}» guardado. Escribe el siguiente.`;
      guardado.hidden = false;
      input.value = "";
      input.focus();
      actualizar();
    };
    function actualizar() {
      d?.ponerAcciones([
        { texto: "Cerrar", onClick: () => d.cerrar() },
        inicial ? null : { texto: "Guardar y otro", disabled: !valido(), onClick: guardarYOtro },
        { texto: "Guardar", primario: true, disabled: !valido(), onClick: () => { db.guardarProducto(producto()); d.cerrar(); } },
      ]);
    }
    const d = dialogo({
      titulo: inicial ? "Editar producto" : "Nuevo producto",
      contenido: h("div", { class: "pila" }, guardado, campo, h("span", { class: "etiqueta" }, "Categoría"), chips),
    });
    input.addEventListener("input", () => (guardado.hidden = true));
    alPulsarIntro(input, () => valido() && (inicial ? (db.guardarProducto(producto()), d.cerrar()) : guardarYOtro()));
    actualizar();
    enfocar(input, inicial);
  }

  // ─── Recetas ────────────────────────────────────────────────────────────────

  function pintarRecetas() {
    const recetas = store.datos.recetas;
    const productos = store.porId("productos");
    const casa = store.enCasa();
    filtros.hidden = !recetas.length;
    poner(filtros, 
      chip("Todas", { seleccionado: !soloCocinables, onClick: () => { soloCocinables = false; pintar(); } }),
      chip(`✓ Puedo cocinar ya (${recetas.filter((r) => cocinable(r, casa)).length})`, { seleccionado: soloCocinables, onClick: () => { soloCocinables = true; pintar(); } }),
    );
    // También busca por ingrediente: "pollo" encuentra las recetas con pollo
    const filtradas = ordenadosPor(recetas.filter((r) =>
      (coincideCon(r.name, consulta) || (consulta.trim() && r.productoIds.some((id) => coincideCon(productos.get(id)?.name ?? "", consulta)))) &&
      (!soloCocinables || cocinable(r, casa))), (r) => r.name);
    if (!filtradas.length) {
      poner(contenido, 
        !recetas.length ? vacio("👩‍🍳", "Sin recetas", "Crea recetas con sus ingredientes para planificar el menú y saber qué comprar")
          : soloCocinables && !consulta.trim() ? vacio("🛒", "No hay ninguna receta con todo en casa", "Toca «Todas» y usa «Añadir lo que falta a la lista»")
            : vacio("🔍", "Nada coincide con la búsqueda"));
      return;
    }
    poner(contenido, ...filtradas.map((r) => fila({
      onClick: () => editorReceta({ inicial: r }),
      titulo: [r.name, r.notionUrl ? h("span", { style: { marginLeft: "6px", verticalAlign: "-2px" }, title: "Tiene enlace" }, icon("link", 16)) : null],
      sub: h("div", {},
        r.productoIds.length
          ? h("div", { class: "fila-sub" }, h("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" } },
              `${r.productoIds.length} ingredientes: ${r.productoIds.map((id) => productos.get(id)?.name).filter(Boolean).join(", ")}`))
          : null,
        disponibilidad(r)),
      rapida: botonIcono("calendar", "Planificar en el menú", (e) => { e.stopPropagation(); planificar(r); }),
      acciones: [
        r.notionUrl ? { texto: "Ver receta", icono: "open", onClick: () => abrirEnlace(r.notionUrl) } : null,
        { texto: "Planificar en el menú…", icono: "calendar", onClick: () => planificar(r) },
        faltanEnCasa(r, casa).length ? { texto: "Añadir lo que falta a la lista", icono: "addCart", onClick: () => faltantesALista(r) } : null,
        { texto: "Editar", icono: "edit", onClick: () => editorReceta({ inicial: r }) },
        { texto: "Duplicar", icono: "copy", onClick: () => duplicar(r) },
        {
          texto: "Borrar", icono: "delete", peligro: true,
          onClick: async () => {
            const si = await confirmar({ titulo: `¿Borrar «${r.name}»?`, texto: "Los huecos del menú donde esté planificada quedarán vacíos." });
            if (!si) return;
            db.borrarReceta(r.id);
            avisoDeshacer(`Receta «${r.name}» borrada`, () => db.guardarReceta(r));
          },
        },
      ],
    })));
  }

  function planificar(r) {
    elegirHueco({
      titulo: `Planificar «${r.name}»`,
      weekKey: currentWeekKey(),
      mostrarDesayunos: prefs.leer("menu.desayunos", true),
      onElegir: (wk, clave) => {
        db.setMenuEntry(wk, clave, r.id);
        aviso(`«${r.name}» planificada: ${labelDeSlot(clave)}`);
      },
    });
  }

  function faltantesALista(r) {
    const lista = store.enLista();
    const ids = faltanEnCasa(r, store.enCasa()).filter((id) => !lista.has(id));
    if (!ids.length) {
      aviso("Ya está todo en casa o en la lista");
      return;
    }
    db.addAllToLista(ids);
    aviso(`${plural(ids.length, "ingrediente", "ingredientes")} de «${r.name}» añadidos a la lista 🛒`);
  }

  function duplicar(r) {
    const nombre = nombreCopia(r.name, (store.datos.recetas ?? []).map((x) => x.name));
    db.guardarReceta({ ...r, id: undefined, name: nombre });
    aviso(`Creada «${nombre}»`);
  }

  return { raiz, pintar };
}

// ─── Piezas de los diálogos ───────────────────────────────────────────────────

/** Campo «Nombre» que avisa si ya existe otro igual (sin mirar tildes ni mayúsculas). */
function campoNombre(inicial, existentes, alCambiar) {
  const input = h("input", { class: "campo", value: inicial ?? "", autocapitalize: "sentences", autocomplete: "off", enterkeyhint: "done" });
  const error = h("span", { class: "ayuda error", hidden: true }, "Ya existe uno con ese nombre");
  const valido = () => !!input.value.trim() && !nombreDuplicado(input.value, existentes());
  input.addEventListener("input", () => {
    const dup = nombreDuplicado(input.value, existentes());
    error.hidden = !dup;
    input.classList.toggle("invalido", dup);
    alCambiar();
  });
  return { campo: h("label", {}, h("span", { class: "etiqueta" }, "Nombre"), input, error), input, valido };
}

const alPulsarIntro = (input, fn) => input.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), fn()));
const enfocar = (input, inicial) => !inicial && setTimeout(() => input.focus(), 60);
