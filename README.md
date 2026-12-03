# Caipiriños web 🏠

La app de casa de Dani y Cris, en el navegador: despensa y lista de la compra, menú semanal,
tareas y maestros. Usa **la misma base de datos de Firebase que la app Android**, así que lo que
apuntas en el móvil aparece aquí y al revés.

- Sin frameworks ni compilación: HTML, CSS y módulos de JavaScript tal cual (como rolAI).
- Se instala como app (PWA) y abre sin cobertura, por ejemplo en el súper. Lo que marques sin
  conexión se guarda en cuanto vuelva la red.
- Solo entráis vosotros dos, con vuestra cuenta de Google.

## Estructura

```
index.html, styles.css         la página y todo el estilo (modo claro y oscuro)
manifest.webmanifest, sw.js    lo que la hace instalable y la deja abrir sin conexión
icons/                         iconos (salen del icono de la app Android: npm run iconos)
js/
  app.js                       arranque, inicio de sesión, rutas (#/compra…) y barra inferior
  config.js                    configuración de Firebase (hay que rellenarla, ver Paso 2)
  firebase.js                  conexión con Firebase (o con el emulador en este ordenador)
  store.js                     escucha Firestore y guarda los datos en memoria para las pantallas
  db.js                        todas las escrituras (las mismas colecciones y campos que Android)
  logic.js                     lógica sin pantalla: fechas, semanas, faltantes del menú, series…
  ui.js, dialogos.js           piezas comunes: diálogos, avisos con deshacer, filas deslizables…
  views/                       una por pantalla: inicio, compra, menu, tareas, maestros
firestore.rules                quién puede leer y escribir (ver Paso 4)
tests/                         tests de logic.js (npm test)
scripts/                       emulador, datos de prueba, servidor local e iconos
.github/workflows/pages.yml    publica en GitHub Pages en cada push a main
```

## Probarla en este ordenador (sin tocar los datos reales)

En `localhost` la web **siempre** usa el emulador de Firebase con un proyecto de pruebas
(`demo-caipirios`), así que es imposible tocar la base de datos de verdad mientras pruebas.

Hace falta Node 20 o más nuevo y Java 21 (para el emulador de Firestore).

```powershell
npm install
```

En tres terminales:

```powershell
npm run emulador
```

```powershell
npm run servidor
```

```powershell
npm run datos-prueba
```

Abre http://localhost:5050, pulsa «Probar como Dani» y después «Darme acceso como Dani». Estos
dos botones solo existen con el emulador. El emulador guarda sus datos en `emulador-datos/` al
cerrarlo con Ctrl+C (`npm run emulador:limpio` empieza de cero). Su consola está en
http://localhost:4004.

```powershell
npm test
```

## Publicarla

### Paso 1 · Repositorio y GitHub Pages

1. Sube el contenido de esta carpeta (`web/`) a la raíz de un repositorio nuevo, por ejemplo
   `caipirios-web`.
2. En el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Cada push a `main` pasa los tests y publica en `https://<usuario>.github.io/caipirios-web/`.

### Paso 2 · Registrar la web en Firebase

1. [Consola de Firebase](https://console.firebase.google.com) → el proyecto de Caipiriños →
   ⚙️ **Configuración del proyecto** → **Tus apps** → **Añadir app** → icono web `</>`.
   Apodo: `Caipiriños web`. No hace falta Firebase Hosting.
2. Copia el objeto `firebaseConfig` que aparece y pégalo en `js/config.js`, en lugar de los
   `PEGAR_AQUI`. No es secreto: cualquier web con Firebase lo lleva a la vista; lo que protege los
   datos son las reglas del Paso 4.

Mientras no esté rellenado, la web publicada muestra un aviso en vez de la app.

### Paso 3 · Inicio de sesión con Google

1. Consola de Firebase → **Authentication** → **Comenzar** → **Sign-in method** → **Google** →
   activar.
2. **Authentication → Settings → Authorized domains** → añadir `<usuario>.github.io`.
3. Abre la web publicada y entrad cada uno con vuestra cuenta de Google. Saldrá «Casi listo»
   con vuestro código (el **UID** de la cuenta) y el botón «Copiar código».
4. Consola de Firebase → **Firestore** → **Iniciar colección** `miembros`:
   - ID del documento: el UID de Dani → campo `usuario` (string) = `dani`
   - ID del documento: el UID de Cris → campo `usuario` (string) = `cris`
5. Pulsad «Ya está, volver a intentarlo»: ya entra cada uno con su nombre y su color.

Activar Google y crear `miembros` no cambia nada de lo que ya hay: la app Android sigue igual.

### Paso 4 · Cerrar la base de datos (cuando Android también inicie sesión)

Ahora mismo la base de datos está en modo prueba: cualquiera con la configuración podría leerla.
`firestore.rules` la cierra para que solo entren las personas de `miembros`.

**Ojo:** la app Android todavía no inicia sesión, así que **con estas reglas dejaría de
funcionar**. Antes hay que añadirle «Entrar con Google» (Firebase Auth + Credential Manager) y
publicar esa versión en los dos móviles. Después:

```powershell
npx firebase login
```

```powershell
npx firebase deploy --only firestore:rules --project <id-del-proyecto>
```

(o pegar el contenido de `firestore.rules` en Consola → Firestore → **Reglas** → Publicar).

Hasta entonces la web funciona igual con las reglas de ahora: la ficha de `miembros` ya decide
quién ve la app.

## Cosas a saber

- **Mismos datos que Android.** Las colecciones son las mismas (`estancias`, `tareas_maestro`,
  `productos`, `recetas`, `despensa`, `lista_compra`, `menu_semanal`, `tareas_semanales`) con los
  mismos campos y las mismas claves de semana (`2026-W49`). Si se cambia el modelo en un lado,
  hay que cambiarlo en el otro.
- **Actualizaciones.** El service worker pide siempre la versión nueva y solo usa la guardada si
  no hay red (o tarda más de 3 s). Si se añade un archivo a `js/`, hay que añadirlo a la lista
  de `sw.js` y subir `VERSION`.
- **Barra de gestos de Android en la app instalada.** Chrome la pinta con el `theme_color` del
  manifest, que es uno solo para los dos temas. Está en el oscuro de la app (`#16151b`) para
  que no salga una franja blanca bajo la barra en tema oscuro; en tema claro esa franja se ve
  oscura. Los `<meta name="theme-color">` de `index.html` solo colorean la barra de arriba.
- **Vista de mes en Tareas.** A diferencia de Android, el mes no sale del lunes de la semana: el
  2 de diciembre muestra diciembre aunque esa semana empiece el 30 de noviembre.
