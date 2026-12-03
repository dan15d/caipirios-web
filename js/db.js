// Escrituras en Firestore. Mismo modelo de datos que la app Android (ver README).
//
// Casi ninguna espera al servidor: Firestore las aplica al instante en la caché local
// (la pantalla se actualiza en el acto, también sin cobertura en el súper) y las
// sincroniza cuando hay red. Si el servidor las rechaza, se avisa con un mensaje.
import {
  db, collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch,
  query, where, increment, arrayRemove,
} from "./firebase.js";
import { datos } from "./store.js";
import { aviso } from "./ui.js";
import { combinarCantidades, weekKeyOf, shiftWeek } from "./logic.js";

function siFalla(promesa, texto) {
  promesa.catch((e) => {
    console.error(texto, e);
    aviso(e?.code === "permission-denied" ? `${texto}: sin permiso` : texto, { error: true });
  });
}

const ref = (ruta, id) => (id ? doc(db, ruta, id) : doc(collection(db, ruta)));
const menuRef = (wk, hueco) => doc(db, "menu_semanal", wk, "entries", hueco);
const tareaRef = (wk, id) => (id ? doc(db, "tareas_semanales", wk, "items", id) : doc(collection(db, "tareas_semanales", wk, "items")));
const repRef = (repeticionId) => doc(db, "tareas_semanales", `REP_${repeticionId}`);

// ─── Miembros ─────────────────────────────────────────────────────────────────

/** Ficha de acceso de la cuenta ({ usuario: "dani" | "cris" }) o null si no tiene. */
export async function leerMiembro(uid) {
  const snap = await getDoc(doc(db, "miembros", uid));
  return snap.exists() ? snap.data() : null;
}

// ─── Estancias y tareas maestro ───────────────────────────────────────────────

export function guardarEstancia({ id, name, colorHex }) {
  siFalla(setDoc(ref("estancias", id), { name, colorHex }), "No se pudo guardar la estancia");
}
export const borrarEstancia = (id) => siFalla(deleteDoc(ref("estancias", id)), "No se pudo borrar la estancia");

export function guardarTareaMaestro({ id, name, estanciaId }) {
  siFalla(setDoc(ref("tareas_maestro", id), { name, estanciaId: estanciaId ?? "" }), "No se pudo guardar la tarea");
}
export const borrarTareaMaestro = (id) => siFalla(deleteDoc(ref("tareas_maestro", id)), "No se pudo borrar la tarea");

// ─── Productos ────────────────────────────────────────────────────────────────

/** Guarda el producto y devuelve su id. merge: no pisar el contador de compras. */
export function guardarProducto({ id, name, categoria }) {
  const r = ref("productos", id);
  siFalla(setDoc(r, { name, categoria }, { merge: true }), "No se pudo guardar el producto");
  return r.id;
}
export const crearProducto = (name, categoria) => guardarProducto({ name, categoria });

/**
 * Borra el producto y todo lo que lo referencia (despensa, lista de la compra
 * e ingredientes de recetas), para no dejar registros huérfanos invisibles.
 * Usa lo que ya hay cargado, así que también funciona sin red.
 */
export function borrarProducto(id) {
  const batch = writeBatch(db);
  (datos.despensa ?? []).filter((x) => x.productoId === id).forEach((x) => batch.delete(ref("despensa", x.id)));
  (datos.lista ?? []).filter((x) => x.productoId === id).forEach((x) => batch.delete(ref("lista_compra", x.id)));
  (datos.recetas ?? []).filter((r) => r.productoIds.includes(id))
    .forEach((r) => batch.update(ref("recetas", r.id), { productoIds: arrayRemove(id) }));
  batch.delete(ref("productos", id));
  siFalla(batch.commit(), "No se pudo borrar el producto");
}

// ─── Recetas ──────────────────────────────────────────────────────────────────

/** Guarda la receta y devuelve su id (nuevo si era una receta nueva). */
export function guardarReceta({ id, name, productoIds, notionUrl }) {
  const r = ref("recetas", id);
  siFalla(setDoc(r, { name, productoIds, notionUrl: notionUrl ?? "" }), "No se pudo guardar la receta");
  return r.id;
}
export const borrarReceta = (id) => siFalla(deleteDoc(ref("recetas", id)), "No se pudo borrar la receta");

// ─── Despensa ─────────────────────────────────────────────────────────────────

/** Añade a la despensa y devuelve el id del nuevo item (generado en local). */
export function addToDespensa(productoId, cantidad = "") {
  const r = ref("despensa");
  siFalla(setDoc(r, { productoId, cantidad }), "No se pudo añadir a la despensa");
  return r.id;
}

export function restaurarDespensa(item) {
  siFalla(setDoc(ref("despensa", item.id), { productoId: item.productoId, cantidad: item.cantidad }), "No se pudo deshacer");
}

/** Añade a la despensa o, si el producto ya está, combina las cantidades. Devuelve el id. */
export function addOrUpdateDespensa(productoId, cantidad) {
  const existente = (datos.despensa ?? []).find((x) => x.productoId === productoId);
  if (!existente) return addToDespensa(productoId, cantidad);
  cantidadDespensa(existente.id, combinarCantidades(existente.cantidad, cantidad));
  return existente.id;
}

export function cantidadDespensa(id, cantidad) {
  siFalla(updateDoc(ref("despensa", id), { cantidad }), "No se pudo guardar la cantidad");
}

export const quitarDeDespensa = (id) => siFalla(deleteDoc(ref("despensa", id)), "No se pudo quitar de la despensa");

/**
 * "Se ha acabado": lo quita de la despensa y lo apunta en la lista de la compra
 * (si no estaba ya). Devuelve el id del nuevo item de la lista, o null.
 */
export function seHaAcabado(item) {
  const batch = writeBatch(db);
  let nuevoId = null;
  if (!(datos.lista ?? []).some((x) => x.productoId === item.productoId)) {
    const r = ref("lista_compra");
    batch.set(r, { productoId: item.productoId, checked: false, cantidad: "" });
    nuevoId = r.id;
  }
  batch.delete(ref("despensa", item.id));
  siFalla(batch.commit(), "No se pudo mover a la lista de la compra");
  return nuevoId;
}

// ─── Lista de la compra ───────────────────────────────────────────────────────

/** Apunta un producto y devuelve el id del nuevo item (generado en local, sin esperar red). */
export function addToLista(productoId, cantidad = "") {
  const r = ref("lista_compra");
  siFalla(setDoc(r, { productoId, checked: false, cantidad }), "No se pudo añadir a la lista");
  return r.id;
}

/** Añade varios productos de golpe en una sola escritura. */
export function addAllToLista(productoIds) {
  const batch = writeBatch(db);
  productoIds.forEach((productoId) => batch.set(ref("lista_compra"), { productoId, checked: false, cantidad: "" }));
  siFalla(batch.commit(), "No se pudo añadir a la lista");
}

export function restaurarLista(item) {
  siFalla(
    setDoc(ref("lista_compra", item.id), { productoId: item.productoId, checked: item.checked, cantidad: item.cantidad }),
    "No se pudo deshacer",
  );
}

export function cantidadLista(id, cantidad) {
  siFalla(updateDoc(ref("lista_compra", id), { cantidad }), "No se pudo guardar la cantidad");
}

/** Mete o saca un producto del carro. Sigue en la lista hasta "Terminar compra". */
export function setEnCarro(id, enCarro) {
  siFalla(updateDoc(ref("lista_compra", id), { checked: enCarro }), "No se pudo actualizar la lista");
}

export const quitarDeLista = (id) => siFalla(deleteDoc(ref("lista_compra", id)), "No se pudo quitar de la lista");

/**
 * Termina la compra: todo lo que está en el carro pasa a la despensa (combinando
 * cantidades) y sale de la lista, en una sola escritura atómica. También cuenta
 * cuántas veces se compra cada producto para sugerir los habituales.
 * Devuelve lo necesario para deshacerlo.
 */
export function terminarCompra(enCarro) {
  const batch = writeBatch(db);
  const despensa = datos.despensa ?? [];
  const cambios = enCarro.map((item) => {
    const existente = despensa.find((x) => x.productoId === item.productoId);
    let cambio;
    if (existente) {
      batch.update(ref("despensa", existente.id), { cantidad: combinarCantidades(existente.cantidad, item.cantidad) });
      cambio = { id: existente.id, cantidadAnterior: existente.cantidad };
    } else {
      const r = ref("despensa");
      batch.set(r, { productoId: item.productoId, cantidad: item.cantidad });
      cambio = { id: r.id, creado: true };
    }
    batch.delete(ref("lista_compra", item.id));
    batch.update(ref("productos", item.productoId), { vecesComprado: increment(1) });
    return cambio;
  });
  siFalla(batch.commit(), "No se pudo terminar la compra");
  return { items: enCarro, cambios };
}

export function deshacerTerminarCompra({ items, cambios }) {
  const batch = writeBatch(db);
  cambios.forEach((c) => {
    if (c.creado) batch.delete(ref("despensa", c.id));
    else batch.update(ref("despensa", c.id), { cantidad: c.cantidadAnterior });
  });
  items.forEach((item) => {
    batch.set(ref("lista_compra", item.id), { productoId: item.productoId, checked: true, cantidad: item.cantidad });
    batch.update(ref("productos", item.productoId), { vecesComprado: increment(-1) });
  });
  siFalla(batch.commit(), "No se pudo deshacer");
}

// ─── Menú semanal ─────────────────────────────────────────────────────────────

export function setMenuEntry(weekKey, hueco, recetaId) {
  siFalla(setDoc(menuRef(weekKey, hueco), { recetaId }), "No se pudo guardar el menú");
}

export function clearMenuEntry(weekKey, hueco) {
  siFalla(deleteDoc(menuRef(weekKey, hueco)), "No se pudo quitar la receta");
}

/** Vacía la semana [entradas] ({ hueco: recetaId }, lo que se ve en pantalla). */
export function clearMenuWeek(weekKey, entradas) {
  const batch = writeBatch(db);
  Object.keys(entradas).forEach((hueco) => batch.delete(menuRef(weekKey, hueco)));
  siFalla(batch.commit(), "No se pudo vaciar la semana");
}

export function restoreMenuEntries(weekKey, entradas) {
  const batch = writeBatch(db);
  Object.entries(entradas).forEach(([hueco, recetaId]) => batch.set(menuRef(weekKey, hueco), { recetaId }));
  siFalla(batch.commit(), "No se pudo deshacer");
}

/**
 * Copia el menú de una semana a otra. Solo rellena los huecos vacíos del destino,
 * nunca pisa lo que ya estuviera planificado. Devuelve cuántas comidas se copiaron.
 */
export async function copyMenu(desdeWeekKey, aWeekKey) {
  const [origen, destino] = await Promise.all([
    getDocs(collection(db, "menu_semanal", desdeWeekKey, "entries")),
    getDocs(collection(db, "menu_semanal", aWeekKey, "entries")),
  ]);
  const ocupados = new Set(destino.docs.map((d) => d.id));
  const aCopiar = origen.docs.filter((d) => !ocupados.has(d.id) && d.data().recetaId);
  if (!aCopiar.length) return 0;
  const batch = writeBatch(db);
  aCopiar.forEach((d) => batch.set(menuRef(aWeekKey, d.id), { recetaId: d.data().recetaId }));
  siFalla(batch.commit(), "No se pudo copiar el menú");
  return aCopiar.length;
}

// ─── Tareas semanales ─────────────────────────────────────────────────────────

function datosTarea(t, timestamp) {
  const d = { tareaId: t.tareaId, asignadoA: t.asignadoA, completada: !!t.completada, timestamp };
  if (t.fechaLimite) d.fechaLimite = t.fechaLimite;
  if (t.repeticionId) d.repeticionId = t.repeticionId;
  return d;
}

export function addTareaSemanal(weekKey, tarea) {
  const r = tareaRef(weekKey);
  siFalla(setDoc(r, datosTarea(tarea, Date.now())), "No se pudo crear la tarea");
  return r.id;
}

/**
 * Crea todas las tareas de una serie en una única escritura atómica (sin series
 * a medias si falla la conexión), junto con el documento REP_ que guarda sus referencias.
 */
export function addSerieTareas(repeticionId, tareas) {
  const ahora = Date.now();
  const batch = writeBatch(db);
  const referencias = tareas.map(({ weekKey, tarea }) => {
    const r = tareaRef(weekKey);
    batch.set(r, datosTarea({ ...tarea, repeticionId }, ahora));
    return { weekKey, itemId: r.id };
  });
  batch.set(repRef(repeticionId), { references: referencias, isRepeticion: true });
  siFalla(batch.commit(), "No se pudo crear la serie de tareas");
}

/** Vuelve a crear una tarea borrada con su mismo id (para "Deshacer"). */
export function restaurarTarea(tarea) {
  siFalla(setDoc(tareaRef(tarea.weekKey, tarea.id), datosTarea(tarea, tarea.timestamp)), "No se pudo deshacer");
}

export function setTareaCompletada(weekKey, id, completada) {
  siFalla(updateDoc(tareaRef(weekKey, id), { completada }), "No se pudo actualizar la tarea");
}

/**
 * Actualiza una tarea. Si la nueva fecha cae en otra semana, mueve el documento
 * a esa semana (si no, la tarea seguiría apareciendo en la semana antigua).
 * Devuelve la semana donde queda.
 */
export async function updateTareaSemanal(tarea) {
  const desde = tarea.weekKey;
  const hacia = tarea.fechaLimite ? weekKeyOf(tarea.fechaLimite) : desde;
  if (hacia === desde) {
    const cambios = { tareaId: tarea.tareaId, asignadoA: tarea.asignadoA, fechaLimite: tarea.fechaLimite ?? null, completada: tarea.completada };
    siFalla(updateDoc(tareaRef(desde, tarea.id), cambios), "No se pudo guardar la tarea");
    return desde;
  }
  const batch = writeBatch(db);
  batch.set(tareaRef(hacia, tarea.id), datosTarea(tarea, tarea.timestamp));
  batch.delete(tareaRef(desde, tarea.id));
  siFalla(batch.commit(), "No se pudo mover la tarea");

  // Mantener al día las referencias de la serie para que "borrar serie" la encuentre
  if (tarea.repeticionId) {
    try {
      const meta = await getDoc(repRef(tarea.repeticionId));
      const refs = meta.exists() ? meta.data().references : null;
      if (Array.isArray(refs)) {
        const nuevas = refs.map((r) => (r.itemId === tarea.id ? { weekKey: hacia, itemId: tarea.id } : r));
        siFalla(updateDoc(repRef(tarea.repeticionId), { references: nuevas }), "No se pudo actualizar la serie");
      }
    } catch (e) {
      console.warn("No se pudo leer la serie", e);
    }
  }
  return hacia;
}

export function borrarTareaSemanal(weekKey, id) {
  siFalla(deleteDoc(tareaRef(weekKey, id)), "No se pudo borrar la tarea");
}

/**
 * Borra todas las tareas de una serie. Usa el documento REP_ con sus referencias y,
 * para series antiguas sin él, busca ±60 semanas alrededor de la semana conocida.
 */
export async function borrarSerie(repeticionId, baseWeekKey) {
  const meta = await getDoc(repRef(repeticionId));
  if (meta.exists()) {
    const refs = (meta.data().references ?? []).filter((r) => r?.weekKey && r?.itemId);
    // Firestore admite hasta 500 operaciones por escritura
    for (let i = 0; i < refs.length; i += 450) {
      const batch = writeBatch(db);
      refs.slice(i, i + 450).forEach((r) => batch.delete(tareaRef(r.weekKey, r.itemId)));
      await batch.commit();
    }
    await deleteDoc(repRef(repeticionId));
    return;
  }
  for (let delta = -60; delta <= 60; delta++) {
    const wk = shiftWeek(baseWeekKey, delta);
    const snap = await getDocs(query(collection(db, "tareas_semanales", wk, "items"), where("repeticionId", "==", repeticionId)));
    await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
  }
}
