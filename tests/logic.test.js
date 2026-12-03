// Pruebas de la lógica pura: `npm test` (o `node --test tests/`).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../js/logic.js";

test("combinarCantidades: misma unidad, se suma", () => {
  assert.equal(L.combinarCantidades("1 kg", "2 kg"), "3 kg");
  assert.equal(L.combinarCantidades("1 l", "0,5 l"), "1.5 l");
  assert.equal(L.combinarCantidades("2", "3"), "5");
  assert.equal(L.combinarCantidades("1 latas", "2 latas"), "3 latas");
});

test("combinarCantidades: convierte unidades compatibles", () => {
  assert.equal(L.combinarCantidades("1 kg", "500 g"), "1.5 kg");
  assert.equal(L.combinarCantidades("250 g", "250 g"), "500 g");
  assert.equal(L.combinarCantidades("500 ml", "1 l"), "1.5 l");
  assert.equal(L.combinarCantidades("1 l", "25 cl"), "1.25 l");
});

test("combinarCantidades: incompatibles, manda lo comprado", () => {
  assert.equal(L.combinarCantidades("1 kg", "2 l"), "2 l");
  assert.equal(L.combinarCantidades("un poco", "1 bolsa"), "1 bolsa");
});

test("combinarCantidades: vacíos", () => {
  assert.equal(L.combinarCantidades("", "2 kg"), "2 kg");
  // Comprado sin cantidad: lo que había ya no es fiable → cantidad desconocida
  assert.equal(L.combinarCantidades("2 kg", " "), "");
});

test("búsqueda: ignora tildes y mayúsculas", () => {
  assert.ok(L.coincideCon("Plátano", "platano"));
  assert.ok(L.coincideCon("Champiñones", "CHAMPI"));
  assert.ok(L.coincideCon("Lo que sea", ""));
  assert.ok(!L.coincideCon("Leche", "pan"));
});

test("orden alfabético en español", () => {
  const nombres = ["zanahoria", "Ñora", "aceite", "Óregano", "nata"];
  assert.deepEqual(L.ordenadosPor(nombres, (n) => n), ["aceite", "nata", "Ñora", "Óregano", "zanahoria"]);
});

test("semanas ISO: cambio de año", () => {
  assert.equal(L.weekKeyOf("2025-12-29"), "2026-W01");
  assert.equal(L.shiftWeek("2025-W52", 1), "2026-W01");
  assert.equal(L.mondayOf("2026-W01"), "2025-12-29");
  assert.equal(L.weekKeyOf("2027-01-03"), "2026-W53");
  assert.equal(L.weekKeyOf("2026-12-02"), "2026-W49");
  assert.equal(L.mondayOf("2026-W49"), "2026-11-30");
});

test("etiquetas de semana y fechas", () => {
  assert.equal(L.rangeLabel("2026-W49"), "30 nov – 6 dic");
  assert.equal(L.relativeWeekLabel("2026-W49", "2026-12-02"), "Esta semana");
  assert.equal(L.relativeWeekLabel("2026-W50", "2026-12-02"), "Semana que viene");
  assert.equal(L.relativeWeekLabel("2026-W48", "2026-12-02"), "Semana pasada");
  assert.equal(L.relativeWeekLabel("2026-W52", "2026-12-02"), "Dentro de 3 semanas");
  assert.equal(L.relativeWeekLabel("2026-W45", "2026-12-02"), "Hace 4 semanas");
  assert.equal(L.etiquetaMes("2026-12"), "Diciembre 2026");
  assert.equal(L.diaYFecha("2026-12-02", "2026-12-02"), "Hoy · Miércoles (02/12/2026)");
  assert.equal(L.diaYFecha("2026-12-03", "2026-12-02"), "Mañana · Jueves (03/12/2026)");
  assert.equal(L.diaYFecha("2026-12-07", "2026-12-02"), "Lunes (07/12/2026)");
  assert.equal(L.fechaLarga("2026-12-02"), "Miércoles, 2 de diciembre");
  assert.equal(L.shortDateOf("2026-W49", 2), "02/12");
  assert.ok(L.isToday("2026-W49", 2, "2026-12-02"));
  assert.ok(L.isPast("2026-12-01", "2026-12-02"));
  assert.ok(!L.isPast(null, "2026-12-02"));
});

test("semanas de un mes", () => {
  assert.deepEqual(L.semanasDelMes("2026-01"), ["2026-W01", "2026-W02", "2026-W03", "2026-W04", "2026-W05"]);
  assert.deepEqual(L.semanasDelMes("2026-12"), ["2026-W49", "2026-W50", "2026-W51", "2026-W52", "2026-W53"]);
  // La semana del lunes 30 nov es de diciembre (su jueves es el 3): antes salía noviembre
  assert.equal(L.mesDeSemana("2026-W49"), "2026-12");
  assert.equal(L.sumarMesesA("2026-12", 1), "2027-01");
  assert.equal(L.sumarMesesA("2026-01", -1), "2025-12");
});

test("sumarMeses ajusta a fin de mes", () => {
  assert.equal(L.sumarMeses("2026-01-31", 1), "2026-02-28");
  assert.equal(L.sumarMeses("2026-11-15", 2), "2027-01-15");
  assert.equal(L.sumarMeses("2026-01-15", -1), "2025-12-15");
});

test("generarSerie: semanal durante un año, con fecha", () => {
  const serie = L.generarSerie({ tareaId: "t", asignadoA: "cris", fechaLimite: "2026-12-02", tipo: "SEMANAL", weekKeyActual: "2026-W49" });
  assert.equal(serie.length, 52);
  assert.deepEqual(serie[0], { weekKey: "2026-W49", tarea: { tareaId: "t", asignadoA: "cris", fechaLimite: "2026-12-02", completada: false } });
  assert.equal(serie[1].tarea.fechaLimite, "2026-12-09");
  assert.equal(serie[5].weekKey, "2027-W01");
});

test("generarSerie: sin fecha y sin repetición, en la semana que se ve", () => {
  const [una] = L.generarSerie({ tareaId: "t", asignadoA: "dani", fechaLimite: null, tipo: "NINGUNA", weekKeyActual: "2026-W50" });
  assert.equal(una.weekKey, "2026-W50");
  assert.equal(una.tarea.fechaLimite, null);
  const mensual = L.generarSerie({ tareaId: "t", asignadoA: "dani", fechaLimite: null, tipo: "MENSUAL", weekKeyActual: "2026-W49" });
  assert.equal(mensual.length, 12);
  assert.equal(mensual[1].weekKey, L.weekKeyOf("2026-12-30"));
  assert.equal(mensual[1].tarea.fechaLimite, null);
});

test("calcularFaltantes: solo los próximos 7 días y lo que no está en casa ni en la lista", () => {
  const productos = [
    { id: "a", name: "Arroz", categoria: "ALIMENTACION" },
    { id: "b", name: "Bacalao", categoria: "ALIMENTACION" },
    { id: "c", name: "Cebolla", categoria: "ALIMENTACION" },
    { id: "d", name: "Dátiles", categoria: "ALIMENTACION" },
  ];
  const recetas = [
    { id: "r1", name: "Paella", productoIds: ["a", "b", "c"] },
    { id: "r2", name: "Postre", productoIds: ["d"] },
  ];
  const menus = {
    "2026-W49": { MIERCOLES_COMIDA_1: "r1", LUNES_CENA_1: "r2" }, // el lunes ya pasó
    "2026-W50": { LUNES_COMIDA_1: "r1", MIERCOLES_CENA_1: "r2" }, // el miércoles 9 queda fuera
  };
  const faltan = L.calcularFaltantes(menus, recetas, productos, new Set(["a"]), new Set(["c"]), "2026-12-02");
  assert.deepEqual(faltan.map((f) => [f.producto.id, f.recetas]), [["b", ["Paella"]]]);
});

test("sugerirReceta: evita repetir y prefiere la que tiene todo en casa", () => {
  const recetas = [
    { id: "r1", name: "A", productoIds: ["x"] },
    { id: "r2", name: "B", productoIds: ["y", "z"] },
    { id: "r3", name: "C", productoIds: ["y"] },
  ];
  assert.equal(L.sugerirReceta(recetas, new Set(["r1"]), new Set(["y"]), () => 0).id, "r3");
  assert.equal(L.sugerirReceta(recetas, new Set(["r1", "r2", "r3"]), new Set(["x"]), () => 0).id, "r1");
  assert.equal(L.sugerirReceta([], new Set(), new Set()), null);
});

test("lista para compartir agrupada por categorías", () => {
  const productos = { a: { id: "a", name: "Leche", categoria: "BEBIDAS" }, b: { id: "b", name: "Lejía", categoria: "LIMPIEZA" }, c: { id: "c", name: "Agua", categoria: "BEBIDAS" } };
  const items = [{ productoId: "a", cantidad: "6" }, { productoId: "b", cantidad: "" }, { productoId: "c", cantidad: "" }];
  const grupos = L.agruparPorCategoria(items, (i) => productos[i.productoId]);
  assert.equal(L.textoParaCompartir(grupos), "🛒 Lista de la compra\n\n🥤 Bebidas\n• Agua\n• Leche (6)\n\n🧹 Limpieza\n• Lejía");
});

test("textos de Inicio y de los menús", () => {
  assert.equal(L.resumenDelDia(0, true, 0), "No tienes tareas pendientes para hoy y el menú de hoy ya está pensado.");
  assert.equal(L.resumenDelDia(2, false, 1), "Tienes 2 tareas pendientes, aún no sabéis qué comer hoy y hay 1 cosa en la lista.");
  assert.equal(L.labelDeSlot("LUNES_COMIDA_1"), "Lunes · Comida · 1er plato");
  assert.equal(L.nombreCopia("Tortilla", ["Tortilla", "Tortilla (2)"]), "Tortilla (3)");
  const orden = L.ordenarPendientes(
    [{ id: 1, fechaLimite: "2026-12-05" }, { id: 2, fechaLimite: null }, { id: 3, fechaLimite: "2026-12-02" }, { id: 4, fechaLimite: "2026-11-30" }],
    "2026-12-02",
  );
  assert.deepEqual(orden.map((t) => t.id), [4, 3, 2, 1]);
});
