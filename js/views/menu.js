// Menú semanal: desayuno (opcional), comida y cena de cada día, con dos platos cada una.
// Hoy se resalta en lima y, al abrir la semana actual, la pantalla baja hasta hoy.
import * as store from "../store.js";
import * as db from "../db.js";
import { poner,
  h, icon, aviso, avisoDeshacer, barraSuperior, botonIcono, botonMenu, navegadorPeriodo, abrirMenu, confirmar,
  cargando, prefs, abrirEnlace,
} from "../ui.js";
import { elegirReceta, editorReceta, elegirHueco, ingredientesSemana } from "../dialogos.js";
import {
  DIAS, slotKey, labelDeSlot, currentWeekKey, shiftWeek, rangeLabel, relativeWeekLabel, shortDateOf,
  isToday, cocinable, sugerirReceta, plural,
} from "../logic.js";

let weekKey = currentWeekKey();
let bajadoAHoy = null;

export function crear() {
  const barra = h("div");
  const navegador = h("div");
  const contenido = h("div", { class: "lista", style: { gap: "8px" } });
  const raiz = h("div", { class: "vista" }, barra, navegador, contenido);
  const mostrarDesayunos = () => prefs.leer("menu.desayunos", true);

  function pintar() {
    const entradas = store.menuDe(weekKey);
    const recetas = store.porId("recetas");
    const platos = Object.values(entradas ?? {}).filter((id) => recetas.has(id)).length;
    const esActual = weekKey === currentWeekKey();

    poner(barra, barraSuperior({
      titulo: "Menú",
      subtitulo: `${relativeWeekLabel(weekKey)} · ${platos ? plural(platos, "plato", "platos") : "sin planificar"}`,
      acciones: [
        botonIcono("basket", "Ingredientes de la semana", () =>
          ingredientesSemana({ recetasSemana: [...new Set(Object.values(entradas ?? {}))].map((id) => recetas.get(id)).filter(Boolean) })),
        botonMenu(() => [
          { texto: "Copiar menú de la semana anterior", icono: "copy", onClick: copiarAnterior },
          { texto: mostrarDesayunos() ? "Ocultar desayunos" : "Mostrar desayunos", icono: "coffee", onClick: () => { prefs.guardar("menu.desayunos", !mostrarDesayunos()); pintar(); } },
          { texto: "Nueva receta", icono: "add", onClick: () => editorReceta({}) },
          "-",
          { texto: "Vaciar esta semana", icono: "sweep", peligro: true, onClick: () => vaciar(entradas ?? {}) },
        ], "Más opciones"),
      ],
    }));
    poner(navegador, navegadorPeriodo({
      texto: rangeLabel(weekKey),
      esActual,
      onAnterior: () => irA(shiftWeek(weekKey, -1)),
      onSiguiente: () => irA(shiftWeek(weekKey, 1)),
      onHoy: () => irA(currentWeekKey()),
    }));

    if (!entradas) {
      poner(contenido, cargando());
      return;
    }
    poner(contenido, 
      h("div", { class: "cols-menu" }, h("span", {}, "🍽️ Comida"), h("span", {}, "🌙 Cena")),
      ...DIAS.map((dia, i) => tarjetaDia(dia, i, entradas, recetas)),
    );

    // Al abrir la semana actual, bajar hasta hoy (una vez)
    if (esActual && bajadoAHoy !== weekKey) {
      bajadoAHoy = weekKey;
      const hoy = contenido.querySelector(".dia.hoy");
      if (hoy && hoy !== contenido.querySelector(".dia")) requestAnimationFrame(() => hoy.scrollIntoView({ block: "start", behavior: "smooth" }));
    }
  }

  function irA(wk) {
    weekKey = wk;
    bajadoAHoy = null;
    window.scrollTo(0, 0);
    pintar();
  }

  function tarjetaDia(dia, i, entradas, recetas) {
    const esHoy = isToday(weekKey, i);
    const hueco = (slotId, placeholder) => botonHueco(slotKey(dia.id, slotId), placeholder, recetas.get(entradas[slotKey(dia.id, slotId)]));
    return h("section", { class: `dia ${esHoy ? "hoy" : ""}`, "aria-label": `${dia.label} ${shortDateOf(weekKey, i)}` },
      h("div", { class: "dia-label" },
        h("span", { class: "dia-nombre" }, dia.label.slice(0, 3).toUpperCase()),
        h("span", { class: "dia-num" }, Number(shortDateOf(weekKey, i).slice(0, 2))),
        esHoy ? h("span", { class: "dia-hoy" }, "HOY") : null),
      h("div", { class: "dia-huecos" },
        mostrarDesayunos() ? hueco("DESAYUNO", "☕ Desayuno") : null,
        h("div", { class: "dia-cols" },
          h("div", { class: "dia-col" }, hueco("COMIDA_1", "1er plato"), hueco("COMIDA_2", "2º plato")),
          h("div", { class: "dia-col" }, hueco("CENA_1", "1er plato"), hueco("CENA_2", "2º plato")))));
  }

  /** Vacío → elegir receta. Con receta → ver, cambiar, copiar, editar o quitar. */
  function botonHueco(clave, placeholder, receta) {
    if (!receta) {
      return h("button", { type: "button", class: "hueco", onClick: () => elegir(clave), "aria-label": `Elegir receta: ${labelDeSlot(clave)}` },
        icon("add", 14), h("span", { class: "hueco-texto" }, placeholder));
    }
    const completa = cocinable(receta, store.enCasa());
    return h("button", {
      type: "button", class: "hueco lleno", title: `${labelDeSlot(clave)}: ${receta.name}`,
      onClick: (e) => abrirMenu(e.currentTarget, [
        receta.notionUrl ? { texto: "Ver receta", icono: "open", onClick: () => abrirEnlace(receta.notionUrl) } : null,
        { texto: "Cambiar por otra", icono: "swap", onClick: () => elegir(clave) },
        { texto: "Copiar a otro día…", icono: "copy", onClick: () => copiarA(receta) },
        { texto: "Editar receta e ingredientes", icono: "edit", onClick: () => editorReceta({ inicial: receta }) },
        { texto: "Quitar del menú", icono: "close", onClick: () => quitar(clave) },
      ]),
    },
      receta.notionUrl ? icon("link", 12) : null,
      h("span", { class: "hueco-texto" }, receta.name),
      completa ? h("span", { class: "ok", title: "Tienes todos los ingredientes" }, "✓") : null);
  }

  function elegir(clave) {
    const entradas = store.menuDe(weekKey) ?? {};
    const usos = new Map();
    Object.values(entradas).forEach((id) => usos.set(id, (usos.get(id) ?? 0) + 1));
    const wk = weekKey;
    elegirReceta({
      subtitulo: labelDeSlot(clave),
      seleccionadaId: entradas[clave],
      usosSemana: usos,
      onElegir: (id) => db.setMenuEntry(wk, clave, id),
      onSugerir: () => sugerir(wk, clave),
      onNueva: (nombre) => editorReceta({ nombreInicial: nombre, onGuardar: (r) => db.setMenuEntry(wk, clave, r.id) }),
    });
  }

  /**
   * Receta al azar para el hueco: prioriza las que no se repiten esta semana
   * y para las que hay más ingredientes en casa.
   */
  function sugerir(wk, clave) {
    const usadas = new Set(Object.values(store.menuDe(wk) ?? {}));
    const elegida = sugerirReceta(store.datos.recetas ?? [], usadas, store.enCasa());
    if (!elegida) {
      aviso("Aún no hay recetas. Crea alguna primero");
      return;
    }
    db.setMenuEntry(wk, clave, elegida.id);
    avisoDeshacer(`🎲 ${elegida.name}`, () => db.clearMenuEntry(wk, clave));
  }

  function quitar(clave) {
    const wk = weekKey;
    const anterior = store.menuDe(wk)?.[clave];
    db.clearMenuEntry(wk, clave);
    if (anterior) avisoDeshacer("Receta quitada del menú", () => db.setMenuEntry(wk, clave, anterior));
  }

  function copiarA(receta) {
    elegirHueco({
      titulo: `Copiar «${receta.name}» a…`,
      weekKey,
      mostrarDesayunos: mostrarDesayunos(),
      onElegir: (wk, clave) => {
        db.setMenuEntry(wk, clave, receta.id);
        aviso(`«${receta.name}» copiada`);
      },
    });
  }

  async function copiarAnterior() {
    try {
      const n = await db.copyMenu(shiftWeek(weekKey, -1), weekKey);
      aviso(n === 0 ? "No había nada que copiar a los huecos libres" : `${n} comidas copiadas de la semana anterior`);
    } catch (e) {
      console.error(e);
      aviso("No se pudo copiar el menú (¿sin conexión?)", { error: true });
    }
  }

  async function vaciar(entradas) {
    const wk = weekKey;
    const n = Object.keys(entradas).length;
    if (!n) {
      aviso("La semana ya estaba vacía");
      return;
    }
    const si = await confirmar({
      titulo: "¿Vaciar la semana?",
      texto: `Se quitarán todas las comidas de ${rangeLabel(wk)}. Podrás deshacerlo justo después.`,
      confirmar: "Vaciar",
    });
    if (!si) return;
    const copia = { ...entradas };
    db.clearMenuWeek(wk, copia);
    avisoDeshacer(`Semana vaciada (${n} comidas)`, () => db.restoreMenuEntries(wk, copia));
  }

  return { raiz, pintar };
}

