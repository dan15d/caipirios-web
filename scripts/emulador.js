// Arranca el emulador de Firebase (Auth + Firestore) con el proyecto de pruebas «demo-caipirios».
//
//   npm run emulador          → recupera los datos de la última vez y los guarda al cerrar (Ctrl+C)
//   npm run emulador:limpio   → empieza vacío y no guarda nada
//
// Existe porque `firebase emulators:start --import` falla si la carpeta aún no existe
// (la primera vez), y en un script de npm no hay forma cómoda de comprobarlo en Windows y Linux.
import { existsSync } from "node:fs";
import { spawn } from "node:child_process";

const DATOS = "./emulador-datos";
const limpio = process.argv.includes("--limpio");
const args = ["firebase", "emulators:start", "--project", "demo-caipirios"];
if (!limpio) {
  args.push("--export-on-exit", DATOS);
  if (existsSync(DATOS)) args.push("--import", DATOS);
}

const hijo = spawn("npx", args, { stdio: "inherit", shell: process.platform === "win32" });
hijo.on("exit", (codigo) => process.exit(codigo ?? 0));
