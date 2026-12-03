// Datos en tiempo real. Cada colección se escucha una sola vez para toda la app y las
// pantallas leen de aquí al pintarse: cuando Firestore avisa de un cambio (de este móvil,
// del otro o de la caché local) se vuelve a pintar lo que se está viendo.
import { db, collection, onSnapshot } from "./firebase.js";
import { aviso } from "./ui.js";

const oyentes = new Set();
let avisoPendiente = false;

/** Llama a [fn] (una vez por tanda de cambios) cuando cambie cualquier dato. */
export function alCambiar(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

function cambiado() {
  if (avisoPendiente) return;
  avisoPendiente = true;
  queueMicrotask(() => {
    avisoPendiente = false;
    oyentes.forEach((fn) => fn());
  });
}

let errorAvisado = false;
function alFallar(texto) {
  return (err) => {
    console.error(texto, err);
    // Un solo aviso aunque fallen todas las colecciones a la vez (p. ej. sin permiso)
    if (errorAvisado) return;
    errorAvisado = true;
    setTimeout(() => (errorAvisado = false), 5000);
    aviso(err?.code === "permission-denied" ? "Tu cuenta no tiene permiso para ver los datos" : texto, { error: true });
  };
}

const str = (v, porDefecto = "") => (typeof v === "string" ? v : porDefecto);

// ─── Colecciones de toda la app ───────────────────────────────────────────────

const MAPEOS = {
  estancias: (id, d) => ({ id, name: str(d.name), colorHex: str(d.colorHex, "#FF5722") }),
  tareasMaestro: (id, d) => ({ id, name: str(d.name), estanciaId: str(d.estanciaId) }),
  productos: (id, d) => ({ id, name: str(d.name), categoria: str(d.categoria, "OTROS"), vecesComprado: Number(d.vecesComprado) || 0 }),
  recetas: (id, d) => ({
    id, name: str(d.name), notionUrl: str(d.notionUrl),
    productoIds: Array.isArray(d.productoIds) ? d.productoIds.filter((x) => typeof x === "string") : [],
  }),
  despensa: (id, d) => ({ id, productoId: str(d.productoId), cantidad: str(d.cantidad) }),
  lista: (id, d) => ({ id, productoId: str(d.productoId), checked: d.checked === true, cantidad: str(d.cantidad) }),
};
const COLECCIONES = {
  estancias: "estancias", tareasMaestro: "tareas_maestro", productos: "productos",
  recetas: "recetas", despensa: "despensa", lista: "lista_compra",
};

/** null mientras se cargan por primera vez. */
export const datos = { estancias: null, tareasMaestro: null, productos: null, recetas: null, despensa: null, lista: null };

// Índices que se recalculan solo cuando cambia su colección
const indices = {};
function indice(clave, nombre, construir) {
  const lista = datos[nombre] ?? [];
  if (indices[clave]?.fuente !== lista) indices[clave] = { fuente: lista, valor: construir(lista) };
  return indices[clave].valor;
}
export const porId = (nombre) => indice(`porId:${nombre}`, nombre, (l) => new Map(l.map((x) => [x.id, x])));
/** ids de productos que hay en la despensa */
export const enCasa = () => indice("enCasa", "despensa", (l) => new Set(l.map((x) => x.productoId)));
/** productoId → cantidad en la despensa */
export const cantidadEnCasa = () => indice("cantidadEnCasa", "despensa", (l) => new Map(l.map((x) => [x.productoId, x.cantidad])));
/** ids de productos apuntados en la lista (también los del carro) */
export const enLista = () => indice("enLista", "lista", (l) => new Set(l.map((x) => x.productoId)));

let escuchando = [];

export function empezar() {
  parar();
  escuchando = Object.entries(COLECCIONES).map(([nombre, ruta]) =>
    onSnapshot(
      collection(db, ruta),
      (snap) => {
        datos[nombre] = snap.docs.map((d) => MAPEOS[nombre](d.id, d.data()));
        cambiado();
      },
      alFallar("No se pudieron cargar los datos"),
    ),
  );
}

/** Al cerrar sesión: dejar de escuchar y olvidar lo cargado. */
export function parar() {
  escuchando.forEach((u) => u());
  escuchando = [];
  for (const k of Object.keys(datos)) datos[k] = null;
  for (const s of semanas.values()) s.parar();
  semanas.clear();
}

// ─── Semanas (menú y tareas) ──────────────────────────────────────────────────
// Se escuchan bajo demanda: la pantalla pide la semana que muestra. Las que nadie ha
// pedido en un par de minutos se dejan de escuchar (la caché local las conserva).

const semanas = new Map();
const OLVIDAR_TRAS_MS = 120_000;

function semana(tipo, weekKey) {
  const clave = `${tipo}:${weekKey}`;
  let s = semanas.get(clave);
  if (!s) {
    s = { datos: undefined, usado: 0 };
    const ruta = tipo === "menu"
      ? collection(db, "menu_semanal", weekKey, "entries")
      : collection(db, "tareas_semanales", weekKey, "items");
    s.parar = onSnapshot(
      ruta,
      (snap) => {
        if (tipo === "menu") {
          s.datos = Object.fromEntries(snap.docs.map((d) => [d.id, str(d.data().recetaId)]).filter(([, r]) => r));
        } else {
          s.datos = snap.docs.map((d) => {
            const x = d.data();
            return {
              id: d.id, weekKey,
              tareaId: str(x.tareaId), asignadoA: str(x.asignadoA, "dani"),
              fechaLimite: typeof x.fechaLimite === "string" ? x.fechaLimite : null,
              completada: x.completada === true, timestamp: Number(x.timestamp) || 0,
              repeticionId: typeof x.repeticionId === "string" ? x.repeticionId : null,
            };
          });
        }
        cambiado();
      },
      alFallar(tipo === "menu" ? "No se pudo cargar el menú" : "No se pudieron cargar las tareas"),
    );
    semanas.set(clave, s);
  }
  s.usado = Date.now();
  return s.datos;
}

/** { hueco: recetaId } de la semana, o undefined mientras carga. */
export const menuDe = (weekKey) => semana("menu", weekKey);
/** Tareas de la semana, o undefined mientras carga. */
export const tareasDe = (weekKey) => semana("tareas", weekKey);

/** Tareas de varias semanas juntas (vista de mes); undefined si alguna aún carga. */
export function tareasDeSemanas(weekKeys) {
  const listas = weekKeys.map(tareasDe);
  return listas.some((l) => l === undefined) ? undefined : listas.flat();
}

setInterval(() => {
  const limite = Date.now() - OLVIDAR_TRAS_MS;
  for (const [clave, s] of semanas) {
    if (s.usado < limite) {
      s.parar();
      semanas.delete(clave);
    }
  }
}, 30_000);
