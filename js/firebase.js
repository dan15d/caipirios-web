// Conexión con Firebase. El SDK se carga del CDN oficial de Google con la versión fija,
// así no hace falta ningún paso de compilación (como en rolAI: se sirve tal cual).
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, connectAuthEmulator, onAuthStateChanged, signInWithPopup, signInWithRedirect,
  signInWithCredential, signOut, GoogleAuthProvider,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  initializeFirestore, connectFirestoreEmulator, persistentLocalCache, persistentMultipleTabManager,
  memoryLocalCache, collection, doc, onSnapshot, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
  writeBatch, query, where, increment, arrayRemove,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig, usarEmulador } from "./config.js";

const config = usarEmulador
  ? { apiKey: "demo-key", authDomain: "localhost", projectId: "demo-caipirios", appId: "demo-app" }
  : firebaseConfig;

const app = initializeApp(config);

export const auth = getAuth(app);
auth.languageCode = "es";

// Caché local persistente: la app abre al instante, funciona sin cobertura en el súper
// y sincroniza sola al volver la red. Si el navegador no la permite (modo incógnito
// en algunos móviles), se usa la caché en memoria.
function crearFirestore() {
  try {
    return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (e) {
    console.warn("Sin caché persistente, uso memoria", e);
    return initializeFirestore(app, { localCache: memoryLocalCache() });
  }
}
export const db = crearFirestore();

if (usarEmulador) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8181);
}

export {
  onAuthStateChanged, signOut, collection, doc, onSnapshot, getDoc, getDocs, setDoc, updateDoc,
  deleteDoc, writeBatch, query, where, increment, arrayRemove,
};

/**
 * Entrar con Google. Primero en ventana emergente; si el navegador la bloquea
 * (pasa en algunas PWA instaladas), se hace redirigiendo la página.
 */
export async function entrarConGoogle() {
  const proveedor = new GoogleAuthProvider();
  proveedor.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, proveedor);
  } catch (e) {
    if (e?.code === "auth/popup-blocked" || e?.code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, proveedor);
    } else if (e?.code !== "auth/popup-closed-by-user" && e?.code !== "auth/cancelled-popup-request") {
      throw e;
    }
  }
}

/** Solo en el emulador: entra con una cuenta de Google inventada, sin ventanas. */
export function entrarDePrueba(usuario) {
  const credencial = GoogleAuthProvider.credential(
    JSON.stringify({ sub: `prueba-${usuario}`, email: `${usuario}@prueba.local`, email_verified: true, name: usuario }),
  );
  return signInWithCredential(auth, credencial);
}

export const salir = () => signOut(auth);
