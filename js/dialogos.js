// Diálogos que se usan desde varias pantallas (en Android: ui/common/Components.kt y Recetas.kt).
import * as store from "./store.js";
import * as db from "./db.js";
import { poner, h, icon, aviso, dialogo, chip, campoBusqueda, botonIcono, confirmar, pedirCantidad, abrirEnlace } from "./ui.js";
import {
  CATEGORIAS, CANTIDADES_RAPIDAS, DIAS, SLOTS, slotKey, nombreConIcono, coincideCon, normalizado, ordenadosPor,
  faltanEnCasa, rangeLabel, shiftWeek, shortDateOf, isToday, nombreDuplicado,
} from "./logic.js";

/** Se vuelve a pintar cuando cambian los datos, hasta que se cierre el diálogo. */
function vivo(refrescar) {
  const quitar = store.alCambiar(refrescar);
  return quitar;
}

// ─── Añadir producto (lista o despensa) ───────────────────────────────────────

/**
 * Buscar y añadir productos de uno en uno sin cerrar el diálogo. Arriba, los habituales
 * (los que más se compran). Tras añadir uno se puede poner su cantidad con un toque.
 * Si no existe, se crea eligiendo su categoría.
 *
 * disponibles(): productos que se pueden añadir (los que no están ya)
 * onAnadir(producto) → id del item creado · onCrear(nombre, categoria) → id del item
 * onCantidad(itemId, cantidad) · enCasa(): Map productoId → cantidad (o null)
 */
export function anadirProducto({ titulo, disponibles, onAnadir, onCrear, onCantidad, enCasa = () => null }) {
  let consulta = "";
  let ultimo = null; // { itemId, nombre, cantidad }
  let total = 0;

  const busca = campoBusqueda({ placeholder: "Busca o escribe uno nuevo", onInput: (v) => { consulta = v; pintar(); } });
  const input = busca.querySelector("input");
  const zonaUltimo = h("div");
  const zonaLista = h("div", { class: "dlg-lista" });

  const limpiar = () => {
    consulta = "";
    input.value = "";
    input.focus();
  };
  const anadir = (p) => {
    ultimo = { itemId: onAnadir(p), nombre: p.name, cantidad: "" };
    total++;
    limpiar();
    pintar();
  };
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    // Atajo: Intro añade el que coincide exactamente o el único resultado
    const lista = disponibles().filter((p) => coincideCon(p.name, consulta));
    const exacto = lista.find((p) => normalizado(p.name) === normalizado(consulta));
    const elegido = exacto ?? (lista.length === 1 ? lista[0] : null);
    if (elegido) anadir(elegido);
  });

  const fila = (p, casa) =>
    h("button", { type: "button", class: "opcion", onClick: () => anadir(p) },
      h("span", { class: "flex1" }, nombreConIcono(p)),
      casa != null ? h("span", { class: "pastilla melocoton" }, casa ? `En casa · ${casa}` : "En casa") : null);

  function pintarUltimo() {
    if (!ultimo) return poner(zonaUltimo);
    const u = ultimo;
    const otra = !!u.cantidad && !CANTIDADES_RAPIDAS.includes(u.cantidad);
    const poner = (c) => {
      u.cantidad = c;
      onCantidad(u.itemId, c);
      pintarUltimo();
    };
    poner(zonaUltimo, 
      h("div", { class: "caja-lima" },
        h("strong", { class: "peq" }, `✓ ${u.nombre} añadido · ¿cantidad?`),
        h("div", { class: "chips" },
          CANTIDADES_RAPIDAS.map((c) => chip(c, { seleccionado: u.cantidad === c, onClick: () => poner(u.cantidad === c ? "" : c) })),
          chip(otra ? u.cantidad : "Otra…", {
            seleccionado: otra,
            onClick: async () => {
              const c = await pedirCantidad({ nombre: u.nombre, inicial: u.cantidad });
              if (c != null) poner(c);
            },
          }))),
    );
  }

  function pintar() {
    const todos = store.datos.productos ?? [];
    const lista = disponibles();
    const idsDisponibles = new Set(lista.map((p) => p.id));
    const q = consulta.trim();
    const filtrados = ordenadosPor(lista.filter((p) => coincideCon(p.name, q)), (p) => p.name);
    const exacto = todos.find((p) => normalizado(p.name) === normalizado(q));
    const casa = enCasa();
    const habituales = [...lista].filter((p) => p.vecesComprado > 0).sort((a, b) => b.vecesComprado - a.vecesComprado).slice(0, 8);
    const hijos = [];

    if (q && !exacto) {
      hijos.push(h("div", { class: "caja-suave" },
        h("strong", {}, `Crear «${q}»`),
        h("span", { class: "ayuda" }, "Elige su categoría:"),
        h("div", { class: "chips" }, CATEGORIAS.map((c) => chip(`${c.icon} ${c.label}`, {
          onClick: () => {
            ultimo = { itemId: onCrear(q, c.id), nombre: q, cantidad: "" };
            total++;
            limpiar();
            pintar();
          },
        })))));
    }
    if (exacto && !idsDisponibles.has(exacto.id)) hijos.push(h("p", { class: "ayuda", style: { padding: "8px" } }, `«${exacto.name}» ya está añadido`));
    if (!q && habituales.length) {
      hijos.push(h("div", { class: "titulo-seccion" }, "Habituales"), habituales.map((p) => fila(p, casa?.get(p.id))), h("div", { class: "titulo-seccion" }, "Todos"));
    }
    hijos.push(filtrados.map((p) => fila(p, casa?.get(p.id))));
    if (!todos.length && !q) hijos.push(h("p", { class: "ayuda", style: { padding: "8px" } }, "Escribe el nombre de un producto para crearlo."));
    poner(zonaLista, ...hijos.flat());
    d.ponerTitulo(total === 0 ? titulo : `${titulo} · ${total}`);
    pintarUltimo();
  }

  const d = dialogo({
    titulo,
    contenido: h("div", { class: "pila" }, busca, zonaUltimo, zonaLista),
    acciones: [{ texto: "Listo", primario: true, onClick: () => d.cerrar() }],
    alCerrar: () => quitar(),
  });
  const quitar = vivo(pintar);
  pintar();
  setTimeout(() => input.focus(), 60);
  return d;
}

// ─── Disponibilidad de una receta ─────────────────────────────────────────────

/** "✓ Tienes todo en casa" / "Falta: tomate, cebolla +2" */
export function disponibilidad(receta) {
  if (!receta.productoIds.length) return h("span", { class: "fila-sub" }, "Sin ingredientes");
  const productos = store.porId("productos");
  const faltan = faltanEnCasa(receta, store.enCasa()).map((id) => productos.get(id)?.name).filter(Boolean);
  if (!faltan.length) return h("span", { class: "fila-sub", style: { color: "var(--texto)", fontWeight: 500 } }, "✓ Tienes todo en casa");
  const resto = faltan.length > 3 ? ` +${faltan.length - 3}` : "";
  return h("span", { class: "fila-sub" }, `Falta: ${faltan.slice(0, 3).join(", ")}${resto}`);
}

// ─── Elegir receta para un hueco del menú ─────────────────────────────────────

/** Busca por nombre o por ingrediente ("pollo" encuentra todas las recetas con pollo). */
export function elegirReceta({ subtitulo, seleccionadaId, usosSemana, onElegir, onSugerir, onNueva }) {
  let consulta = "";
  const busca = campoBusqueda({ placeholder: "Receta o ingrediente", onInput: (v) => { consulta = v; pintar(); } });
  const botones = h("div", { class: "fila-h" });
  const zona = h("div", { class: "dlg-lista" });

  function pintar() {
    const recetas = store.datos.recetas ?? [];
    const productos = store.porId("productos");
    const q = consulta.trim();
    const filtradas = ordenadosPor(
      recetas.filter((r) => coincideCon(r.name, q) || (q && r.productoIds.some((id) => coincideCon(productos.get(id)?.name ?? "", q)))),
      (r) => r.name,
    );
    const existe = recetas.some((r) => normalizado(r.name) === normalizado(q));
    poner(botones, 
      recetas.length ? h("button", { type: "button", class: "btn btn-tonal flex1", onClick: () => { d.cerrar(); onSugerir(); } }, "🎲 Sorpréndeme") : null,
      h("button", { type: "button", class: "btn btn-borde flex1", onClick: () => { d.cerrar(); onNueva(""); } }, "✨ Nueva"),
    );
    busca.hidden = !recetas.length;
    const crear = q && !existe
      ? h("button", { type: "button", class: "opcion", style: { fontWeight: 600 }, onClick: () => { d.cerrar(); onNueva(q); } }, `✨ Crear receta «${q}»`)
      : null;
    poner(zona,
      filtradas.length ? null : crear,
      ...filtradas.map((r) => {
        const usos = usosSemana.get(r.id) ?? 0;
        const sel = r.id === seleccionadaId;
        return h("button", { type: "button", class: `opcion ${sel ? "sel" : ""}`, onClick: () => { d.cerrar(); onElegir(r.id); } },
          h("div", { class: "flex1" },
            h("div", {}, r.name),
            h("div", { class: "fila-h" }, disponibilidad(r), usos ? h("span", { class: "fila-sub", style: { color: "var(--coral)" } }, `· ya ${usos === 1 ? "1 vez" : `${usos} veces`} esta semana`) : null)),
          sel ? icon("check", 20) : null);
      }),
      filtradas.length ? crear : null,
      !recetas.length ? h("p", { class: "ayuda", style: { padding: "8px" } }, "Aún no tienes recetas. Pulsa «✨ Nueva» para crear la primera.")
        : !filtradas.length && q && !crear ? h("p", { class: "ayuda", style: { padding: "8px" } }, "Ninguna receta coincide") : null,
    );
  }

  const d = dialogo({
    titulo: "Elegir receta",
    subtitulo,
    contenido: h("div", { class: "pila" }, botones, busca, zona),
    acciones: [{ texto: "Cancelar", onClick: () => d.cerrar() }],
    alCerrar: () => quitar(),
  });
  const quitar = vivo(pintar);
  pintar();
}

// ─── Editor de recetas (pantalla completa) ────────────────────────────────────

/**
 * Nombre, enlace e ingredientes como chips. Los ingredientes se buscan escribiendo
 * y, si no existen, se crean al momento. onGuardar(receta) recibe la receta con su id.
 */
export function editorReceta({ inicial = null, nombreInicial = "", onGuardar }) {
  let ingredientes = [...(inicial?.productoIds ?? [])];
  let consulta = "";
  const nombre = h("input", { class: "campo", value: inicial?.name ?? nombreInicial, placeholder: "Ej: Lentejas con chorizo", autocapitalize: "sentences" });
  const avisoNombre = h("span", { class: "ayuda error", hidden: true }, "Ya existe una receta con ese nombre");
  const enlace = h("input", { class: "campo", value: inicial?.notionUrl ?? "", placeholder: "https://notion.so/...", type: "url", inputmode: "url" });
  const abrir = botonIcono("open", "Abrir enlace", () => abrirEnlace(enlace.value.trim()));
  const busca = campoBusqueda({ placeholder: "Añadir ingrediente…", onInput: (v) => { consulta = v; pintar(); } });
  const inputBusca = busca.querySelector("input");
  const cabIngredientes = h("div");
  const chipsIngredientes = h("div", { class: "chips" });
  const resultados = h("div", { class: "dlg-lista" });

  const otrosNombres = () => (store.datos.recetas ?? []).filter((r) => r.id !== inicial?.id).map((r) => r.name);
  const hayCambios = () =>
    nombre.value !== (inicial?.name ?? nombreInicial) || enlace.value !== (inicial?.notionUrl ?? "") ||
    ingredientes.join() !== (inicial?.productoIds ?? []).join();

  const anadir = (id) => {
    ingredientes.push(id);
    consulta = "";
    inputBusca.value = "";
    inputBusca.focus();
    pintar();
  };

  function pintar() {
    const productos = store.datos.productos ?? [];
    const porId = store.porId("productos");
    const casa = store.enCasa();
    const duplicado = nombreDuplicado(nombre.value, otrosNombres());
    avisoNombre.hidden = !duplicado;
    nombre.classList.toggle("invalido", duplicado);
    abrir.hidden = !/^https?:\/\//i.test(enlace.value.trim());
    d.ponerAcciones([{ texto: "Guardar", primario: true, disabled: !nombre.value.trim() || duplicado, onClick: guardar }]);

    const faltan = ingredientes.filter((id) => !casa.has(id)).length;
    poner(cabIngredientes, 
      h("strong", {}, `Ingredientes (${ingredientes.length})`),
      ingredientes.length ? h("div", { class: "ayuda" }, faltan === 0 ? "✓ Tienes todos en casa" : `${faltan} no están en la despensa`) : null,
    );
    poner(chipsIngredientes, ...ingredientes.map((id) => {
      const p = porId.get(id);
      if (!p) return null;
      return chip([casa.has(id) ? "✓ " : "", p.name, icon("close", 16)], {
        seleccionado: casa.has(id), titulo: `Quitar ${p.name}`,
        onClick: () => { ingredientes = ingredientes.filter((x) => x !== id); pintar(); },
      });
    }).filter(Boolean));

    const q = consulta.trim();
    if (!q) {
      poner(resultados, h("p", { class: "ayuda" }, "Escribe para buscar un ingrediente. Si no existe, podrás crearlo aquí mismo."));
      return;
    }
    const existe = productos.some((p) => normalizado(p.name) === normalizado(q));
    const encontrados = ordenadosPor(productos.filter((p) => !ingredientes.includes(p.id) && coincideCon(p.name, q)), (p) => p.name).slice(0, 30);
    // Primero lo que ya existe; crear solo destaca cuando no hay nada parecido
    // (si no, al escribir «tom» lo más llamativo sería crear «tom» en vez de Tomate)
    const crear = existe ? null : h("button", {
      type: "button", class: "opcion",
      style: encontrados.length ? { fontWeight: 500 } : { background: "var(--lima)", color: "var(--sobre-lima)", fontWeight: 600 },
      onClick: () => anadir(db.crearProducto(q, "ALIMENTACION")),
    }, `✨ Crear «${q}» y añadirlo`);
    poner(resultados,
      ...encontrados.map((p) => h("button", { type: "button", class: "opcion", onClick: () => anadir(p.id) },
        icon("add", 20), h("span", { class: "flex1" }, nombreConIcono(p)), casa.has(p.id) ? h("span", { class: "ayuda" }, "en casa") : null)),
      crear,
    );
  }

  function guardar() {
    const receta = { id: inicial?.id, name: nombre.value.trim(), productoIds: ingredientes, notionUrl: enlace.value.trim() };
    receta.id = db.guardarReceta(receta);
    d.cerrar();
    onGuardar?.(receta);
  }

  let confirmando = false;
  const d = dialogo({
    titulo: inicial ? "Editar receta" : "Nueva receta",
    completo: true,
    contenido: h("div", { class: "pila" },
      h("label", {}, h("span", { class: "etiqueta" }, "Nombre"), nombre, avisoNombre),
      h("label", {}, h("span", { class: "etiqueta" }, "Enlace a la receta (opcional)"), h("div", { class: "campo-con-boton" }, enlace, abrir)),
      cabIngredientes, chipsIngredientes, busca, resultados),
    antesDeCerrar: () => {
      if (!hayCambios() || confirmando) return true;
      confirmando = true;
      confirmar({ titulo: "¿Descartar los cambios?", texto: "Los cambios de esta receta no se guardarán.", confirmar: "Descartar" })
        .then((si) => {
          confirmando = false;
          if (si) d.cerrar();
        });
      return false;
    },
    alCerrar: () => quitar(),
  });
  nombre.addEventListener("input", pintar);
  enlace.addEventListener("input", pintar);
  // Intro: el que coincide exactamente, si no el primero de la lista, y si no hay ninguno lo crea
  inputBusca.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !consulta.trim()) return;
    e.preventDefault();
    resultados.querySelector("button.opcion")?.click();
  });
  const quitar = vivo(pintar);
  pintar();
  if (!inicial) setTimeout(() => nombre.focus(), 60);
}

// ─── Elegir día y comida de una semana ────────────────────────────────────────

/**
 * Para planificar o copiar una receta. Los huecos ya ocupados muestran qué hay
 * y se sustituyen al elegirlos. onElegir(weekKey, hueco).
 */
export function elegirHueco({ titulo, weekKey, mostrarDesayunos, onElegir }) {
  let wk = weekKey;
  const etiqueta = h("strong", { class: "periodo-texto" });
  const zona = h("div", { class: "pila" });
  const slots = mostrarDesayunos ? SLOTS : SLOTS.filter((s) => s.id !== "DESAYUNO");

  function pintar() {
    etiqueta.textContent = rangeLabel(wk);
    const menu = store.menuDe(wk);
    const recetas = store.porId("recetas");
    poner(zona, ...DIAS.map((dia, i) =>
      h("div", {},
        h("div", { class: "etiqueta", style: { color: "var(--texto)" } }, `${dia.label} ${shortDateOf(wk, i)}${isToday(wk, i) ? " · Hoy" : ""}`),
        h("div", { class: "chips" }, slots.map((s) => {
          const clave = slotKey(dia.id, s.id);
          const ocupado = recetas.get(menu?.[clave])?.name;
          return chip(ocupado ? `${s.corto}: ${ocupado}` : s.corto, {
            seleccionado: !!ocupado,
            onClick: () => { d.cerrar(); onElegir(wk, clave); },
          });
        })))));
  }

  const d = dialogo({
    titulo,
    contenido: h("div", { class: "pila" },
      h("div", { class: "periodo", style: { background: "var(--superficie)" } },
        botonIcono("left", "Semana anterior", () => { wk = shiftWeek(wk, -1); pintar(); }),
        etiqueta,
        botonIcono("right", "Semana siguiente", () => { wk = shiftWeek(wk, 1); pintar(); })),
      zona,
      h("p", { class: "ayuda" }, "Si eliges un hueco ocupado, se sustituye.")),
    acciones: [{ texto: "Cancelar", onClick: () => d.cerrar() }],
    alCerrar: () => quitar(),
  });
  const quitar = vivo(pintar);
  pintar();
}

// ─── Ingredientes de la semana ────────────────────────────────────────────────

/** Qué falta, qué está apuntado y qué hay de las recetas de la semana. */
export function ingredientesSemana({ recetasSemana }) {
  const productos = store.porId("productos");
  const casa = store.enCasa();
  const lista = store.enLista();
  const usos = new Map();
  for (const r of recetasSemana) {
    for (const id of r.productoIds) {
      const p = productos.get(id);
      if (!p) continue;
      if (!usos.has(p)) usos.set(p, []);
      if (!usos.get(p).includes(r.name)) usos.get(p).push(r.name);
    }
  }
  const ordenados = ordenadosPor([...usos.keys()], (p) => p.name);
  const faltan = ordenados.filter((p) => !casa.has(p.id) && !lista.has(p.id));
  const apuntados = ordenados.filter((p) => !casa.has(p.id) && lista.has(p.id));
  const hay = ordenados.filter((p) => casa.has(p.id));
  const seccion = (titulo, ps) => ps.length ? [
    h("div", { class: "grupo" }, h("span", { class: "grupo-texto" }, titulo), h("span", { class: "cuenta" }, ps.length)),
    ...ps.map((p) => h("div", { style: { padding: "4px 4px" } }, h("div", {}, nombreConIcono(p)), h("div", { class: "ayuda" }, `Para: ${usos.get(p).join(", ")}`))),
  ] : [];

  const d = dialogo({
    titulo: "Ingredientes de la semana",
    contenido: ordenados.length
      ? h("div", {}, seccion("❗ Faltan", faltan), seccion("🛒 Ya en la lista", apuntados), seccion("✓ En casa", hay))
      : h("p", { class: "texto-dialogo" }, "No hay recetas con ingredientes planificadas esta semana."),
    acciones: [
      { texto: "Cerrar", onClick: () => d.cerrar() },
      faltan.length ? {
        texto: `Añadir ${faltan.length} a la lista`, primario: true,
        onClick: () => {
          db.addAllToLista(faltan.map((p) => p.id));
          d.cerrar();
          aviso(`${faltan.length} ingredientes añadidos a la lista 🛒`);
        },
      } : null,
    ],
  });
}
