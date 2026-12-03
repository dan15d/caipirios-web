// Configuración de Firebase para la web.
//
// No es secreta: cualquier web con Firebase la lleva a la vista. Lo que protege los datos
// son las reglas de `firestore.rules` (solo entran Dani y Cris con su cuenta de Google).
//
// Se rellena una vez: consola de Firebase → ⚙️ Configuración del proyecto → «Tus apps» →
// app web «Caipiriños web» → «Configuración del SDK» → copiar el objeto firebaseConfig.
export const firebaseConfig = {
  apiKey: "PEGAR_AQUI",
  authDomain: "PEGAR_AQUI.firebaseapp.com",
  projectId: "PEGAR_AQUI",
  storageBucket: "PEGAR_AQUI.firebasestorage.app",
  messagingSenderId: "PEGAR_AQUI",
  appId: "PEGAR_AQUI",
};

// En este ordenador (localhost) la app usa SIEMPRE el emulador de Firebase, con un
// proyecto de pruebas («demo-…» nunca conecta con Google): imposible tocar los datos reales
// mientras se prueba. Para arrancarlo: `npm run emulador` (ver README).
export const usarEmulador = ["localhost", "127.0.0.1"].includes(location.hostname);

export const configuracionPendiente = !usarEmulador && firebaseConfig.apiKey === "PEGAR_AQUI";
