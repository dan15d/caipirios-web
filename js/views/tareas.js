// Tareas de casa por semana (o por mes), asignadas a Dani (azul) o Cris (rojo).
// Las filas se tiñen con el color de su estancia; deslizar → marca como hecha.
import * as store from "../store.js";
import * as db from "../db.js";
import { poner,
  h, icon, aviso, avisoDeshacer, barraSuperior, navegadorPeriodo, chip, checkRedondo, avatar, cabeceraGrupo,
  vacio, cargando, deslizable, fab, dialogo, botonIcono,
} from "../ui.js";
import {
  USUARIOS, usuarioDe, RECURRENCIAS, currentWeekKey, shiftWeek, rangeLabel, relativeWeekLabel, weekKeyOf,
  hoyISO, mesDe, mesDeSemana, sumarMesesA, etiquetaMes, semanasDelMes, diaYFecha, formatoEuropeo, isPast, generarSerie, mensajeProgreso, ordenadosPor,
} from "../logic.js";

let weekKey = currentWeekKey();
let mes = mesDe(hoyISO()); // "YYYY-MM", para la vista de mes
let vista = "semana"; // "semana" | "mes"
let filtro = "todos"; // "todos" | "dani" | "cris"

export function crear(ctx) {
  const barra = h("div");
  const navegador = h("div");
  const filtros = h("div", { class: "chips desliza-h" });
  const contenido = h("div", { class: "lista" });
  const raiz = h("div", { class: "vista" }, barra, navegador, filtros, contenido,
    h("div", { class: "fab-zona" }, fab("Tarea", () => tareaDialogo(null))));

  const esSemana = () => vista === "semana";
  const nombreDe = (t) => store.porId("tareasMaestro").get(t.tareaId)?.name ?? "Tarea desconocida";

  function pintar() {
    const esActual = esSemana() ? weekKey === currentWeekKey() : mes === mesDe(hoyISO());
    poner(barra, barraSuperior({
      titulo: "Tareas",
      subtitulo: esSemana() ? relativeWeekLabel(weekKey) : etiquetaMes(mes),
      acciones: [h("button", { type: "button", class: "btn btn-texto fila-h", onClick: cambiarVista },
        icon(esSemana() ? "calendar" : "week", 18), esSemana() ? "Ver mes" : "Ver semana")],
    }));
    poner(navegador, navegadorPeriodo({
      texto: esSemana() ? rangeLabel(weekKey) : etiquetaMes(mes),
      esActual,
      etiqueta: esSemana() ? "semana" : "mes",
      onAnterior: () => mover(-1),
      onSiguiente: () => mover(1),
      onHoy: () => { weekKey = currentWeekKey(); mes = mesDe(hoyISO()); pintar(); },
    }));
    poner(filtros, 
      chip("Todos", { seleccionado: filtro === "todos", onClick: () => { filtro = "todos"; pintar(); } }),
      ...USUARIOS.map((u) => chip([avatar(u.id, 20), u.id === ctx.usuario ? `${u.label} (yo)` : u.label], {
        seleccionado: filtro === u.id, onClick: () => { filtro = u.id; pintar(); },
      })),
    );

    const cargadas = esSemana() ? store.tareasDe(weekKey) : store.tareasDeSemanas(semanasDelMes(mes));
    if (!cargadas) {
      poner(contenido, cargando());
      return;
    }
    const delPeriodo = esSemana() ? cargadas : cargadas.filter((t) => !t.fechaLimite || mesDe(t.fechaLimite) === mes);
    const tareas = filtro === "todos" ? delPeriodo : delPeriodo.filter((t) => t.asignadoA === filtro);
    if (!tareas.length) {
      poner(contenido, vacio("🧹",
        esSemana() ? "Sin tareas esta semana" : "Sin tareas este mes",
        (store.datos.tareasMaestro ?? []).length ? "Pulsa «Tarea» para repartir el trabajo de casa" : "Primero crea vuestras tareas en Maestros → Tareas"));
      return;
    }

    const hechas = tareas.filter((t) => t.completada).length;
    const sinFecha = ordenadosPor(tareas.filter((t) => !t.fechaLimite), nombreDe).sort((a, b) => a.completada - b.completada);
    const porFecha = new Map();
    tareas.filter((t) => t.fechaLimite).sort((a, b) => a.fechaLimite.localeCompare(b.fechaLimite))
      .forEach((t) => porFecha.set(t.fechaLimite, [...(porFecha.get(t.fechaLimite) ?? []), t]));

    const hijos = [tarjetaProgreso(hechas, tareas.length)];
    if (sinFecha.length) {
      hijos.push(cabeceraGrupo("Cuando se pueda", { cuenta: sinFecha.length }), ...sinFecha.map(fila));
    }
    for (const [fecha, delDia] of porFecha) {
      const atrasada = isPast(fecha) && delDia.some((t) => !t.completada);
      hijos.push(cabeceraGrupo(diaYFecha(fecha) + (atrasada ? "  · atrasada" : ""), { cuenta: delDia.length, clase: atrasada ? "error" : "" }));
      hijos.push(...[...delDia].sort((a, b) => a.completada - b.completada).map(fila));
    }
    poner(contenido, ...hijos);
  }

  function mover(delta) {
    if (esSemana()) weekKey = shiftWeek(weekKey, delta);
    else {
      mes = sumarMesesA(mes, delta);
      weekKey = semanaDeReferencia(mes);
    }
    pintar();
  }

  // Al pasar de semana a mes se abre el mes de esa semana (si es la actual, el de hoy)
  // y al volver, la semana actual si es este mes o la que contiene el día 1.
  function cambiarVista() {
    if (esSemana()) mes = weekKey === currentWeekKey() ? mesDe(hoyISO()) : mesDeSemana(weekKey);
    else weekKey = semanaDeReferencia(mes);
    vista = esSemana() ? "mes" : "semana";
    pintar();
  }

  // Semana en la que se guardan las tareas sin fecha creadas desde la vista de mes
  // (la primera semana cuyo jueves es de ese mes, con la misma regla que mesDeSemana)
  function semanaDeReferencia(m) {
    if (m === mesDe(hoyISO())) return currentWeekKey();
    const wk = weekKeyOf(`${m}-01`);
    return mesDeSemana(wk) === m ? wk : shiftWeek(wk, 1);
  }

  function tarjetaProgreso(hechas, total) {
    const todo = hechas === total;
    return h("section", { class: `tarjeta ${todo ? "lima" : ""}` },
      h("div", { class: "fila-h" }, h("strong", { class: "flex1" }, mensajeProgreso(hechas, total)), h("span", { class: "suave peq" }, `${hechas} de ${total}`)),
      h("div", { class: "progreso" }, h("span", { style: { width: `${total ? (hechas / total) * 100 : 0}%` } })),
      h("span", { class: "suave peq" }, "Desliza → para marcar como hecha"));
  }

  function fila(tarea) {
    const maestro = store.porId("tareasMaestro").get(tarea.tareaId);
    const estancia = store.porId("estancias").get(maestro?.estanciaId);
    const u = usuarioDe(tarea.asignadoA);
    const atrasada = !tarea.completada && isPast(tarea.fechaLimite);
    const alternar = () => db.setTareaCompletada(tarea.weekKey, tarea.id, !tarea.completada);
    // Tarjeta teñida con un pastel del color de la estancia; las hechas se apagan
    const fondo = estancia && !tarea.completada ? { background: `color-mix(in srgb, ${estancia.colorHex} 16%, var(--superficie))` } : null;
    const el = h("div", { class: `fila pulsable con-check ${tarea.completada ? "hecha" : ""}`, style: fondo, onClick: () => tareaDialogo(tarea) },
      checkRedondo(tarea.completada, alternar, { color: u.color, etiqueta: `${nombreDe(tarea)} hecha` }),
      h("div", { class: "fila-cuerpo" },
        h("div", { class: "fila-titulo", style: { fontWeight: 500 } }, nombreDe(tarea)),
        h("div", { class: "fila-sub" },
          estancia ? h("span", {}, estancia.name) : null,
          tarea.repeticionId ? h("span", { title: "Se repite" }, icon("repeat", 14)) : null,
          atrasada ? h("span", { class: "pastilla error" }, "Atrasada") : null)),
      h("span", { style: { padding: "0 10px" } }, avatar(tarea.asignadoA, 30)));
    return deslizable(el, {
      derecha: { texto: tarea.completada ? "Pendiente" : "Hecha", icono: tarea.completada ? "undo" : "check", clase: "verde", accion: alternar },
      izquierda: { texto: "Borrar", icono: "delete", accion: () => borrar(tarea) },
    });
  }

  function borrar(tarea) {
    const nombre = nombreDe(tarea);
    const soloEsta = () => {
      db.borrarTareaSemanal(tarea.weekKey, tarea.id);
      avisoDeshacer(`«${nombre}» borrada`, () => db.restaurarTarea(tarea));
    };
    if (!tarea.repeticionId) {
      soloEsta();
      return;
    }
    const d = dialogo({
      titulo: "Borrar tarea recurrente",
      contenido: h("p", { class: "texto-dialogo" }, `«${nombre}» forma parte de una serie que se repite. ¿Qué quieres borrar?`),
      acciones: [
        { texto: "Cancelar", onClick: () => d.cerrar() },
        { texto: "Solo esta", onClick: () => { d.cerrar(); soloEsta(); } },
        {
          texto: "Toda la serie", peligro: true,
          onClick: async () => {
            d.cerrar();
            try {
              await db.borrarSerie(tarea.repeticionId, tarea.weekKey);
              aviso("Serie de tareas borrada");
            } catch (e) {
              console.error(e);
              aviso("No se pudo borrar la serie (¿sin conexión?)", { error: true });
            }
          },
        },
      ],
    });
  }

  /** Diálogo único para crear (con repetición) o editar una tarea. */
  function tareaDialogo(inicial) {
    const esNueva = !inicial;
    const maestros = store.datos.tareasMaestro ?? [];
    const estancias = ordenadosPor(store.datos.estancias ?? [], (e) => e.name);
    let asignadoA = inicial?.asignadoA ?? ctx.usuario;

    // Selector de tarea agrupado por estancia
    const select = h("select", { class: "campo" },
      h("option", { value: "", disabled: true, selected: !inicial }, "Elegir tarea…"),
      estancias.map((e) => {
        const suyas = ordenadosPor(maestros.filter((t) => t.estanciaId === e.id), (t) => t.name);
        return suyas.length ? h("optgroup", { label: e.name }, suyas.map((t) => h("option", { value: t.id, selected: t.id === inicial?.tareaId }, t.name))) : null;
      }),
      (() => {
        const ids = new Set(estancias.map((e) => e.id));
        const sueltas = ordenadosPor(maestros.filter((t) => !ids.has(t.estanciaId)), (t) => t.name);
        return sueltas.length ? h("optgroup", { label: "Sin estancia" }, sueltas.map((t) => h("option", { value: t.id, selected: t.id === inicial?.tareaId }, t.name))) : null;
      })());
    const personas = h("div", { class: "chips" });
    const pintarPersonas = () => poner(personas, ...USUARIOS.map((u) =>
      chip(`${u.emoji} ${u.label}`, { seleccionado: asignadoA === u.id, onClick: () => { asignadoA = u.id; pintarPersonas(); } })));
    pintarPersonas();
    const fecha = h("input", { type: "date", class: "campo", value: inicial?.fechaLimite ?? "" });
    const textoFecha = h("span", { class: "ayuda" });
    const quitarFecha = botonIcono("close", "Quitar fecha", () => { fecha.value = ""; actualizar(); });
    const repeticion = h("select", { class: "campo" }, RECURRENCIAS.map((r) => h("option", { value: r.id }, r.label)));

    function actualizar() {
      textoFecha.textContent = fecha.value ? diaYFecha(fecha.value) : "Sin fecha: «cuando se pueda» esta semana";
      quitarFecha.hidden = !fecha.value;
      d.ponerAcciones([
        { texto: "Cancelar", onClick: () => d.cerrar() },
        { texto: esNueva ? "Añadir" : "Guardar", primario: true, disabled: !select.value, onClick: guardar },
      ]);
    }

    async function guardar() {
      const tareaId = select.value;
      const fechaLimite = fecha.value || null;
      d.cerrar();
      if (esNueva) {
        const tipo = repeticion.value;
        const serie = generarSerie({ tareaId, asignadoA, fechaLimite, tipo, weekKeyActual: weekKey });
        if (tipo === "NINGUNA") {
          db.addTareaSemanal(serie[0].weekKey, serie[0].tarea);
          if (esSemana() && serie[0].weekKey !== weekKey) aviso(`Tarea creada para la semana del ${formatoEuropeo(fechaLimite)}`);
        } else {
          db.addSerieTareas(crypto.randomUUID(), serie);
          aviso(`Tarea repetida creada (${serie.length} veces durante un año)`);
        }
        return;
      }
      try {
        const hacia = await db.updateTareaSemanal({ ...inicial, tareaId, asignadoA, fechaLimite });
        if (hacia !== inicial.weekKey) aviso(`Tarea movida a la semana del ${formatoEuropeo(fechaLimite)}`);
      } catch (e) {
        console.error(e);
        aviso("No se pudo guardar la tarea", { error: true });
      }
    }

    const d = dialogo({
      titulo: esNueva ? "Nueva tarea" : "Editar tarea",
      contenido: h("div", { class: "pila" },
        maestros.length ? null : h("p", { class: "ayuda error" }, "Aún no hay tareas creadas. Añádelas en Maestros → Tareas."),
        h("label", {}, h("span", { class: "etiqueta" }, "Tarea"), select),
        h("div", {}, h("span", { class: "etiqueta" }, "Asignar a"), personas),
        h("div", {}, h("span", { class: "etiqueta" }, "Fecha (opcional)"), h("div", { class: "campo-con-boton" }, fecha, quitarFecha), textoFecha),
        esNueva
          ? h("label", {}, h("span", { class: "etiqueta" }, "Repetición"), repeticion)
          : inicial.repeticionId ? h("p", { class: "ayuda" }, "🔁 Esta tarea es parte de una serie: los cambios solo afectan a esta.") : null),
    });
    select.addEventListener("change", actualizar);
    fecha.addEventListener("input", actualizar);
    actualizar();
  }

  return { raiz, pintar };
}
