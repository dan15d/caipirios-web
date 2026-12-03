// Lógica pura de Caipiriños: sin Firebase ni DOM, para poder probarla con `node --test`.
// Es una traducción de la app Android (WeekUtils, TextUtils, combinarCantidades, Faltantes…),
// así que las dos apps calculan exactamente lo mismo sobre los mismos datos.

// ─── Catálogos fijos ──────────────────────────────────────────────────────────

export const USUARIOS = [
  { id: "dani", label: "Dani", emoji: "💙", color: "#4A6CC8" },
  { id: "cris", label: "Cris", emoji: "❤️", color: "#BE4A4A" },
];
export const usuarioDe = (id) => USUARIOS.find((u) => u.id === id) ?? USUARIOS[0];

// El id es el que se guarda en Firestore (mismo nombre que el enum de Android)
export const CATEGORIAS = [
  { id: "ALIMENTACION", label: "Alimentación", icon: "🍏" },
  { id: "BEBIDAS", label: "Bebidas", icon: "🥤" },
  { id: "LIMPIEZA", label: "Limpieza", icon: "🧹" },
  { id: "HIGIENE", label: "Cuidado Personal", icon: "🧼" },
  { id: "HOGAR", label: "Hogar", icon: "🏠" },
  { id: "MASCOTAS", label: "Mascotas", icon: "🐾" },
  { id: "OTROS", label: "Otros", icon: "📦" },
];
export const categoriaDe = (id) => CATEGORIAS.find((c) => c.id === id) ?? CATEGORIAS.at(-1);
export const nombreConIcono = (p) => `${categoriaDe(p.categoria).icon} ${p.name}`;

export const DIAS = [
  { id: "LUNES", label: "Lunes" },
  { id: "MARTES", label: "Martes" },
  { id: "MIERCOLES", label: "Miércoles" },
  { id: "JUEVES", label: "Jueves" },
  { id: "VIERNES", label: "Viernes" },
  { id: "SABADO", label: "Sábado" },
  { id: "DOMINGO", label: "Domingo" },
];

// Huecos de cada día del menú. En Firestore la clave es "{DIA}_{hueco}", ej: "LUNES_COMIDA_1".
export const SLOTS = [
  { id: "DESAYUNO", label: "Desayuno", corto: "☕ Desayuno" },
  { id: "COMIDA_1", label: "Comida · 1er plato", corto: "🍽️ Comida 1º" },
  { id: "COMIDA_2", label: "Comida · 2º plato", corto: "🍽️ Comida 2º" },
  { id: "CENA_1", label: "Cena · 1er plato", corto: "🌙 Cena 1º" },
  { id: "CENA_2", label: "Cena · 2º plato", corto: "🌙 Cena 2º" },
];
export const slotKey = (diaId, slotId) => `${diaId}_${slotId}`;

/** "LUNES_COMIDA_1" → "Lunes · Comida · 1er plato" */
export function labelDeSlot(key) {
  const dia = DIAS.find((d) => key.startsWith(d.id + "_"));
  if (!dia) return key;
  const slot = SLOTS.find((s) => slotKey(dia.id, s.id) === key);
  return slot ? `${dia.label} · ${slot.label}` : dia.label;
}

export const RECURRENCIAS = [
  { id: "NINGUNA", label: "No se repite", veces: 1 },
  { id: "SEMANAL", label: "Cada semana (1 año)", veces: 52 },
  { id: "QUINCENAL", label: "Cada 15 días (1 año)", veces: 26 },
  { id: "MENSUAL", label: "Cada mes (1 año)", veces: 12 },
];

export const COLORES_ESTANCIA = [
  "#F44336", "#E91E63", "#9C27B0", "#673AB7",
  "#3F51B5", "#2196F3", "#03A9F4", "#00BCD4",
  "#009688", "#4CAF50", "#8BC34A", "#CDDC39",
  "#FFC107", "#FF9800", "#FF5722", "#795548",
];

// ─── Fechas ───────────────────────────────────────────────────────────────────
// Las fechas viajan como texto "YYYY-MM-DD" (igual que en Firestore) y se calculan en UTC,
// para que los cambios de hora de marzo y octubre no muevan ningún día.

const MS_DIA = 86_400_000;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
const pad = (n) => String(n).padStart(2, "0");
const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function aUTC(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}
const deUTC = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Fecha de hoy en la zona horaria del móvil, como "YYYY-MM-DD". */
export const hoyISO = (ahora = new Date()) => `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}`;

export const sumarDias = (iso, n) => deUTC(aUTC(iso) + n * MS_DIA);

/** Como LocalDate.plusMonths: el 31 de enero + 1 mes es el 28 (o 29) de febrero. */
export function sumarMeses(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const total = m - 1 + n;
  const anio = y + Math.floor(total / 12);
  const mes = ((total % 12) + 12) % 12;
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  return `${anio}-${pad(mes + 1)}-${pad(Math.min(d, ultimo))}`;
}

/** 0 = lunes … 6 = domingo */
export const diaSemanaIndex = (iso) => (new Date(aUTC(iso)).getUTCDay() + 6) % 7;

/** Semana ISO 8601, ej: "2026-W49". Es la semana a la que pertenece su jueves. */
export function weekKeyOf(iso) {
  const jueves = sumarDias(iso, 3 - diaSemanaIndex(iso));
  const anio = Number(jueves.slice(0, 4));
  const semana = Math.floor((aUTC(jueves) - aUTC(`${anio}-01-01`)) / MS_DIA / 7) + 1;
  return `${anio}-W${pad(semana)}`;
}

/** Lunes de la semana indicada. */
export function mondayOf(weekKey) {
  const [anio, semana] = weekKey.split("-W").map(Number);
  // El 4 de enero siempre cae en la semana 1
  const cuatro = `${anio}-01-04`;
  return sumarDias(cuatro, -diaSemanaIndex(cuatro) + (semana - 1) * 7);
}

export const currentWeekKey = (hoy = hoyISO()) => weekKeyOf(hoy);
export const shiftWeek = (weekKey, delta) => weekKeyOf(sumarDias(mondayOf(weekKey), delta * 7));
export const fechaDe = (weekKey, dayIndex) => sumarDias(mondayOf(weekKey), dayIndex);

const diaYMesCorto = (iso) => `${Number(iso.slice(8))} ${MESES_CORTOS[Number(iso.slice(5, 7)) - 1]}`;

/** "30 nov – 6 dic" */
export function rangeLabel(weekKey) {
  const lunes = mondayOf(weekKey);
  return `${diaYMesCorto(lunes)} – ${diaYMesCorto(sumarDias(lunes, 6))}`;
}

/** "Esta semana", "Semana que viene", "Semana pasada", "Dentro de 3 semanas"… */
export function relativeWeekLabel(weekKey, hoy = hoyISO()) {
  const delta = Math.round((aUTC(mondayOf(weekKey)) - aUTC(mondayOf(weekKeyOf(hoy)))) / (7 * MS_DIA));
  if (delta === 0) return "Esta semana";
  if (delta === 1) return "Semana que viene";
  if (delta === -1) return "Semana pasada";
  return delta > 1 ? `Dentro de ${delta} semanas` : `Hace ${-delta} semanas`;
}

// Los meses van como "YYYY-MM" y no como una semana: en Android el mes salía del lunes
// de la semana, así que el 2 de diciembre (semana del lunes 30 nov) mostraba noviembre.

/** "2026-12-02" → "2026-12" */
export const mesDe = (iso) => iso.slice(0, 7);

/** Mes al que pertenece una semana: el de su jueves (el que tiene más días de esa semana). */
export const mesDeSemana = (weekKey) => mesDe(fechaDe(weekKey, 3));

export const sumarMesesA = (mes, n) => mesDe(sumarMeses(`${mes}-01`, n));

/** "2026-12" → "Diciembre 2026" */
export const etiquetaMes = (mes) => `${mayuscula(MESES[Number(mes.slice(5, 7)) - 1])} ${mes.slice(0, 4)}`;

/** Semanas que tienen algún día de ese mes. */
export function semanasDelMes(mes) {
  const inicio = `${mes}-01`;
  const fin = sumarDias(sumarMeses(inicio, 1), -1);
  const claves = [];
  for (let d = inicio; d <= fin; d = sumarDias(d, 1)) {
    const wk = weekKeyOf(d);
    if (!claves.includes(wk)) claves.push(wk);
  }
  return claves;
}

/** "2026-12-02" → "02/12/2026" */
export const formatoEuropeo = (iso) => (iso ? `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "Sin fecha");

/** "Hoy · Miércoles (02/12/2026)", "Mañana · …", "Ayer · …" o solo "Lunes (07/12/2026)". */
export function diaYFecha(iso, hoy = hoyISO()) {
  const prefijo = iso === hoy ? "Hoy · " : iso === sumarDias(hoy, 1) ? "Mañana · " : iso === sumarDias(hoy, -1) ? "Ayer · " : "";
  return `${prefijo}${DIAS[diaSemanaIndex(iso)].label} (${formatoEuropeo(iso)})`;
}

/** "Miércoles, 2 de diciembre" */
export const fechaLarga = (iso) =>
  `${DIAS[diaSemanaIndex(iso)].label}, ${Number(iso.slice(8))} de ${MESES[Number(iso.slice(5, 7)) - 1]}`;

/** true si la fecha ya pasó (anterior a hoy). Las fechas ISO se comparan bien como texto. */
export const isPast = (iso, hoy = hoyISO()) => !!iso && iso < hoy;

/** "20/10" del día indicado (0 = lunes) de esa semana */
export const shortDateOf = (weekKey, dayIndex) => {
  const iso = fechaDe(weekKey, dayIndex);
  return `${iso.slice(8)}/${iso.slice(5, 7)}`;
};
export const isToday = (weekKey, dayIndex, hoy = hoyISO()) => fechaDe(weekKey, dayIndex) === hoy;

// ─── Texto ────────────────────────────────────────────────────────────────────

/** Minúsculas y sin tildes, para que "platano" encuentre "Plátano". */
export const normalizado = (s) => String(s ?? "").normalize("NFD").replace(/\p{Mn}+/gu, "").toLowerCase().trim();

export const coincideCon = (texto, query) => !String(query ?? "").trim() || normalizado(texto).includes(normalizado(query));

const collatorEs = new Intl.Collator("es", { sensitivity: "base" });

/** Orden alfabético en español (ignora mayúsculas y tildes; la ñ va tras la n). */
export const ordenadosPor = (lista, selector) => [...lista].sort((a, b) => collatorEs.compare(selector(a), selector(b)));

export const nombreDuplicado = (nombre, existentes) =>
  !!nombre.trim() && existentes.some((e) => normalizado(e) === normalizado(nombre));

/** "Tortilla" → "Tortilla (2)", o el primer número libre. */
export function nombreCopia(nombre, existentes) {
  const usados = new Set(existentes);
  for (let n = 2; ; n++) if (!usados.has(`${nombre} (${n})`)) return `${nombre} (${n})`;
}

export const plural = (n, uno, varios) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);

// ─── Cantidades ───────────────────────────────────────────────────────────────

// Unidad → [magnitud, factor a la unidad base]
const UNIDADES = { g: ["peso", 1], gr: ["peso", 1], kg: ["peso", 1000], ml: ["vol", 1], cl: ["vol", 10], l: ["vol", 1000] };

function parseCantidad(s) {
  const m = /^\s*([\d.,]+)\s*([a-zA-ZáéíóúÁÉÍÓÚ]*)\s*$/.exec(s);
  if (!m) return null;
  const n = Number(m[1].replaceAll(",", "."));
  return Number.isFinite(n) ? [n, m[2].trim().toLowerCase()] : null;
}

function formatCantidad(n, unidad) {
  const num = Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
  return unidad ? `${num} ${unidad}` : num;
}

/**
 * Cantidad que queda en la despensa al comprar [comprada] teniendo ya [actual]:
 * - Si son compatibles se suman, convirtiendo g↔kg y ml↔cl↔l ("1 kg" + "500 g" = "1.5 kg").
 * - Si no, manda lo comprado: lo anterior ya no es fiable.
 * - Si se compra sin cantidad, la cantidad pasa a ser desconocida ("").
 */
export function combinarCantidades(actual, comprada) {
  if (!comprada.trim()) return "";
  if (!actual.trim()) return comprada.trim();
  const a = parseCantidad(actual);
  const b = parseCantidad(comprada);
  if (!a || !b) return comprada.trim();
  const ua = UNIDADES[a[1]];
  const ub = UNIDADES[b[1]];
  if (ua && ub && ua[0] === ub[0]) {
    // Misma magnitud: se suma en la unidad base y se expresa en la mayor de las dos
    const [unidad, factor] = ua[1] >= ub[1] ? [a[1], ua[1]] : [b[1], ub[1]];
    return formatCantidad((a[0] * ua[1] + b[0] * ub[1]) / factor, unidad);
  }
  if (a[1] === b[1]) return formatCantidad(a[0] + b[0], a[1]);
  return comprada.trim();
}

export const CANTIDADES_RAPIDAS = ["1", "2", "6", "12", "500 g", "1 kg", "1 l"];

// ─── Compra y menú ────────────────────────────────────────────────────────────

/**
 * Ventana de planificación de la compra: de hoy a 6 días después. Inicio y Compra usan
 * la misma, para que "lo que falta para el menú" dé la misma cifra en las dos pantallas.
 */
export const DIAS_PLAN_COMPRA = 7;
export const TEXTO_PLAN_COMPRA = "próximos 7 días";

/** [{ weekKey, dia }] de cada uno de los próximos días, empezando hoy. */
export function diasPlanCompra(hoy = hoyISO()) {
  return Array.from({ length: DIAS_PLAN_COMPRA }, (_, i) => {
    const fecha = sumarDias(hoy, i);
    return { weekKey: weekKeyOf(fecha), dia: DIAS[diaSemanaIndex(fecha)].id };
  });
}
export const semanasPlanCompra = (hoy = hoyISO()) => [...new Set(diasPlanCompra(hoy).map((d) => d.weekKey))];

/** Ingredientes de la receta que no hay en la despensa. */
export const faltanEnCasa = (receta, enCasa) => receta.productoIds.filter((id) => !enCasa.has(id));
export const cocinable = (receta, enCasa) => receta.productoIds.length > 0 && faltanEnCasa(receta, enCasa).length === 0;

/**
 * Ingredientes de las recetas planificadas en los próximos días que no están en casa
 * ni apuntados en la lista (tampoco en el carro). [menus]: { weekKey: { hueco: recetaId } }.
 */
export function calcularFaltantes(menus, recetas, productos, enCasa, enLista, hoy = hoyISO()) {
  const recetasById = new Map(recetas.map((r) => [r.id, r]));
  const plan = new Map();
  for (const { weekKey, dia } of diasPlanCompra(hoy)) {
    for (const [hueco, recetaId] of Object.entries(menus[weekKey] ?? {})) {
      const receta = recetasById.get(recetaId);
      if (receta && hueco.split("_")[0] === dia) plan.set(receta.id, receta);
    }
  }
  const recetasPlan = [...plan.values()];
  const faltan = productos
    .filter((p) => !enCasa.has(p.id) && !enLista.has(p.id))
    .map((p) => ({ producto: p, recetas: recetasPlan.filter((r) => r.productoIds.includes(p.id)).map((r) => r.name) }))
    .filter((f) => f.recetas.length > 0);
  return ordenadosPor(faltan, (f) => f.producto.name);
}

/**
 * Receta al azar para un hueco: prioriza las que no se repiten esta semana
 * y, de esas, las que tienen más ingredientes en casa.
 */
export function sugerirReceta(recetas, usadas, enCasa, aleatorio = Math.random) {
  let candidatas = recetas.filter((r) => !usadas.has(r.id));
  if (!candidatas.length) candidatas = recetas;
  if (!candidatas.length) return null;
  const faltan = (r) => faltanEnCasa(r, enCasa).length;
  const minimo = Math.min(...candidatas.map(faltan));
  const mejores = candidatas.filter((r) => faltan(r) === minimo);
  return mejores[Math.floor(aleatorio() * mejores.length)];
}

/** Lista agrupada por categoría (en el orden de CATEGORIAS) y por nombre dentro de cada una. */
export function agruparPorCategoria(items, productoDe) {
  const grupos = new Map();
  for (const item of items) {
    const producto = productoDe(item);
    if (!producto) continue;
    const cat = categoriaDe(producto.categoria).id;
    if (!grupos.has(cat)) grupos.set(cat, []);
    grupos.get(cat).push({ item, producto });
  }
  return CATEGORIAS.filter((c) => grupos.has(c.id)).map((c) => ({
    categoria: c,
    items: ordenadosPor(grupos.get(c.id), (x) => x.producto.name),
  }));
}

/** Texto de la lista para mandarlo por WhatsApp. */
export function textoParaCompartir(grupos) {
  const lineas = ["🛒 Lista de la compra"];
  for (const { categoria, items } of grupos) {
    lineas.push("", `${categoria.icon} ${categoria.label}`);
    for (const { item, producto } of items) lineas.push(`• ${producto.name}${item.cantidad?.trim() ? ` (${item.cantidad})` : ""}`);
  }
  return lineas.join("\n");
}

// ─── Tareas ───────────────────────────────────────────────────────────────────

/**
 * Tareas que hay que crear para una tarea nueva: una sola o la serie de un año.
 * Devuelve [{ weekKey, tarea }] con la semana donde se guarda cada una.
 */
export function generarSerie({ tareaId, asignadoA, fechaLimite, tipo, weekKeyActual }) {
  const veces = (RECURRENCIAS.find((r) => r.id === tipo) ?? RECURRENCIAS[0]).veces;
  const base = fechaLimite ?? mondayOf(weekKeyActual);
  return Array.from({ length: veces }, (_, i) => {
    let fecha;
    if (tipo === "SEMANAL") fecha = sumarDias(base, i * 7);
    else if (tipo === "QUINCENAL") fecha = sumarDias(base, i * 14);
    else if (tipo === "MENSUAL") fecha = sumarMeses(base, i);
    else fecha = fechaLimite;
    return {
      weekKey: fecha ? weekKeyOf(fecha) : weekKeyActual,
      tarea: { tareaId, asignadoA, fechaLimite: fechaLimite && fecha ? fecha : null, completada: false },
    };
  });
}

/** Mis tareas pendientes en el orden de Inicio: atrasadas, hoy, sin fecha y próximas. */
export function ordenarPendientes(tareas, hoy = hoyISO()) {
  const peso = (t) => (t.fechaLimite == null ? 2 : isPast(t.fechaLimite, hoy) ? 0 : t.fechaLimite === hoy ? 1 : 3);
  return [...tareas].sort((a, b) => peso(a) - peso(b) || (a.fechaLimite ?? "").localeCompare(b.fechaLimite ?? ""));
}

export function mensajeProgreso(hechas, total) {
  const progreso = total === 0 ? 0 : hechas / total;
  if (hechas === total) return "¡Todo hecho! La casa os lo agradece 🎉";
  if (progreso >= 0.75) return "¡Ya casi está! 💪";
  if (progreso >= 0.4) return "Vais por buen camino";
  if (hechas > 0) return "Buen comienzo";
  return "¡A por ello!";
}

// ─── Inicio ───────────────────────────────────────────────────────────────────

export function saludo(hora = new Date().getHours()) {
  if (hora >= 6 && hora <= 12) return "Buenos días";
  if (hora >= 13 && hora <= 20) return "Buenas tardes";
  return "Buenas noches";
}

export function resumenDelDia(tareasPendientes, hayComida, porComprar) {
  const partes = [
    tareasPendientes === 0 ? "No tienes tareas pendientes para hoy"
      : tareasPendientes === 1 ? "Tienes 1 tarea pendiente" : `Tienes ${tareasPendientes} tareas pendientes`,
    hayComida ? "el menú de hoy ya está pensado" : "aún no sabéis qué comer hoy",
  ];
  if (porComprar > 0) partes.push(porComprar === 1 ? "hay 1 cosa en la lista" : `hay ${porComprar} cosas en la lista`);
  return `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}.`;
}
