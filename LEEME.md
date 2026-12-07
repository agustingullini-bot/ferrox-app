# Ferrox · Cotizaciones y Remitos (Proyecto Hornero)

App de celular (PWA instalable, Android y iPhone) para que 3 usuarios hagan cotizaciones y remitos de Ferrox,
con login por usuario y contraseña, todo sincronizado en tiempo real.

## Qué hace
- **Cotizaciones**: los mismos campos y cuentas que el cotizador actual (IVA sobre subtotal − descuento, $ ARS / US$).
  Con o sin IVA por cotización (botón en Totales). Numeración COT- compartida, estado (Pendiente / Enviada / Aceptada / Rechazada), duplicar, PDF.
- **Remitos**: mismo formato que `Remito_Ferrox.xlsm` (Original + Duplicado en un PDF, firmas, pie del emisor).
  Se crean en blanco o con el botón **Remito** desde una cotización (copia cliente e ítems).
- **Tiempo real**: la lista se actualiza sola cuando otro crea o edita. Si dos editan lo mismo a la vez,
  la app suma los cambios campo por campo; solo pregunta si los dos cambiaron el mismo campo.
- **Historial** de quién creó y modificó cada documento. "Eliminar" manda a *Eliminadas* y se puede restaurar.
- **PDF**: botón Compartir (WhatsApp, mail…) en el celu, o Descargar.
- Funciona con mala señal: se puede abrir y ver todo; para **guardar** hace falta conexión (así nunca se repite un número).

## Puesta en marcha (una sola vez, ~20 minutos)

### 1. Crear el proyecto Firebase (gratis)
1. Entrá a https://console.firebase.google.com con tu cuenta de Google → **Crear un proyecto** → nombre `ferrox-app`
   → Google Analytics: **desactivado** → Crear.

### 2. Usuarios
1. Menú **Compilación → Authentication → Comenzar** → pestaña *Método de acceso* → **Correo electrónico/contraseña** → Habilitar → Guardar.
2. Pestaña **Usuarios → Agregar usuario**, una vez por persona:
   `agustin@ferrox.app` + contraseña (mínimo 8 caracteres). Repetí para los otros dos (ej. `maxi@ferrox.app`).
   En la app cada uno entra solo con la parte de adelante: `agustin`, `maxi`…
   (No son mails reales, nunca se manda nada a esas direcciones.)
3. Pestaña **Configuración → Acciones del usuario** → destildá **Habilitar creación (registro)** → Guardar.
   Así nadie más puede crearse una cuenta.

### 3. Base de datos
1. **Compilación → Firestore Database → Crear base de datos** → ubicación `southamerica-east1 (São Paulo)` → **modo de producción**.
2. Pestaña **Reglas**: borrá lo que haya, pegá el contenido de `firestore.rules`,
   **cambiá los 3 mails de la lista por los usuarios reales** del paso 2 → **Publicar**.

### 4. Conectar la app
1. Engranaje ⚙ → **Configuración del proyecto** → abajo, *Tus apps* → ícono **</>** (Web) → apodo `Ferrox` → Registrar (sin Hosting).
2. Copiá el bloque `firebaseConfig` que aparece y pegalo en `config.js`, reemplazando `firebase: null,` por
   `firebase: { apiKey: "...", authDomain: "...", ... },`

### 5. Publicarla (GitHub Pages, gratis)
1. En github.com (usuario `agustingullini-bot`) → **New repository** → nombre `ferrox-app` → Public → Create.
2. **Add file → Upload files** → arrastrá **todos** los archivos de esta carpeta → Commit.
3. **Settings → Pages** → Branch: `main`, carpeta `/ (root)` → Save. En 1–2 minutos queda en
   `https://agustingullini-bot.github.io/ferrox-app/`
4. Volvé a Firebase → **Authentication → Configuración → Dominios autorizados → Agregar dominio** → `agustingullini-bot.github.io`.

### 6. Instalar en los celulares
- **Android (Chrome)**: abrir el link → menú ⋮ → **Agregar a la pantalla principal / Instalar app**.
- **iPhone (Safari)**: abrir el link → botón Compartir → **Agregar a inicio**.

### 7. Antes de usarla
En **Ajustes** de la app cargá el **próximo número de remito** correcto (viene en 14, el que tenía el Excel)
y revisá que la próxima cotización sea **COT-314**. Esos valores son compartidos por los 3.

## Seguridad
- El `apiKey` de `config.js` es público por diseño de Firebase (no es una contraseña). Lo que protege los datos son
  las **reglas** (`firestore.rules`): solo los 3 usuarios de la lista leen o escriben, nadie puede borrar de verdad,
  nadie puede pisar un documento sin haber visto la última versión, y el historial no se puede alterar.
- Con el registro deshabilitado (paso 2.3) no se pueden crear cuentas nuevas desde afuera.
- Cada uno puede cambiar su contraseña en **Ajustes → Mi cuenta**. Para dar de baja a alguien: borrarlo en
  Authentication y sacarlo de la lista en las reglas.

## Costos
Plan gratuito (Spark) de Firebase: 50.000 lecturas y 20.000 escrituras por día. 3 usuarios no llegan ni al 5%.

## Modo demo
Mientras `config.js` tenga `firebase: null` la app funciona en modo demo (datos de ejemplo, solo en ese navegador;
usuarios `agustin` / `usuario2` / `usuario3`, contraseña `demo`).

## Archivos
| Archivo | Qué es |
|---|---|
| `index.html` | La app (pantallas y comportamiento) |
| `config.js` | **El único que tenés que editar**: datos de Firebase |
| `logic.js` | Cuentas, formatos, fusión de cambios simultáneos |
| `store.js` | Conexión a Firebase (y modo demo) |
| `pdf.js` | PDF de cotización y de remito |
| `assets.js` | Logo Ferrox embebido |
| `sw.js`, `manifest.webmanifest`, `icon-*.png` | Lo que la hace instalable y abrible sin señal |
| `firestore.rules` | Reglas de seguridad para pegar en Firebase |

Nodo Sur Software · Proyecto Hornero · v1.0 (dic 2026)
