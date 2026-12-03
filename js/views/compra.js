// Compra: «Por comprar» (lista con carro) y «En casa» (despensa).
//
// En la lista, tocar un producto lo mete en el carro (y otro toque lo saca: es reversible).
// Al acabar, «Terminar compra» pasa todo lo del carro a la despensa de una vez, sumando
// cantidades. Todo se guarda al instante en el móvil, también sin cobertura.
import * as store from "../store.js";
import * as db from "../db.js";
import { poner,
  h, aviso, avisoDeshacer, barraSuperior, botonIcono, botonMenu, checkRedondo, cabeceraGrupo, vacio, cargando,
  deslizable, pulsacionLarga, pastilla, pista, fab, pedirCantidad, campoBusqueda, prefs,
} from "../ui.js";
import { anadirProducto } from "../dialogos.js";
import {
  agruparPorCategoria, calcularFaltantes, semanasPlanCompra, textoParaCompartir, nombreConIcono, coincideCon,
  TEXTO_PLAN_COMPRA, plural,
} from "../logic.js";

let pestana = prefs.leer("compra.pestana", "lista");
let faltantesAbierto = false;
let consultaDespensa = "";

/** Lo que falta para el menú de los próximos días (mismo cálculo que en Inicio). */
export function faltantesPlan() {
  const menus = Object.fromEntries(semanasPlanCompra().map((wk) => [wk, store.menuDe(wk) ?? {}]));
  return calcularFaltantes(menus, store.datos.recetas ?? [], store.datos.productos ?? [], store.enCasa(), store.enLista());
}

export function crear() {
  const barra = h("div");
  const conmutador = h("div", { class: "conmutador", role: "tablist" });
  const busca = campoBusqueda({ placeholder: "Buscar en casa", valor: consultaDespensa, onInput: (v) => { consultaDespensa = v; pintar(); } });
  const contenido = h("div", { class: "lista" });
  const fabs = h("div", { class: "fab-zona" });
  const raiz = h("div", { class: "vista" }, barra, conmutador, busca, contenido, fabs);

  const cambiar = (p) => {
    pestana = p;
    prefs.guardar("compra.pestana", p);
    window.scrollTo(0, 0);
    pintar();
  };

  function pintar() {
    const lista = store.datos.lista;
    const despensa = store.datos.despensa;
    const productos = store.porId("productos");
    const pendientes = (lista ?? []).filter((x) => !x.checked && productos.has(x.productoId));

    poner(barra, barraSuperior({
      titulo: "Compra",
      subtitulo: pestana === "lista"
        ? pendientes.length ? `${plural(pendientes.length, "cosa", "cosas")} por comprar` : "Nada pendiente"
        : despensa ? `${plural(despensa.length, "producto", "productos")} en casa` : "",
      acciones: pestana === "lista" && pendientes.length ? [botonIcono("share", "Compartir lista", () => compartir(pendientes))] : [],
    }));
    poner(conmutador, 
      h("button", { type: "button", "aria-pressed": String(pestana === "lista"), onClick: () => cambiar("lista") },
        `🛒 Por comprar${lista?.length ? ` (${lista.length})` : ""}`),
      h("button", { type: "button", "aria-pressed": String(pestana === "despensa"), onClick: () => cambiar("despensa") },
        `🥫 En casa${despensa ? ` (${despensa.length})` : ""}`),
    );
    busca.hidden = pestana !== "despensa" || (despensa?.length ?? 0) < 10;
    if (pestana === "lista") pintarLista(lista, productos);
    else pintarDespensa(despensa, productos);
  }

  // ─── Por comprar ────────────────────────────────────────────────────────────

  function pintarLista(lista, productos) {
    if (!lista) {
      poner(contenido, cargando());
      poner(fabs);
      return;
    }
    const conProducto = lista.filter((x) => productos.has(x.productoId));
    const pendientes = conProducto.filter((x) => !x.checked);
    const enCarro = conProducto.filter((x) => x.checked);
    const faltantes = faltantesPlan();
    const hijos = [pista("compra_lista", "Toca un producto para meterlo en el carro. Mantén pulsado para la cantidad; desliza ← para quitarlo.")];

    // Lo que falta para el menú, arriba y plegado: visible sin estorbar
    if (faltantes.length) hijos.push(tarjetaFaltantes(faltantes));

    if (!conProducto.length) {
      hijos.push(vacio("🛒", "La lista está vacía", "Pulsa «Añadir» para apuntar lo que hay que comprar"));
    } else {
      for (const { categoria, items } of agruparPorCategoria(pendientes, (x) => productos.get(x.productoId))) {
        hijos.push(cabeceraGrupo(`${categoria.icon} ${categoria.label}`, { cuenta: items.length }));
        items.forEach(({ item, producto }) => hijos.push(filaLista(item, producto)));
      }
      if (!pendientes.length) hijos.push(vacio("🎉", "¡Todo en el carro!", "Pulsa «Terminar compra» para guardarlo en la despensa"));
      if (enCarro.length) {
        hijos.push(cabeceraGrupo("🛒 En el carro", { cuenta: enCarro.length }));
        enCarro
          .map((item) => ({ item, producto: productos.get(item.productoId) }))
          .sort((a, b) => a.producto.name.localeCompare(b.producto.name, "es"))
          .forEach(({ item, producto }) => hijos.push(filaLista(item, producto)));
      }
    }
    poner(contenido, ...hijos.filter(Boolean));

    const anadir = () => anadirProducto({
      titulo: "Añadir a la lista",
      disponibles: () => (store.datos.productos ?? []).filter((p) => !store.enLista().has(p.id)),
      onAnadir: (p) => db.addToLista(p.id),
      onCrear: (nombre, cat) => db.addToLista(db.crearProducto(nombre, cat)),
      onCantidad: db.cantidadLista,
      enCasa: () => store.cantidadEnCasa(),
    });
    // Con cosas en el carro, la acción principal es terminar la compra; siempre a mano
    poner(fabs, ...(enCarro.length
      ? [fab(null, anadir, { clase: "peq", etiqueta: "Añadir" }), fab(`Terminar compra (${enCarro.length})`, () => terminar(enCarro), { icono: "check" })]
      : [fab("Añadir", anadir)]));
  }

  function filaLista(item, producto) {
    const cantidad = async () => {
      const c = await pedirCantidad({ nombre: producto.name, inicial: item.cantidad });
      if (c != null) db.cantidadLista(item.id, c);
    };
    const quitar = () => {
      db.quitarDeLista(item.id);
      avisoDeshacer(`${producto.name} quitado de la lista`, () => db.restaurarLista(item));
    };
    const fila = h("div", { class: `fila pulsable con-check ${item.checked ? "hecha" : ""}`, onClick: () => db.setEnCarro(item.id, !item.checked) },
      checkRedondo(item.checked, (v) => db.setEnCarro(item.id, v), { etiqueta: `${producto.name} en el carro` }),
      h("div", { class: "fila-cuerpo" }, h("div", { class: "fila-titulo" }, producto.name)),
      item.cantidad ? pastilla(item.cantidad, { onClick: cantidad, titulo: "Cambiar cantidad" }) : null,
      botonMenu([
        { texto: item.cantidad ? "Cambiar cantidad" : "Poner cantidad", icono: "edit", onClick: cantidad },
        { texto: "Quitar de la lista", icono: "delete", peligro: true, onClick: quitar },
      ]));
    pulsacionLarga(fila, cantidad);
    return deslizable(fila, { izquierda: { texto: "Quitar", icono: "delete", accion: quitar } });
  }

  function tarjetaFaltantes(faltantes) {
    const resumen = faltantes.slice(0, 4).map((f) => f.producto.name).join(", ") + (faltantes.length > 4 ? ` y ${faltantes.length - 4} más` : "");
    const anadirTodo = () => {
      db.addAllToLista(faltantes.map((f) => f.producto.id));
      aviso(faltantes.length === 1 ? "1 ingrediente añadido a la lista" : `${faltantes.length} ingredientes añadidos a la lista`);
    };
    return h("section", { class: "tarjeta melocoton" },
      h("div", { class: "tarjeta-cab" },
        h("span", { class: "emoji-badge" }, "🗓️"),
        h("h3", {}, "Falta para el menú"),
        h("button", { type: "button", class: "btn btn-texto", style: { color: "inherit" }, onClick: () => { faltantesAbierto = !faltantesAbierto; pintar(); } },
          faltantesAbierto ? "Plegar" : "Ver qué falta")),
      faltantesAbierto
        ? [
            h("p", { class: "suave peq" }, `Ingredientes del menú de los ${TEXTO_PLAN_COMPRA} que no tienes en casa`),
            ...faltantes.map((f) => h("div", { class: "fila-h" },
              h("div", { class: "flex1" }, h("div", {}, nombreConIcono(f.producto)), h("div", { class: "suave peq" }, `Para: ${f.recetas.join(", ")}`)),
              botonIcono("add", `Añadir ${f.producto.name} a la lista`, () => db.addToLista(f.producto.id)))),
          ]
        : h("p", {}, resumen),
      h("button", { type: "button", class: "btn btn-primario btn-ancho", onClick: anadirTodo }, "Añadir todo a la lista"));
  }

  function terminar(enCarro) {
    const compra = db.terminarCompra(enCarro);
    const n = enCarro.length;
    avisoDeshacer(n === 1 ? "1 producto guardado en la despensa ✓" : `${n} productos guardados en la despensa ✓`, () => db.deshacerTerminarCompra(compra));
  }

  async function compartir(pendientes) {
    const texto = textoParaCompartir(agruparPorCategoria(pendientes, (x) => store.porId("productos").get(x.productoId)));
    if (navigator.share) {
      try {
        await navigator.share({ text: texto });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(texto);
      aviso("Lista copiada: pégala en WhatsApp");
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
    }
  }

  // ─── En casa ────────────────────────────────────────────────────────────────

  function pintarDespensa(despensa, productos) {
    if (!despensa) {
      poner(contenido, cargando());
      poner(fabs);
      return;
    }
    const visibles = despensa.filter((x) => productos.has(x.productoId) && coincideCon(productos.get(x.productoId).name, consultaDespensa));
    const hijos = [];
    if (!despensa.length) {
      hijos.push(vacio("🥫", "La despensa está vacía", "Apunta lo que tenéis en casa para saber qué falta para el menú"));
    } else if (!visibles.length) {
      hijos.push(vacio("🔍", `No hay «${consultaDespensa.trim()}» en casa`, "O no está apuntado en la despensa"));
    } else {
      hijos.push(pista("compra_despensa", "Toca un producto para cambiar la cantidad. Desliza → si se ha acabado (va a la lista); ← para quitarlo."));
      for (const { categoria, items } of agruparPorCategoria(visibles, (x) => productos.get(x.productoId))) {
        hijos.push(cabeceraGrupo(`${categoria.icon} ${categoria.label}`, { cuenta: items.length }));
        items.forEach(({ item, producto }) => hijos.push(filaDespensa(item, producto)));
      }
    }
    poner(contenido, ...hijos.filter(Boolean));
    poner(fabs, fab("Añadir", () => anadirProducto({
      titulo: "Añadir a la despensa",
      disponibles: () => (store.datos.productos ?? []).filter((p) => !store.enCasa().has(p.id)),
      onAnadir: (p) => db.addOrUpdateDespensa(p.id, ""),
      onCrear: (nombre, cat) => db.addToDespensa(db.crearProducto(nombre, cat)),
      onCantidad: db.cantidadDespensa,
    })));
  }

  function filaDespensa(item, producto) {
    const cantidad = async () => {
      const c = await pedirCantidad({ nombre: producto.name, inicial: item.cantidad });
      if (c != null) db.cantidadDespensa(item.id, c);
    };
    const acabado = () => {
      const nuevoId = db.seHaAcabado(item);
      avisoDeshacer(`${producto.name} apuntado en la lista de la compra`, () => {
        db.restaurarDespensa(item);
        if (nuevoId) db.quitarDeLista(nuevoId);
      });
    };
    const quitar = () => {
      db.quitarDeDespensa(item.id);
      avisoDeshacer(`${producto.name} quitado de la despensa`, () => db.restaurarDespensa(item));
    };
    const fila = h("div", { class: "fila pulsable", onClick: cantidad },
      h("div", { class: "fila-cuerpo" }, h("div", { class: "fila-titulo" }, producto.name)),
      item.cantidad ? pastilla(item.cantidad) : null,
      botonMenu([
        { texto: item.cantidad ? "Cambiar cantidad" : "Poner cantidad", icono: "edit", onClick: cantidad },
        { texto: "Se ha acabado (a la lista)", icono: "addCart", onClick: acabado },
        { texto: "Quitar de la despensa", icono: "delete", peligro: true, onClick: quitar },
      ]));
    return deslizable(fila, {
      derecha: { texto: "Se ha acabado", icono: "addCart", clase: "coral", accion: acabado },
      izquierda: { texto: "Quitar", icono: "delete", accion: quitar },
    });
  }

  return { raiz, pintar };
}
