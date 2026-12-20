// ===== Configuración de la app Ferrox (Proyecto Hornero) =====
// Mientras "firebase" sea null la app arranca en MODO DEMO (datos de ejemplo,
// solo en este navegador). Para usarla de verdad entre los 3, pegá acá el
// bloque firebaseConfig que te da la consola de Firebase (ver LEEME.md, paso 3).
window.HORNERO_CONFIG = {
  firebase: {
    apiKey: "AIzaSyB7PN9G681Smd0PTULl7AoyO2lYRZFfJEI",
    authDomain: "ferrox-app.firebaseapp.com",
    projectId: "ferrox-app",
    storageBucket: "ferrox-app.firebasestorage.app",
    messagingSenderId: "232884303158",
    appId: "1:232884303158:web:d89b5c1650e5dad7a1ef97"
  },
  /* Ejemplo:
  firebase: {
    apiKey: "AIza...",
    authDomain: "ferrox-app.firebaseapp.com",
    projectId: "ferrox-app",
    storageBucket: "ferrox-app.appspot.com",
    messagingSenderId: "1234567890",
    appId: "1:1234567890:web:abc123"
  },
  */
  // Los usuarios se crean en Firebase como  usuario@ferrox.app
  // y en la app se entra solo con "usuario" + contraseña.
  userDomain: "ferrox.app",
  // Servicio que manda los avisos push del chat a los celulares (Google Cloud Run)
  pushUrl: "https://ferrox-push-232884303158.us-central1.run.app/",
  // Google Maps (mapa de clientes y buscador de direcciones). La clave solo funciona desde la web de Ferrox
  // y tiene un tope diario de uso, así que no puede generar costos.
  mapsKey: "AIzaSyC7GgDOTjDkj4EtX7kRTDGF_vkFsVX-Rys"
};
