// Servidor local para probar la web: `npm run servidor` → http://localhost:5050
// Sirve los archivos tal cual y sin caché (así cada recarga trae el código recién editado).
// En localhost la app usa el emulador de Firebase, nunca los datos reales.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const PUERTO = Number(process.env.PORT) || 5050;
const TIPOS = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml",
};

createServer(async (req, res) => {
  let ruta = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (ruta.endsWith("/")) ruta += "index.html";
  const archivo = normalize(join(RAIZ, ruta));
  if (!archivo.startsWith(RAIZ) || /[\\/](node_modules|scripts|tests)[\\/]|[\\/]\./.test(archivo.slice(RAIZ.length - 1))) {
    res.writeHead(404).end();
    return;
  }
  try {
    const datos = await readFile(archivo);
    res.writeHead(200, { "Content-Type": TIPOS[extname(archivo)] ?? "application/octet-stream", "Cache-Control": "no-store" });
    res.end(datos);
  } catch {
    res.writeHead(404).end("No encontrado");
  }
}).listen(PUERTO, "127.0.0.1", () => console.log(`Caipiriños en http://localhost:${PUERTO}`));
