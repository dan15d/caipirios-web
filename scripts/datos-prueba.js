// Rellena el EMULADOR con datos inventados para probar la web: `npm run datos-prueba`
// (con el emulador ya arrancado). Solo habla con 127.0.0.1: nunca toca los datos reales.
const BASE = "http://127.0.0.1:8181/v1/projects/demo-caipirios/databases/(default)/documents";

function valor(v) {
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(valor) } };
  if (v && typeof v === "object") return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, valor(x)])) } };
  return { nullValue: null };
}

async function poner(ruta, datos) {
  const r = await fetch(`${BASE}/${ruta}`, {
    method: "PATCH",
    // "owner" salta las reglas de seguridad (solo existe en el emulador)
    headers: { Authorization: "Bearer owner", "Content-Type": "application/json" },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, valor(v)])) }),
  });
  if (!r.ok) throw new Error(`${ruta}: ${r.status} ${await r.text()}`);
}

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const { weekKeyOf, DIAS, diaSemanaIndex } = await import("../js/logic.js");
const hoy = new Date();
const dia = (n) => iso(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + n));

const estancias = { cocina: ["Cocina", "#FF9800"], bano: ["Baño", "#03A9F4"], salon: ["Salón", "#4CAF50"], dormitorio: ["Dormitorio", "#9C27B0"] };
const tareas = {
  fregar: ["Fregar los platos", "cocina"], horno: ["Limpiar el horno", "cocina"], banera: ["Limpiar la bañera", "bano"],
  espejo: ["Limpiar el espejo", "bano"], aspirar: ["Aspirar", "salon"], polvo: ["Quitar el polvo", "salon"],
  sabanas: ["Cambiar las sábanas", "dormitorio"], basura: ["Sacar la basura", ""],
};
const productos = {
  arroz: ["Arroz", "ALIMENTACION", 5], tomate: ["Tomate", "ALIMENTACION", 9], cebolla: ["Cebolla", "ALIMENTACION", 7],
  pollo: ["Pollo", "ALIMENTACION", 6], huevos: ["Huevos", "ALIMENTACION", 8], patatas: ["Patatas", "ALIMENTACION", 4],
  lentejas: ["Lentejas", "ALIMENTACION", 2], chorizo: ["Chorizo", "ALIMENTACION", 2], pasta: ["Pasta", "ALIMENTACION", 3],
  platano: ["Plátano", "ALIMENTACION", 6], leche: ["Leche", "BEBIDAS", 10], agua: ["Agua con gas", "BEBIDAS", 1],
  lejia: ["Lejía", "LIMPIEZA", 1], lavavajillas: ["Pastillas lavavajillas", "LIMPIEZA", 2], champu: ["Champú", "HIGIENE", 1],
  pienso: ["Pienso del gato", "MASCOTAS", 3], pilas: ["Pilas AA", "HOGAR", 0], champinones: ["Champiñones", "ALIMENTACION", 0],
};
const recetas = {
  tortilla: ["Tortilla de patatas", ["huevos", "patatas", "cebolla"], "https://www.notion.so/ejemplo"],
  lentejas: ["Lentejas con chorizo", ["lentejas", "chorizo", "cebolla", "patatas"], ""],
  arroz: ["Arroz con pollo", ["arroz", "pollo", "tomate", "cebolla"], ""],
  pasta: ["Pasta con champiñones", ["pasta", "champinones"], ""],
  ensalada: ["Ensalada", ["tomate", "cebolla"], ""],
};

for (const [id, [name, colorHex]] of Object.entries(estancias)) await poner(`estancias/${id}`, { name, colorHex });
for (const [id, [name, estanciaId]] of Object.entries(tareas)) await poner(`tareas_maestro/${id}`, { name, estanciaId });
for (const [id, [name, categoria, vecesComprado]] of Object.entries(productos)) await poner(`productos/${id}`, { name, categoria, vecesComprado });
for (const [id, [name, productoIds, notionUrl]] of Object.entries(recetas)) await poner(`recetas/${id}`, { name, productoIds, notionUrl });

for (const [id, cantidad] of [["huevos", "6"], ["patatas", "2 kg"], ["cebolla", "3"], ["leche", "4"], ["arroz", "1 kg"], ["tomate", ""]]) {
  await poner(`despensa/d_${id}`, { productoId: id, cantidad });
}
for (const [id, checked, cantidad] of [["platano", false, "6"], ["lejia", false, ""], ["pienso", true, "1"], ["agua", false, "12"]]) {
  await poner(`lista_compra/l_${id}`, { productoId: id, checked, cantidad });
}

// Menú de hoy y de los próximos días
const plan = [[0, "COMIDA_1", "arroz"], [0, "CENA_1", "tortilla"], [1, "COMIDA_1", "lentejas"], [2, "CENA_1", "pasta"], [3, "COMIDA_2", "ensalada"], [-1, "COMIDA_1", "tortilla"]];
for (const [n, hueco, receta] of plan) {
  const fecha = dia(n);
  await poner(`menu_semanal/${weekKeyOf(fecha)}/entries/${DIAS[diaSemanaIndex(fecha)].id}_${hueco}`, { recetaId: receta });
}

// Tareas de esta semana (una atrasada, una hoy, una sin fecha, una hecha)
const ahora = Date.now();
const semanaHoy = weekKeyOf(dia(0));
const tareasSemana = [
  ["t1", "fregar", "dani", dia(0), false], ["t2", "aspirar", "cris", dia(1), false], ["t3", "basura", "dani", null, false],
  ["t4", "banera", "cris", null, true], ["t5", "polvo", "dani", dia(-1), false],
];
for (const [id, tareaId, asignadoA, fechaLimite, completada] of tareasSemana) {
  const wk = fechaLimite ? weekKeyOf(fechaLimite) : semanaHoy;
  const datos = { tareaId, asignadoA, completada, timestamp: ahora };
  if (fechaLimite) datos.fechaLimite = fechaLimite;
  await poner(`tareas_semanales/${wk}/items/${id}`, datos);
}

console.log("Datos de prueba creados en el emulador ✓");
