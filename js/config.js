// Configuración de Firebase para la web.
//
// No es secreta: cualquier web con Firebase la lleva a la vista. Lo que protege los datos
// son las reglas de `firestore.rules` (solo entran Dani y Cris con su cuenta de Google).
//
// Se rellena una vez: consola de Firebase → ⚙️ Configuración del proyecto → «Tus apps» →
// app web «WebAppIota» → «Configuración y SDK» → «Config» → copiar el objeto firebaseConfig.
// (databaseURL no hace falta: la app solo usa Firestore, no Realtime Database.)
export const firebaseConfig = {
  apiKey: "AIzaSyCwqmZeYU8EYKmkjkwewhUHEv_uLOQsk_o",
  authDomain: "caipirinios.firebaseapp.com",
  projectId: "caipirinios",
  storageBucket: "caipirinios.firebasestorage.app",
  messagingSenderId: "380735674062",
  appId: "1:380735674062:web:d35bc0fce21e627263e29f",
};

// En este ordenador (localhost) la app usa SIEMPRE el emulador de Firebase, con un
// proyecto de pruebas («demo-…» nunca conecta con Google): imposible tocar los datos reales
// mientras se prueba. Para arrancarlo: `npm run emulador` (ver README).
export const usarEmulador = ["localhost", "127.0.0.1"].includes(location.hostname);

export const configuracionPendiente = !usarEmulador && firebaseConfig.apiKey === "PEGAR_AQUI";
