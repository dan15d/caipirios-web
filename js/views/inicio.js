// Inicio: resumen del día. Qué se come hoy y mañana, tus tareas pendientes (se marcan
// desde aquí), lo que hay en la lista y lo que falta para el menú de los próximos días.
import * as store from "../store.js";
import * as db from "../db.js";
import { poner, h, icon, aviso, avisoDeshacer, checkRedondo, cargando } from "../ui.js";
import { faltantesPlan } from "./compra.js";
import {
  usuarioDe, DIAS, SLOTS, slotKey, hoyISO, sumarDias, weekKeyOf, diaSemanaIndex, fechaLarga, saludo, resumenDelDia,
  ordenarPendientes, isPast, diaYFecha, formatoEuropeo, TEXTO_PLAN_COMPRA,
} from "../logic.js";

export function crear(ctx) {
  const contenido = h("div", { class: "inicio" });
  const raiz = h("div", { class: "vista" }, contenido);

  function pintar() {
    const hoy = hoyISO();
    const manana = sumarDias(hoy, 1);
    const semana = weekKeyOf(hoy);
    const yo = usuarioDe(ctx.usuario);
    const recetas = store.porId("recetas");
    const productos = store.porId("productos");
    const menuHoy = store.menuDe(semana) ?? {};
    const menuManana = store.menuDe(weekKeyOf(manana)) ?? {};
    const tareas = store.tareasDe(semana);
    const diaHoy = DIAS[diaSemanaIndex(hoy)].id;
    const diaManana = DIAS[diaSemanaIndex(manana)].id;

    const platos = (menu, dia, slots) => slots.map((s) => recetas.get(menu[slotKey(dia, s)])?.name).filter(Boolean);
    const mias = (tareas ?? []).filter((t) => t.asignadoA === ctx.usuario);
    const pendientes = ordenarPendientes(mias.filter((t) => !t.completada), hoy);
    const pendientesHoy = pendientes.filter((t) => !t.fechaLimite || t.fechaLimite <= hoy).length;
    const hayComida = SLOTS.some((s) => menuHoy[slotKey(diaHoy, s.id)]);
    // Lo que ya está en el carro no cuenta como "por comprar"
    const porComprar = (store.datos.lista ?? []).filter((x) => !x.checked && productos.has(x.productoId)).length;
    const faltantes = faltantesPlan();

    poner(contenido, 
      // ── Saludo
      h("header", { class: "saludo" },
        h("div", { class: "flex1" },
          h("p", { class: "suave peq", style: { fontWeight: 500 } }, fechaLarga(hoy)),
          h("h1", {}, `${saludo()}, ${yo.label}`),
          h("p", { class: "suave" }, resumenDelDia(pendientesHoy, hayComida, porComprar))),
        ctx.botonCuenta()),

      // ── Hoy se come
      h("button", { type: "button", class: "tarjeta lima", onClick: () => ctx.navegar("menu") },
        h("div", { class: "tarjeta-cab" }, h("span", { class: "emoji-badge" }, "🍽️"), h("h3", {}, "Hoy se come"), icon("right")),
        (() => {
          const desayuno = platos(menuHoy, diaHoy, ["DESAYUNO"]);
          return desayuno.length ? lineaComida("☕", "Desayuno", desayuno) : null;
        })(),
        lineaComida("🍽️", "Comida", platos(menuHoy, diaHoy, ["COMIDA_1", "COMIDA_2"])),
        lineaComida("🌙", "Cena", platos(menuHoy, diaHoy, ["CENA_1", "CENA_2"])),
        h("hr", { class: "sep" }),
        (() => {
          const m = platos(menuManana, diaManana, ["COMIDA_1", "COMIDA_2", "CENA_1", "CENA_2"]);
          return h("p", { class: "suave peq" }, m.length ? `Mañana: ${m.join(" · ")}` : "Mañana: aún sin planificar");
        })()),

      // ── Tus tareas
      h("section", { class: "tarjeta" },
        h("div", { class: "tarjeta-cab" },
          h("span", { class: "emoji-badge", style: { background: "var(--lavanda)" } }, "✅"),
          h("h3", {}, "Tus tareas"),
          h("button", { type: "button", class: "btn btn-texto", onClick: () => ctx.navegar("tareas") }, "Ver todas")),
        mias.length
          ? h("div", { class: "fila-h" },
              h("div", { class: "progreso" }, h("span", { style: { width: `${(mias.filter((t) => t.completada).length / mias.length) * 100}%` } })),
              h("span", { class: "suave peq" }, `${mias.filter((t) => t.completada).length}/${mias.length} esta semana`))
          : null,
        !tareas ? cargando()
          : !pendientes.length
            ? h("p", {}, mias.length ? "¡Nada pendiente! Buen trabajo 🎉" : "No tienes tareas asignadas esta semana 😎")
            : [
                ...pendientes.slice(0, 5).map((t) => miniTarea(t, hoy)),
                pendientes.length > 5 ? h("p", { class: "suave peq", style: { paddingLeft: "36px" } }, `y ${pendientes.length - 5} más…`) : null,
              ]),

      // ── Compra
      h("div", { class: "stats" },
        h("button", { type: "button", class: "stat lavanda", onClick: () => ctx.navegar("compra") },
          h("span", { class: "stat-emoji" }, "🛒"), h("span", { class: "stat-valor" }, porComprar),
          h("span", { class: "stat-label" }, porComprar === 1 ? "producto por comprar" : "productos por comprar")),
        h("button", { type: "button", class: `stat ${faltantes.length ? "melocoton" : ""}`, onClick: () => ctx.navegar("compra") },
          h("span", { class: "stat-emoji" }, "🧺"), h("span", { class: "stat-valor" }, faltantes.length),
          h("span", { class: "stat-label" }, "faltan para el menú"))),

      faltantes.length
        ? h("section", { class: "tarjeta melocoton" },
            h("div", { class: "tarjeta-cab" }, h("span", { class: "emoji-badge" }, "🧺"), h("h3", {}, `Para cocinar los ${TEXTO_PLAN_COMPRA}`)),
            h("p", {}, "Falta: " + faltantes.slice(0, 8).map((f) => f.producto.name).join(", ") + (faltantes.length > 8 ? ` y ${faltantes.length - 8} más` : "")),
            h("button", {
              type: "button", class: "btn btn-primario btn-ancho",
              onClick: () => {
                db.addAllToLista(faltantes.map((f) => f.producto.id));
                aviso(`${faltantes.length} ingredientes añadidos a la lista 🛒`);
              },
            }, "Apuntar todo en la lista"))
        : null,
    );
  }

  function lineaComida(emoji, label, platos) {
    return h("div", { class: "comida" },
      h("span", { class: "comida-emoji" }, emoji),
      h("span", { class: "comida-label" }, label),
      h("span", { class: `comida-platos ${platos.length ? "" : "vacia"}` }, platos.length ? platos.join(" + ") : "Sin planificar"));
  }

  function miniTarea(t, hoy) {
    const maestro = store.porId("tareasMaestro").get(t.tareaId);
    const nombre = maestro?.name ?? "Tarea desconocida";
    const estancia = store.porId("estancias").get(maestro?.estanciaId);
    const atrasada = isPast(t.fechaLimite, hoy);
    const cuando = !t.fechaLimite ? "Esta semana" : atrasada ? `Atrasada · ${formatoEuropeo(t.fechaLimite)}` : t.fechaLimite === hoy ? "Hoy" : diaYFecha(t.fechaLimite, hoy);
    return h("div", { class: "mini-tarea" },
      checkRedondo(false, () => {
        db.setTareaCompletada(t.weekKey, t.id, true);
        avisoDeshacer(`✓ ${nombre}`, () => db.setTareaCompletada(t.weekKey, t.id, false));
      }, { color: usuarioDe(t.asignadoA).color, etiqueta: `Marcar «${nombre}» como hecha` }),
      h("div", { class: "flex1" },
        h("div", {}, nombre),
        h("div", { class: "fila-sub" },
          estancia ? [h("span", { class: "punto", style: { background: estancia.colorHex, width: "8px", height: "8px" } }), h("span", {}, estancia.name)] : null,
          h("span", { style: atrasada ? { color: "var(--error)", fontWeight: 600 } : null }, cuando))));
  }

  return { raiz, pintar };
}
